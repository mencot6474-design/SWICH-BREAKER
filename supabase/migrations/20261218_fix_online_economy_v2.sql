-- ============================================================================
-- SWITCHBREAKER Online Economy v2 Patch (Run in Supabase SQL Editor)
-- Fixes:
--   1. Unbounded `numeric` for gold (fixes 22003 overflow on CH 200+ / AJ+ CP).
--   2. One-time initial local-save migration in rpc_bootstrap_player so
--      existing high-stage accounts (e.g. CH 235-7) sync max_stage,
--      max_xmas_floor, and starter-equivalent stage gold once cleanly.
--   3. Separate cooldowns for dungeon sweep, xmas tower, world boss, & relic.
--   4. Local dateKey (±1 day of UTC) for daily missions, daily chest & login7d
--      so UTC+7 (WIB) midnight resets never hit false ALREADY_CLAIMED.
--   5. Exact PROMOTION_RANKS & DUNGEON_MODES reward formulas + ms_wt_3..500.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. WIDEN GOLD COLUMNS TO UNBOUNDED NUMERIC + ADD SEPARATE COOLDOWN COLUMNS
-- ----------------------------------------------------------------------------
alter table public.player_wallets
  alter column gold type numeric,
  add column if not exists migrated_at timestamptz,
  add column if not exists last_xmas_claim_at timestamptz not null default to_timestamp(0),
  add column if not exists last_wb_claim_at timestamptz not null default to_timestamp(0),
  add column if not exists last_relic_claim_at timestamptz not null default to_timestamp(0);

alter table public.player_claims
  alter column gold_awarded type numeric;

alter table public.currency_ledger
  alter column delta_gold type numeric,
  alter column balance_gold type numeric;

-- ----------------------------------------------------------------------------
-- 2. UPDATED STAGE / GOLD FORMULAS (SUPPORTS UP TO STAGE 10,000, ZERO OVERFLOW)
-- ----------------------------------------------------------------------------
create or replace function private.calc_stage_rec_cp(p_stage int)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_s int := greatest(1, least(10000, coalesce(p_stage, 1)));
  v_exp double precision;
  v_k int;
  v_u double precision;
  v_e0 int;
  v_e1 int;
begin
  if v_s <= 100 then
    v_exp := 4.0 + 5.0 * ((v_s - 1)::double precision / 99.0);
  else
    v_k := floor((v_s - 1)::double precision / 100.0)::int;
    v_u := (v_s - v_k * 100)::double precision / 100.0;
    v_e0 := case when v_k <= 0 then 4 else 9 + ((v_k - 1) / 2) * 3 + (case when v_k % 2 = 0 then 2 else 0 end) end;
    v_e1 := 9 + (v_k / 2) * 3 + (case when (v_k + 1) % 2 = 0 then 2 else 0 end);
    v_exp := v_e0 + (v_e1 - v_e0) * v_u;
  end if;
  -- Safe inside JS Number (1e308) and Postgres unbounded numeric
  v_exp := least(250.0, v_exp);
  return round(power(10.0::numeric, v_exp::numeric));
end;
$$;

create or replace function private.calc_gold_curve_mult(p_stage int)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_s int := greatest(1, least(10000, coalesce(p_stage, 1)));
  v_ch int := ((v_s - 1) / 10) + 1;
  v_idx int := (v_ch - 1) / 10;
  v_wt_bonus numeric;
  v_pow_mult numeric;
begin
  v_wt_bonus := (power(1.06::double precision, least(v_idx, 10)) * power(1.03::double precision, greatest(0, least(100, v_idx - 10))))::numeric;
  v_pow_mult := greatest(1.0::numeric, private.calc_stage_rec_cp(v_s) / 10000.0::numeric);
  return greatest(1.0::numeric, power(v_pow_mult, 0.96::numeric) * v_wt_bonus);
end;
$$;

revoke all on function private.calc_stage_rec_cp(int) from public, anon, authenticated;
revoke all on function private.calc_gold_curve_mult(int) from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. RPC #1: BOOTSTRAP PLAYER (WITH ONE-TIME EXISTING SAVE MIGRATION)
-- ----------------------------------------------------------------------------
drop function if exists public.rpc_bootstrap_player();
create or replace function public.rpc_bootstrap_player(
  p_seed_stage int default 1,
  p_seed_xmas_floor int default 1,
  p_seed_gold numeric default null,
  p_seed_diamond bigint default null,
  p_seed_cookies bigint default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_wallet public.player_wallets%rowtype;
  v_save public.player_saves%rowtype;
  v_seed_stage int := greatest(1, least(10000, coalesce(p_seed_stage, 1)));
  v_seed_xmas int := greatest(1, least(5000, coalesce(p_seed_xmas_floor, 1)));
  v_save_stage int := 1;
  v_target_stage int;
  v_gold_cap numeric;
  v_seed_g numeric;
  v_seed_d bigint;
  v_seed_c bigint;
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  insert into public.player_wallets (user_id)
  values (v_uid)
  on conflict (user_id) do nothing;

  insert into public.player_saves (user_id, save_data)
  values (v_uid, '{}'::jsonb)
  on conflict (user_id) do nothing;

  select * into v_wallet
  from public.player_wallets
  where user_id = v_uid
  for update;

  select * into v_save
  from public.player_saves
  where user_id = v_uid;

  if v_save.save_data is not null and (v_save.save_data ? 'stage') then
    v_save_stage := greatest(1, least(10000, coalesce((v_save.save_data->>'stage')::int, 1)));
  end if;

  -- One-time migration for pre-existing local browser saves (runs at most ONCE per account!)
  if v_wallet.migrated_at is null then
    v_target_stage := greatest(v_wallet.max_stage, v_seed_stage, v_save_stage);
    v_gold_cap := greatest(50000::numeric, private.calc_stage_rec_cp(v_target_stage) * 500000::numeric);
    v_seed_g := case
      when p_seed_gold is not null and p_seed_gold > v_wallet.gold
        then greatest(v_wallet.gold, least(v_gold_cap, floor(p_seed_gold)))
      else v_wallet.gold
    end;
    -- Recover stage-appropriate starting gold if v1 previously reset a high-stage save to 2500
    if v_target_stage >= 5 then
      v_seed_g := greatest(v_seed_g, round(private.calc_stage_rec_cp(v_target_stage) * 5::numeric));
    end if;
    v_seed_d := case
      when p_seed_diamond is not null and p_seed_diamond > v_wallet.diamond
        then greatest(v_wallet.diamond, least(5000000::bigint, p_seed_diamond))
      else v_wallet.diamond
    end;
    v_seed_c := case
      when p_seed_cookies is not null and p_seed_cookies > v_wallet.xmas_cookies
        then greatest(v_wallet.xmas_cookies, least(2000000::bigint, p_seed_cookies))
      else v_wallet.xmas_cookies
    end;

    update public.player_wallets
    set
      gold = v_seed_g,
      diamond = v_seed_d,
      xmas_cookies = v_seed_c,
      max_stage = v_target_stage,
      max_xmas_floor = greatest(v_wallet.max_xmas_floor, v_seed_xmas),
      migrated_at = now(),
      updated_at = now()
    where user_id = v_uid
    returning * into v_wallet;
  end if;

  return jsonb_build_object(
    'ok', true,
    'user_id', v_uid,
    'gold', v_wallet.gold,
    'diamond', v_wallet.diamond,
    'xmas_cookies', v_wallet.xmas_cookies,
    'max_stage', v_wallet.max_stage,
    'max_xmas_floor', v_wallet.max_xmas_floor,
    'last_afk_claim_at', v_wallet.last_afk_claim_at,
    'server_now', now(),
    'has_save', (v_save.save_data is not null and v_save.save_data <> '{}'::jsonb),
    'save_data', coalesce(v_save.save_data, '{}'::jsonb)
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 4. RPC #2: COMBAT BATCH (UNBOUNDED NUMERIC + SMOOTHER 0.6s WINDOW)
-- ----------------------------------------------------------------------------
create or replace function public.rpc_claim_combat_batch(
  p_tx_id uuid,
  p_stage int default 1,
  p_mob_kills int default 0,
  p_boss_kills int default 0,
  p_xmas_floor int default 0,
  p_xmas_kills int default 0,
  p_xmas_hands int default 0,
  p_dungeon_mobs int default 0,
  p_dungeon_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_wallet public.player_wallets%rowtype;
  v_elapsed double precision;
  v_stage int;
  v_xmas_fl int;
  v_max_mobs int;
  v_mobs int;
  v_bosses int;
  v_xm_mobs int;
  v_xm_hands int;
  v_dng_mobs int;
  v_gold_mult numeric;
  v_rec_cp numeric;
  v_add_gold numeric := 0;
  v_add_dia bigint := 0;
  v_add_cookies bigint := 0;
  v_new_max_stage int;
  v_new_max_xmas int;
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;
  if p_tx_id is null then
    raise exception 'INVALID_TX_ID';
  end if;

  insert into public.player_wallets (user_id) values (v_uid) on conflict (user_id) do nothing;

  select * into v_wallet
  from public.player_wallets
  where user_id = v_uid
  for update;

  if exists (select 1 from public.currency_ledger where user_id = v_uid and tx_id = p_tx_id) then
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'gold', v_wallet.gold,
      'diamond', v_wallet.diamond,
      'xmas_cookies', v_wallet.xmas_cookies,
      'max_stage', v_wallet.max_stage
    );
  end if;

  v_elapsed := greatest(0.0, extract(epoch from (now() - v_wallet.last_combat_claim_at)));
  if v_elapsed < 0.6 then
    return jsonb_build_object(
      'ok', false,
      'error', 'RATE_LIMITED',
      'gold', v_wallet.gold,
      'diamond', v_wallet.diamond,
      'xmas_cookies', v_wallet.xmas_cookies
    );
  end if;

  v_stage := greatest(1, least(v_wallet.max_stage + 3, coalesce(p_stage, 1)));
  v_xmas_fl := greatest(0, least(v_wallet.max_xmas_floor + 3, coalesce(p_xmas_floor, 0)));

  v_max_mobs := least(160, greatest(4, ceil(v_elapsed * 32.0)::int));
  v_mobs     := greatest(0, least(v_max_mobs, coalesce(p_mob_kills, 0)));
  v_bosses   := greatest(0, least(3, coalesce(p_boss_kills, 0)));
  v_xm_mobs  := greatest(0, least(least(80, v_max_mobs), coalesce(p_xmas_kills, 0)));
  v_xm_hands := greatest(0, least(6, coalesce(p_xmas_hands, 0)));
  v_dng_mobs := greatest(0, least(least(80, v_max_mobs), coalesce(p_dungeon_mobs, 0)));

  v_gold_mult := private.calc_gold_curve_mult(v_stage);
  v_rec_cp    := private.calc_stage_rec_cp(v_stage);

  if v_mobs > 0 then
    v_add_gold := v_add_gold + round(v_mobs::numeric * 650.0::numeric * v_gold_mult);
  end if;

  if v_bosses > 0 then
    v_add_gold := v_add_gold + round(v_bosses::numeric * 5000.0::numeric * v_gold_mult);
    v_add_dia  := v_add_dia + (v_bosses * least(5000, 150 + (((v_stage - 1) / 10) + 1) * 35 + 150));
  end if;

  if v_dng_mobs > 0 then
    v_add_gold := v_add_gold + round(
      v_dng_mobs::numeric * v_rec_cp * (case when p_dungeon_id = 'gold_vault' then 0.015::numeric else 0.006::numeric end)
    );
  end if;

  if v_xmas_fl > 0 then
    if v_xm_mobs > 0 then
      v_add_cookies := v_add_cookies + (v_xm_mobs * greatest(2, round(2.0 + (v_xmas_fl - 1) * 0.5)::bigint));
      v_add_gold    := v_add_gold + round(v_xm_mobs::numeric * private.calc_stage_rec_cp(v_xmas_fl * 10) * 0.008::numeric);
    end if;
    if v_xm_hands > 0 then
      v_add_cookies := v_add_cookies + (v_xm_hands * greatest(8, (8 + v_xmas_fl * 2)::bigint));
      v_add_gold    := v_add_gold + round(v_xm_hands::numeric * private.calc_stage_rec_cp(v_xmas_fl * 10) * 0.14::numeric);
    end if;
  end if;

  v_new_max_stage := case
    when v_bosses > 0 then greatest(v_wallet.max_stage, least(v_wallet.max_stage + v_bosses + 1, v_stage + 1))
    else v_wallet.max_stage
  end;
  v_new_max_xmas := greatest(v_wallet.max_xmas_floor, least(v_wallet.max_xmas_floor + 1, greatest(1, v_xmas_fl)));

  update public.player_wallets
  set
    gold = gold + v_add_gold,
    diamond = diamond + v_add_dia,
    xmas_cookies = xmas_cookies + v_add_cookies,
    max_stage = v_new_max_stage,
    max_xmas_floor = v_new_max_xmas,
    last_combat_claim_at = now(),
    updated_at = now()
  where user_id = v_uid
  returning * into v_wallet;

  insert into public.currency_ledger (
    user_id, tx_id, action, delta_gold, delta_diamond, delta_xmas_cookies,
    balance_gold, balance_diamond, balance_xmas_cookies, meta
  ) values (
    v_uid, p_tx_id, 'combat_batch', v_add_gold, v_add_dia, v_add_cookies,
    v_wallet.gold, v_wallet.diamond, v_wallet.xmas_cookies,
    jsonb_build_object(
      'stage', v_stage, 'mobs', v_mobs, 'bosses', v_bosses,
      'xmas_fl', v_xmas_fl, 'xm_mobs', v_xm_mobs, 'xm_hands', v_xm_hands
    )
  );

  return jsonb_build_object(
    'ok', true,
    'delta_gold', v_add_gold,
    'delta_diamond', v_add_dia,
    'delta_xmas_cookies', v_add_cookies,
    'gold', v_wallet.gold,
    'diamond', v_wallet.diamond,
    'xmas_cookies', v_wallet.xmas_cookies,
    'max_stage', v_wallet.max_stage
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 5. RPC #3: REWARD CLAIMS (TIMEZONE-SAFE DAILY, SEPARATE COOLDOWNS, EXACT MATH)
-- ----------------------------------------------------------------------------
create or replace function public.rpc_claim_reward(
  p_tx_id uuid,
  p_kind text,
  p_claim_key text,
  p_stage int default 1,
  p_tier int default 1,
  p_day int default 0,
  p_meta jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_wallet public.player_wallets%rowtype;
  v_add_gold numeric := 0;
  v_add_dia bigint := 0;
  v_add_cookies bigint := 0;
  v_claim_key text := nullif(trim(coalesce(p_claim_key, '')), '');
  v_stage int;
  v_tier int;
  v_elapsed_sec bigint;
  v_gold_mult numeric;
  v_rec_cp numeric;
  v_utc_today date := (now() at time zone 'utc')::date;
  v_req_date_txt text := nullif(trim(coalesce(p_meta->>'dateKey', '')), '');
  v_day_key text;
  v_record_claim boolean := false;
  v_is_ms boolean;
  v_grade text;
  v_q_idx int;
  v_m_id text;
  v_ach_key text;
  v_ach_tier int;
  v_mode text;
  v_dng_cp numeric;
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;
  if p_tx_id is null then
    raise exception 'INVALID_TX_ID';
  end if;

  insert into public.player_wallets (user_id) values (v_uid) on conflict (user_id) do nothing;

  select * into v_wallet
  from public.player_wallets
  where user_id = v_uid
  for update;

  if exists (select 1 from public.currency_ledger where user_id = v_uid and tx_id = p_tx_id) then
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'gold', v_wallet.gold,
      'diamond', v_wallet.diamond,
      'xmas_cookies', v_wallet.xmas_cookies
    );
  end if;

  -- Accept player's local YYYY-MM-DD dateKey only if within ±1 day of server UTC date (supports WIB/UTC+7 cleanly!)
  if v_req_date_txt is not null
     and v_req_date_txt ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
     and abs((v_req_date_txt::date) - v_utc_today) <= 1 then
    v_day_key := v_req_date_txt;
  else
    v_day_key := to_char(v_utc_today, 'YYYY-MM-DD');
  end if;

  v_stage := greatest(1, least(v_wallet.max_stage + 3, coalesce(p_stage, v_wallet.max_stage)));
  v_tier  := greatest(1, least(1000, coalesce(p_tier, 1)));
  v_gold_mult := private.calc_gold_curve_mult(v_stage);
  v_rec_cp    := private.calc_stage_rec_cp(v_stage);

  if p_kind = 'login7d' then
    if p_day < 1 or p_day > 7 then
      return jsonb_build_object('ok', false, 'error', 'INVALID_DAY', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    v_claim_key := 'login7d:day:' || p_day;
    if exists (select 1 from public.player_claims where user_id = v_uid and claim_key = v_claim_key)
       or exists (select 1 from public.player_claims where user_id = v_uid and claim_key = 'login7d:date:' || v_day_key) then
      return jsonb_build_object('ok', false, 'error', 'ALREADY_CLAIMED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    case p_day
      when 1 then v_add_gold := 15000;
      when 2 then v_add_dia  := 600;
      when 4 then v_add_dia  := 1000;
      when 6 then v_add_gold := 50000; v_add_dia := 1800;
      else null;
    end case;
    insert into public.player_claims (user_id, claim_key, kind, gold_awarded, diamond_awarded, cookies_awarded)
    values (v_uid, 'login7d:date:' || v_day_key, 'login7d_date', 0, 0, 0)
    on conflict do nothing;
    v_record_claim := true;

  elsif p_kind = 'afk' then
    v_elapsed_sec := greatest(0, least(43200, floor(extract(epoch from (now() - v_wallet.last_afk_claim_at)))::bigint));
    if v_elapsed_sec < 60 then
      return jsonb_build_object('ok', false, 'error', 'AFK_TOO_SOON', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    v_add_gold := floor((v_elapsed_sec::numeric / 60.0::numeric) * round(900.0::numeric * private.calc_gold_curve_mult(v_wallet.max_stage)));
    v_add_dia  := floor((v_elapsed_sec::numeric / 3600.0::numeric) * (36 + v_wallet.max_stage * 8))::bigint;
    update public.player_wallets set last_afk_claim_at = now() where user_id = v_uid;

  elsif p_kind = 'guide_quest' then
    v_q_idx := greatest(0, least(10000, coalesce((p_meta->>'questIdx')::int, 0)));
    v_claim_key := 'guide_quest:' || v_q_idx;
    if exists (select 1 from public.player_claims where user_id = v_uid and claim_key = v_claim_key) then
      return jsonb_build_object('ok', false, 'error', 'ALREADY_CLAIMED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    case v_q_idx
      when 0  then v_add_dia := 200;  v_add_gold := 3000;
      when 1  then v_add_dia := 250;  v_add_gold := 4000;
      when 2  then v_add_dia := 300;  v_add_gold := 6000;
      when 3  then v_add_dia := 350;  v_add_gold := 8000;
      when 4  then v_add_dia := 400;  v_add_gold := 10000;
      when 5  then v_add_dia := 350;  v_add_gold := 12000;
      when 6  then v_add_dia := 350;  v_add_gold := 14000;
      when 7  then v_add_dia := 450;  v_add_gold := 18000;
      when 8  then v_add_dia := 450;  v_add_gold := 22000;
      when 9  then v_add_dia := 400;  v_add_gold := 25000;
      when 10 then v_add_dia := 550;  v_add_gold := 32000;
      when 11 then v_add_dia := 700;  v_add_gold := 50000;
      when 12 then v_add_dia := 600;  v_add_gold := 65000;
      when 13 then v_add_dia := 750;  v_add_gold := 85000;
      when 14 then v_add_dia := 900;  v_add_gold := 120000;
      when 15 then v_add_dia := 1400; v_add_gold := 250000;
      when 16 then v_add_dia := 1200; v_add_gold := 380000;
      when 17 then v_add_dia := 1200; v_add_gold := 480000;
      when 18 then v_add_dia := 1600; v_add_gold := 650000;
      when 19 then v_add_dia := 2200; v_add_gold := 1200000;
      when 20 then v_add_dia := 2000; v_add_gold := 1800000;
      when 21 then v_add_dia := 2400; v_add_gold := 2800000;
      when 22 then v_add_dia := 3200; v_add_gold := 5500000;
      when 23 then v_add_dia := 3500; v_add_gold := 9500000;
      when 24 then v_add_dia := 4200; v_add_gold := 16000000;
      when 25 then v_add_dia := 6000; v_add_gold := 35000000;
      else
        case ((v_q_idx - 26) % 3)
          when 0 then v_add_dia := 600; v_add_gold := round(50000.0::numeric * v_gold_mult);
          when 1 then v_add_dia := 850; v_add_gold := round(80000.0::numeric * v_gold_mult);
          else        v_add_dia := 750; v_add_gold := round(70000.0::numeric * v_gold_mult);
        end case;
    end case;
    v_record_claim := true;

  elsif p_kind = 'daily_mission' then
    v_m_id := coalesce(p_meta->>'missionId', '');
    if v_m_id not in ('d1','d2','d3','d4','d5') then
      return jsonb_build_object('ok', false, 'error', 'INVALID_MISSION', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    v_claim_key := 'daily:' || v_day_key || ':' || v_m_id;
    if exists (select 1 from public.player_claims where user_id = v_uid and claim_key = v_claim_key) then
      return jsonb_build_object('ok', false, 'error', 'ALREADY_CLAIMED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    case v_m_id
      when 'd1' then v_add_gold := 10000; v_add_dia := 150;
      when 'd2' then v_add_gold := 12000; v_add_dia := 180;
      when 'd3' then v_add_gold := 12000; v_add_dia := 180;
      when 'd4' then v_add_gold := 15000; v_add_dia := 220;
      when 'd5' then v_add_gold := 20000; v_add_dia := 300;
    end case;
    v_record_claim := true;

  elsif p_kind = 'daily_chest' then
    v_claim_key := 'daily_chest:' || v_day_key;
    if exists (select 1 from public.player_claims where user_id = v_uid and claim_key = v_claim_key) then
      return jsonb_build_object('ok', false, 'error', 'ALREADY_CLAIMED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    v_add_gold := 25000;
    v_add_dia  := 500;
    v_record_claim := true;

  elsif p_kind = 'milestone' then
    v_m_id := coalesce(p_meta->>'milestoneId', v_claim_key, '');
    v_claim_key := 'milestone:' || v_m_id;
    if exists (select 1 from public.player_claims where user_id = v_uid and claim_key = v_claim_key) then
      return jsonb_build_object('ok', false, 'error', 'ALREADY_CLAIMED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    case v_m_id
      when 'ms_ch1_1'   then v_add_dia := 200;  v_add_gold := 3000;
      when 'ms_ch1_3'   then v_add_dia := 350;  v_add_gold := 8000;
      when 'ms_ch1_5'   then v_add_dia := 400;  v_add_gold := 15000;
      when 'ms_ch1_8'   then v_add_dia := 500;  v_add_gold := 25000;
      when 'ms_ch2_1'   then v_add_dia := 650;  v_add_gold := 45000;
      when 'ms_ch5_10'  then v_add_dia := 1200; v_add_gold := 180000;
      when 'ms_ch10_10' then v_add_dia := 2000; v_add_gold := 850000;
      when 'ms_ch15_10' then v_add_dia := 3200; v_add_gold := 4500000;
      when 'ms_ch20_10' then v_add_dia := 5000; v_add_gold := 25000000;
      else
        if v_m_id ~ '^ms_wt_[0-9]+$' then
          v_tier := greatest(3, least(500, substring(v_m_id from 7)::int));
          if v_wallet.max_stage < (v_tier * 100 + 1) then
            return jsonb_build_object('ok', false, 'error', 'STAGE_NOT_REACHED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
          end if;
          v_add_dia  := 2500 + v_tier * 500;
          v_add_gold := round(45000.0::numeric * private.calc_gold_curve_mult(v_tier * 100 + 1));
        else
          return jsonb_build_object('ok', false, 'error', 'INVALID_MILESTONE', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
        end if;
    end case;
    v_record_claim := true;

  elsif p_kind = 'achievement' then
    v_ach_key  := coalesce(p_meta->>'achKey', '');
    v_ach_tier := greatest(0, least(5, coalesce((p_meta->>'achTier')::int, 0)));
    if v_ach_key not in ('kills','bosses','summons','switches','dungeons','stars') then
      return jsonb_build_object('ok', false, 'error', 'INVALID_ACHIEVEMENT', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    v_claim_key := 'ach:' || v_ach_key || ':' || v_ach_tier;
    if exists (select 1 from public.player_claims where user_id = v_uid and claim_key = v_claim_key) then
      return jsonb_build_object('ok', false, 'error', 'ALREADY_CLAIMED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    case v_ach_key
      when 'kills'    then v_add_dia := 180 + v_ach_tier * 110; v_add_gold := 12000 + v_ach_tier * 9000;
      when 'bosses'   then v_add_dia := 260 + v_ach_tier * 110; v_add_gold := 18000 + v_ach_tier * 9000;
      when 'summons'  then v_add_dia := 220 + v_ach_tier * 110; v_add_gold := 15000 + v_ach_tier * 9000;
      when 'switches' then v_add_dia := 180 + v_ach_tier * 110; v_add_gold := 12000 + v_ach_tier * 9000;
      when 'dungeons' then v_add_dia := 250 + v_ach_tier * 110; v_add_gold := 20000 + v_ach_tier * 9000;
      when 'stars'    then v_add_dia := 350 + v_ach_tier * 110; v_add_gold := 25000 + v_ach_tier * 9000;
    end case;
    v_record_claim := true;

  elsif p_kind = 'dungeon_clear' then
    -- Short 0.35s cooldown so rapid Sweep clicks work cleanly while blocking bot-loops
    if extract(epoch from (now() - v_wallet.last_dungeon_claim_at)) < 0.35 then
      return jsonb_build_object('ok', false, 'error', 'RATE_LIMITED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    v_mode := coalesce(p_meta->>'modeId', 'gold_vault');
    v_dng_cp := private.calc_stage_rec_cp(least(10000, greatest(1, v_tier * 10)));
    if v_mode = 'gold_vault' then
      v_add_gold := round(v_dng_cp * 1.5::numeric);
      v_add_dia  := 0;
    elsif v_mode = 'boss_tower' then
      v_add_gold := round(v_dng_cp * 0.55::numeric);
      v_add_dia  := round(500.0 * power(1.75, least(25, v_tier - 1)))::bigint;
    elsif v_mode = 'survival_trial' then
      v_add_gold := round(v_dng_cp * 0.85::numeric);
      v_add_dia  := round(280.0 * power(1.75, least(25, v_tier - 1)))::bigint;
    else
      return jsonb_build_object('ok', false, 'error', 'INVALID_DUNGEON', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    update public.player_wallets set last_dungeon_claim_at = now() where user_id = v_uid;

  elsif p_kind = 'xmas_floor_clear' then
    if extract(epoch from (now() - v_wallet.last_xmas_claim_at)) < 2.0 then
      return jsonb_build_object('ok', false, 'error', 'RATE_LIMITED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    v_tier := greatest(1, least(v_wallet.max_xmas_floor + 2, v_tier));
    v_is_ms := (v_tier % 5 = 0);
    v_add_gold    := round(private.calc_stage_rec_cp(v_tier * 10) * 0.72::numeric);
    v_add_dia     := round((160 + v_tier * 35) * (case when v_is_ms then 1.8 else 1.0 end))::bigint;
    v_add_cookies := round((45 + v_tier * 12) * (case when v_is_ms then 1.75 else 1.0 end))::bigint;
    update public.player_wallets
    set
      max_xmas_floor = greatest(max_xmas_floor, v_tier + 1),
      last_xmas_claim_at = now()
    where user_id = v_uid;

  elsif p_kind = 'world_boss_clear' then
    if extract(epoch from (now() - v_wallet.last_wb_claim_at)) < 5.0 then
      return jsonb_build_object('ok', false, 'error', 'RATE_LIMITED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    v_grade := coalesce(p_meta->>'grade', 'unranked');
    case v_grade
      when 'common'  then v_add_dia := 260;  v_add_gold := round(v_rec_cp * 0.65::numeric);
      when 'rare'    then v_add_dia := 380;  v_add_gold := round(v_rec_cp * 0.90::numeric);
      when 'epic'    then v_add_dia := 540;  v_add_gold := round(v_rec_cp * 1.20::numeric);
      when 'ssr'     then v_add_dia := 750;  v_add_gold := round(v_rec_cp * 1.55::numeric);
      when 'ur'      then v_add_dia := 1050; v_add_gold := round(v_rec_cp * 2.00::numeric);
      when 'ur_plus' then v_add_dia := 1450; v_add_gold := round(v_rec_cp * 2.55::numeric);
      when 'lr'      then v_add_dia := 1950; v_add_gold := round(v_rec_cp * 3.20::numeric);
      when 'lr_plus' then v_add_dia := 2600; v_add_gold := round(v_rec_cp * 4.00::numeric);
      when 'god'     then v_add_dia := 3500; v_add_gold := round(v_rec_cp * 5.00::numeric);
      else                v_add_dia := 160;  v_add_gold := round(v_rec_cp * 0.45::numeric);
    end case;
    update public.player_wallets set last_wb_claim_at = now() where user_id = v_uid;

  elsif p_kind = 'world_boss_grade' then
    v_grade := coalesce(p_meta->>'grade', '');
    v_claim_key := 'wb_grade:' || v_grade;
    if exists (select 1 from public.player_claims where user_id = v_uid and claim_key = v_claim_key) then
      return jsonb_build_object('ok', false, 'error', 'ALREADY_CLAIMED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    case v_grade
      when 'common'  then v_add_dia := 300;
      when 'rare'    then v_add_dia := 450;
      when 'epic'    then v_add_dia := 650;
      when 'ssr'     then v_add_dia := 950;
      when 'ur'      then v_add_dia := 1400;
      when 'ur_plus' then v_add_dia := 2000;
      when 'lr'      then v_add_dia := 2800;
      when 'lr_plus' then v_add_dia := 4000;
      when 'god'     then v_add_dia := 6000;
      else
        return jsonb_build_object('ok', false, 'error', 'INVALID_GRADE', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end case;
    v_record_claim := true;

  elsif p_kind = 'promo_clear' then
    v_tier := greatest(1, least(10, v_tier));
    v_claim_key := 'promo_rank:' || v_tier;
    if exists (select 1 from public.player_claims where user_id = v_uid and claim_key = v_claim_key) then
      return jsonb_build_object('ok', false, 'error', 'ALREADY_CLAIMED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    -- Exact PROMOTION_RANKS diamond reward table
    case v_tier
      when 1  then v_add_dia := 400;
      when 2  then v_add_dia := 650;
      when 3  then v_add_dia := 1000;
      when 4  then v_add_dia := 1500;
      when 5  then v_add_dia := 2200;
      when 6  then v_add_dia := 3200;
      when 7  then v_add_dia := 4500;
      when 8  then v_add_dia := 6500;
      when 9  then v_add_dia := 9000;
      when 10 then v_add_dia := 15000;
    end case;
    v_record_claim := true;

  elsif p_kind = 'rival_clear' then
    if extract(epoch from (now() - v_wallet.last_wb_claim_at)) < 5.0 then
      return jsonb_build_object('ok', false, 'error', 'RATE_LIMITED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    v_add_dia := least(650, greatest(180, coalesce((p_meta->>'dia')::bigint, 180)));
    update public.player_wallets set last_wb_claim_at = now() where user_id = v_uid;

  elsif p_kind = 'relic_convert' then
    if extract(epoch from (now() - v_wallet.last_relic_claim_at)) < 1.0 then
      return jsonb_build_object('ok', false, 'error', 'RATE_LIMITED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    v_add_gold := round(v_rec_cp * 0.25::numeric);
    update public.player_wallets set last_relic_claim_at = now() where user_id = v_uid;

  else
    raise exception 'INVALID_REWARD_KIND';
  end if;

  update public.player_wallets
  set
    gold = gold + v_add_gold,
    diamond = diamond + v_add_dia,
    xmas_cookies = xmas_cookies + v_add_cookies,
    updated_at = now()
  where user_id = v_uid
  returning * into v_wallet;

  if v_record_claim and v_claim_key is not null then
    insert into public.player_claims (user_id, claim_key, kind, gold_awarded, diamond_awarded, cookies_awarded)
    values (v_uid, v_claim_key, p_kind, v_add_gold, v_add_dia, v_add_cookies);
  end if;

  insert into public.currency_ledger (
    user_id, tx_id, action, delta_gold, delta_diamond, delta_xmas_cookies,
    balance_gold, balance_diamond, balance_xmas_cookies, meta
  ) values (
    v_uid, p_tx_id, 'claim:' || p_kind, v_add_gold, v_add_dia, v_add_cookies,
    v_wallet.gold, v_wallet.diamond, v_wallet.xmas_cookies,
    jsonb_build_object('claim_key', v_claim_key, 'stage', v_stage, 'tier', v_tier, 'day', p_day)
  );

  return jsonb_build_object(
    'ok', true,
    'delta_gold', v_add_gold,
    'delta_diamond', v_add_dia,
    'delta_xmas_cookies', v_add_cookies,
    'gold', v_wallet.gold,
    'diamond', v_wallet.diamond,
    'xmas_cookies', v_wallet.xmas_cookies,
    'last_afk_claim_at', v_wallet.last_afk_claim_at
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. RPC #4: SPEND CURRENCY (UNBOUNDED NUMERIC GOLD — ZERO OVERFLOW!)
-- ----------------------------------------------------------------------------
create or replace function public.rpc_spend_currency(
  p_tx_id uuid,
  p_reason text,
  p_gold numeric default 0,
  p_diamond bigint default 0,
  p_xmas_cookies bigint default 0,
  p_bonus_gold numeric default 0,
  p_bonus_diamond bigint default 0,
  p_bonus_cookies bigint default 0,
  p_meta jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_wallet public.player_wallets%rowtype;
  v_cost_gold numeric := greatest(0::numeric, floor(coalesce(p_gold, 0)));
  v_cost_dia bigint := greatest(0, coalesce(p_diamond, 0));
  v_cost_ck bigint := greatest(0, coalesce(p_xmas_cookies, 0));
  v_add_gold numeric := 0;
  v_add_dia bigint := 0;
  v_add_ck bigint := 0;
  v_rec_cp numeric;
  v_pulls int;
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;
  if p_tx_id is null then
    raise exception 'INVALID_TX_ID';
  end if;
  if v_cost_gold = 0 and v_cost_dia = 0 and v_cost_ck = 0 then
    raise exception 'ZERO_SPEND';
  end if;

  if p_reason not in (
    'growth_upgrade', 'hero_lvup', 'gear_summon', 'hero_banner', 'xmas_banner',
    'shop_gold_small', 'shop_gold_big', 'shop_tickets', 'trait_reroll'
  ) then
    raise exception 'INVALID_SPEND_REASON';
  end if;

  insert into public.player_wallets (user_id) values (v_uid) on conflict (user_id) do nothing;

  select * into v_wallet
  from public.player_wallets
  where user_id = v_uid
  for update;

  if exists (select 1 from public.currency_ledger where user_id = v_uid and tx_id = p_tx_id) then
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'gold', v_wallet.gold,
      'diamond', v_wallet.diamond,
      'xmas_cookies', v_wallet.xmas_cookies
    );
  end if;

  v_rec_cp := private.calc_stage_rec_cp(v_wallet.max_stage);

  if p_reason = 'gear_summon' then
    if v_cost_dia not in (1000, 2700) then
      raise exception 'INVALID_PRICE';
    end if;
  elsif p_reason = 'hero_banner' then
    if v_cost_dia not in (600, 5500) then
      raise exception 'INVALID_PRICE';
    end if;
    v_pulls := case when v_cost_dia = 5500 then 10 else 1 end;
    v_add_gold := greatest(0::numeric, least(round(v_rec_cp * 1.0::numeric * v_pulls::numeric), floor(coalesce(p_bonus_gold, 0))));
  elsif p_reason = 'xmas_banner' then
    if v_cost_ck not in (100, 900) then
      raise exception 'INVALID_PRICE';
    end if;
    v_pulls := case when v_cost_ck = 900 then 10 else 1 end;
    v_add_gold := greatest(0::numeric, least(round(v_rec_cp * 0.60::numeric * v_pulls::numeric), floor(coalesce(p_bonus_gold, 0))));
    v_add_dia  := greatest(0, least(250 * v_pulls, coalesce(p_bonus_diamond, 0)));
    v_add_ck   := greatest(0, least(case when v_pulls = 10 then 450 else 80 end, coalesce(p_bonus_cookies, 0)));
  elsif p_reason = 'shop_gold_small' then
    v_cost_dia := 500;
    v_add_gold := greatest(30000::numeric, round(v_rec_cp * 0.45::numeric));
  elsif p_reason = 'shop_gold_big' then
    v_cost_dia := 1500;
    v_add_gold := greatest(120000::numeric, round(v_rec_cp * 1.60::numeric));
  elsif p_reason = 'shop_tickets' then
    if v_cost_dia < 2500 then
      raise exception 'INVALID_PRICE';
    end if;
  elsif p_reason = 'trait_reroll' then
    if v_cost_dia < 10 then
      raise exception 'INVALID_PRICE';
    end if;
  end if;

  if v_wallet.gold < v_cost_gold
     or v_wallet.diamond < v_cost_dia
     or v_wallet.xmas_cookies < v_cost_ck then
    return jsonb_build_object(
      'ok', false,
      'error', 'INSUFFICIENT_FUNDS',
      'gold', v_wallet.gold,
      'diamond', v_wallet.diamond,
      'xmas_cookies', v_wallet.xmas_cookies
    );
  end if;

  update public.player_wallets
  set
    gold = gold - v_cost_gold + v_add_gold,
    diamond = diamond - v_cost_dia + v_add_dia,
    xmas_cookies = xmas_cookies - v_cost_ck + v_add_ck,
    updated_at = now()
  where user_id = v_uid
  returning * into v_wallet;

  insert into public.currency_ledger (
    user_id, tx_id, action, delta_gold, delta_diamond, delta_xmas_cookies,
    balance_gold, balance_diamond, balance_xmas_cookies, meta
  ) values (
    v_uid, p_tx_id, 'spend:' || p_reason,
    (v_add_gold - v_cost_gold), (v_add_dia - v_cost_dia), (v_add_ck - v_cost_ck),
    v_wallet.gold, v_wallet.diamond, v_wallet.xmas_cookies,
    coalesce(p_meta, '{}'::jsonb)
  );

  return jsonb_build_object(
    'ok', true,
    'granted_gold', v_add_gold,
    'granted_diamond', v_add_dia,
    'granted_xmas_cookies', v_add_ck,
    'gold', v_wallet.gold,
    'diamond', v_wallet.diamond,
    'xmas_cookies', v_wallet.xmas_cookies
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 7. RPC #5: SAVE SYNC (ADVANCES max_stage SMOOTHLY + STRIPS CURRENCIES)
-- ----------------------------------------------------------------------------
create or replace function public.rpc_sync_save(
  p_save jsonb,
  p_stage int default 1
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_wallet public.player_wallets%rowtype;
  v_clean_save jsonb;
  v_safe_stage int;
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;
  if p_save is null or jsonb_typeof(p_save) <> 'object' then
    raise exception 'INVALID_SAVE';
  end if;

  insert into public.player_wallets (user_id) values (v_uid) on conflict (user_id) do nothing;

  select * into v_wallet
  from public.player_wallets
  where user_id = v_uid
  for update;

  v_clean_save := p_save - 'gold' - 'diamond' - 'xmasCookies';
  v_safe_stage := greatest(1, least(10000, least(v_wallet.max_stage + 10, coalesce(p_stage, 1))));

  update public.player_wallets
  set
    max_stage = greatest(max_stage, v_safe_stage),
    updated_at = now()
  where user_id = v_uid
  returning * into v_wallet;

  insert into public.player_saves (user_id, save_version, stage, save_data, updated_at)
  values (v_uid, coalesce((v_clean_save->>'v')::int, 4), v_safe_stage, v_clean_save, now())
  on conflict (user_id) do update
  set
    save_version = excluded.save_version,
    stage = excluded.stage,
    save_data = excluded.save_data,
    updated_at = now();

  return jsonb_build_object(
    'ok', true,
    'gold', v_wallet.gold,
    'diamond', v_wallet.diamond,
    'xmas_cookies', v_wallet.xmas_cookies,
    'max_stage', v_wallet.max_stage,
    'synced_at', now()
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 8. LOCK DOWN EXECUTE PRIVILEGES FOR UPDATED FUNCTION SIGNATURES
-- ----------------------------------------------------------------------------
revoke all on function public.rpc_bootstrap_player(int, int, numeric, bigint, bigint) from public, anon;
revoke all on function public.rpc_claim_combat_batch(uuid, int, int, int, int, int, int, int, text) from public, anon;
revoke all on function public.rpc_claim_reward(uuid, text, text, int, int, int, jsonb) from public, anon;
revoke all on function public.rpc_spend_currency(uuid, text, numeric, bigint, bigint, numeric, bigint, bigint, jsonb) from public, anon;
revoke all on function public.rpc_sync_save(jsonb, int) from public, anon;

grant execute on function public.rpc_bootstrap_player(int, int, numeric, bigint, bigint) to authenticated;
grant execute on function public.rpc_claim_combat_batch(uuid, int, int, int, int, int, int, int, text) to authenticated;
grant execute on function public.rpc_claim_reward(uuid, text, text, int, int, int, jsonb) to authenticated;
grant execute on function public.rpc_spend_currency(uuid, text, numeric, bigint, bigint, numeric, bigint, bigint, jsonb) to authenticated;
grant execute on function public.rpc_sync_save(jsonb, int) to authenticated;

commit;
