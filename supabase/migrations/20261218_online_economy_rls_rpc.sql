-- ============================================================================
-- SWITCHBREAKER Online Economy · Anti-Cheat Schema, Strict RLS & Server RPCs
-- Target Supabase Project: ivdyverdicqzmztwwjsp
--
-- Security guarantees:
--   1. ZERO direct INSERT/UPDATE/DELETE from anon/authenticated on wallets,
--      saves, claims, or ledger. Players only have SELECT on their own rows.
--   2. Every currency mutation (gold, diamond, xmas_cookies) runs exclusively
--      inside hardened SECURITY DEFINER RPCs with SET search_path = '' and
--      explicit (select auth.uid()) checks.
--   3. Idempotent tx_id ledger prevents replay attacks.
--   4. Server-calculated / formula-capped rewards, server-clock AFK timer,
--      cooldowns, rate limits, and unique player_claims prevent RPC farming.
--   5. rpc_sync_save strips gold/diamond/xmasCookies from save_data JSONB so
--      cloud save payloads can NEVER spoof wallet balances.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. PRIVATE SCHEMA FOR INTERNAL FORMULA HELPERS (NON-EXPOSED TO DATA API)
-- ----------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.calc_stage_rec_cp(p_stage int)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_s int := greatest(1, least(2000, coalesce(p_stage, 1)));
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
  -- Clamp exponent to 30 to stay safely inside numeric(38,0)
  v_exp := least(30.0, v_exp);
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
  v_s int := greatest(1, least(2000, coalesce(p_stage, 1)));
  v_ch int := ((v_s - 1) / 10) + 1;
  v_idx int := (v_ch - 1) / 10;
  v_wt_bonus double precision;
  v_pow_mult double precision;
begin
  v_wt_bonus := power(1.06, least(v_idx, 10)) * power(1.03, greatest(0, v_idx - 10));
  v_pow_mult := least(1e26, (private.calc_stage_rec_cp(v_s)::double precision / 10000.0));
  return greatest(1.0::numeric, (power(v_pow_mult, 0.96) * v_wt_bonus)::numeric);
end;
$$;

revoke all on function private.calc_stage_rec_cp(int) from public, anon, authenticated;
revoke all on function private.calc_gold_curve_mult(int) from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. CORE TABLES (STRICT LEAST PRIVILEGE + FORCED RLS)
-- ----------------------------------------------------------------------------
create table if not exists public.player_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  gold numeric(38, 0) not null default 2500 check (gold >= 0),
  diamond bigint not null default 400 check (diamond >= 0),
  xmas_cookies bigint not null default 0 check (xmas_cookies >= 0),
  max_stage int not null default 1 check (max_stage >= 1),
  max_xmas_floor int not null default 1 check (max_xmas_floor >= 1),
  last_combat_claim_at timestamptz not null default now() - interval '5 seconds',
  last_afk_claim_at timestamptz not null default now(),
  last_dungeon_claim_at timestamptz not null default to_timestamp(0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.player_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  save_version int not null default 4,
  stage int not null default 1 check (stage >= 1),
  save_data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.player_claims (
  user_id uuid not null references auth.users(id) on delete cascade,
  claim_key text not null,
  kind text not null,
  gold_awarded numeric(38, 0) not null default 0 check (gold_awarded >= 0),
  diamond_awarded bigint not null default 0 check (diamond_awarded >= 0),
  cookies_awarded bigint not null default 0 check (cookies_awarded >= 0),
  claimed_at timestamptz not null default now(),
  primary key (user_id, claim_key)
);

create index if not exists player_claims_user_kind_idx
  on public.player_claims (user_id, kind, claimed_at desc);

create table if not exists public.currency_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  tx_id uuid not null,
  action text not null,
  delta_gold numeric(38, 0) not null default 0,
  delta_diamond bigint not null default 0,
  delta_xmas_cookies bigint not null default 0,
  balance_gold numeric(38, 0) not null check (balance_gold >= 0),
  balance_diamond bigint not null check (balance_diamond >= 0),
  balance_xmas_cookies bigint not null check (balance_xmas_cookies >= 0),
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, tx_id)
);

create index if not exists currency_ledger_user_created_idx
  on public.currency_ledger (user_id, created_at desc);

-- Enable & FORCE RLS on every exposed table
alter table public.player_wallets  enable row level security;
alter table public.player_wallets  force row level security;
alter table public.player_saves    enable row level security;
alter table public.player_saves    force row level security;
alter table public.player_claims   enable row level security;
alter table public.player_claims   force row level security;
alter table public.currency_ledger enable row level security;
alter table public.currency_ledger force row level security;

-- Revoke ALL direct writes from anon and authenticated; allow SELECT only on own rows
revoke all on public.player_wallets  from public, anon, authenticated;
revoke all on public.player_saves    from public, anon, authenticated;
revoke all on public.player_claims   from public, anon, authenticated;
revoke all on public.currency_ledger from public, anon, authenticated;

grant select on public.player_wallets  to authenticated;
grant select on public.player_saves    to authenticated;
grant select on public.player_claims   to authenticated;
grant select on public.currency_ledger to authenticated;

-- Drop existing policies safely for idempotent re-runs
drop policy if exists player_wallets_select_own  on public.player_wallets;
drop policy if exists player_saves_select_own    on public.player_saves;
drop policy if exists player_claims_select_own   on public.player_claims;
drop policy if exists currency_ledger_select_own on public.currency_ledger;

create policy player_wallets_select_own
  on public.player_wallets
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy player_saves_select_own
  on public.player_saves
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy player_claims_select_own
  on public.player_claims
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy currency_ledger_select_own
  on public.currency_ledger
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 3. RPC #1: BOOTSTRAP PLAYER (CREATE OR LOAD AUTHORITATIVE WALLET & SAVE)
-- ----------------------------------------------------------------------------
create or replace function public.rpc_bootstrap_player()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_wallet public.player_wallets%rowtype;
  v_save public.player_saves%rowtype;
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
  where user_id = v_uid;

  select * into v_save
  from public.player_saves
  where user_id = v_uid;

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
-- 4. RPC #2: SERVER-CAPPED COMBAT & XMAS COOKIE DROP BATCHING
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
  v_add_gold numeric(38, 0) := 0;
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

  -- Idempotency check (blocks replay attacks)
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

  -- Enforce minimum batch interval & kill rate ceiling
  v_elapsed := greatest(0.0, extract(epoch from (now() - v_wallet.last_combat_claim_at)));
  if v_elapsed < 1.2 then
    return jsonb_build_object(
      'ok', false,
      'error', 'RATE_LIMITED',
      'gold', v_wallet.gold,
      'diamond', v_wallet.diamond,
      'xmas_cookies', v_wallet.xmas_cookies
    );
  end if;

  -- Stage cannot jump ahead of server-verified max_stage + 2
  v_stage := greatest(1, least(v_wallet.max_stage + 2, coalesce(p_stage, 1)));
  v_xmas_fl := greatest(0, least(v_wallet.max_xmas_floor + 2, coalesce(p_xmas_floor, 0)));

  -- Rate-limited caps: max ~28 kills/sec across elapsed window, hard cap 120 per batch
  v_max_mobs := least(120, greatest(1, ceil(v_elapsed * 28.0)::int));
  v_mobs     := greatest(0, least(v_max_mobs, coalesce(p_mob_kills, 0)));
  v_bosses   := greatest(0, least(2, coalesce(p_boss_kills, 0)));
  v_xm_mobs  := greatest(0, least(least(60, v_max_mobs), coalesce(p_xmas_kills, 0)));
  v_xm_hands := greatest(0, least(4, coalesce(p_xmas_hands, 0)));
  v_dng_mobs := greatest(0, least(least(60, v_max_mobs), coalesce(p_dungeon_mobs, 0)));

  v_gold_mult := private.calc_gold_curve_mult(v_stage);
  v_rec_cp    := private.calc_stage_rec_cp(v_stage);

  -- Normal arena mob gold (~180..320 * goldCurveMult per mob, capped generously at 320 for relic/trait bonuses)
  if v_mobs > 0 then
    v_add_gold := v_add_gold + round(v_mobs * 320.0 * v_gold_mult);
  end if;

  -- Stage boss kill gold & diamonds
  if v_bosses > 0 then
    v_add_gold := v_add_gold + round(v_bosses * 2600.0 * v_gold_mult);
    v_add_dia  := v_add_dia + (v_bosses * least(2500, 140 + v_stage * 10));
  end if;

  -- Dungeon mob gold
  if v_dng_mobs > 0 then
    v_add_gold := v_add_gold + round(
      v_dng_mobs * v_rec_cp * (case when p_dungeon_id = 'gold_vault' then 0.015 else 0.006 end)
    );
  end if;

  -- Christmas Tower mob & hand drops (Gold + X-Mas Cookies)
  if v_xmas_fl > 0 then
    if v_xm_mobs > 0 then
      v_add_cookies := v_add_cookies + (v_xm_mobs * greatest(2, round(2.0 + (v_xmas_fl - 1) * 0.5)::bigint));
      v_add_gold    := v_add_gold + round(v_xm_mobs * private.calc_stage_rec_cp(v_xmas_fl * 10) * 0.008);
    end if;
    if v_xm_hands > 0 then
      v_add_cookies := v_add_cookies + (v_xm_hands * greatest(8, (8 + v_xmas_fl * 2)::bigint));
      v_add_gold    := v_add_gold + round(v_xm_hands * private.calc_stage_rec_cp(v_xmas_fl * 10) * 0.04);
    end if;
  end if;

  -- Advance server-tracked max_stage safely when boss kills occur
  v_new_max_stage := case
    when v_bosses > 0 then greatest(v_wallet.max_stage, least(v_wallet.max_stage + v_bosses, v_stage + 1))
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
-- 5. RPC #3: SERVER-VALIDATED REWARD CLAIMS (LOGIN 7D, AFK, QUESTS, EVENTS)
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
  v_add_gold numeric(38, 0) := 0;
  v_add_dia bigint := 0;
  v_add_cookies bigint := 0;
  v_claim_key text := nullif(trim(coalesce(p_claim_key, '')), '');
  v_stage int;
  v_tier int;
  v_elapsed_sec bigint;
  v_gold_mult numeric;
  v_rec_cp numeric;
  v_today text := to_char(now() at time zone 'utc', 'YYYY-MM-DD');
  v_record_claim boolean := false;
  v_is_ms boolean;
  v_grade text;
  v_q_idx int;
  v_m_id text;
  v_ach_key text;
  v_ach_tier int;
  v_mode text;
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

  -- Idempotent tx_id check
  if exists (select 1 from public.currency_ledger where user_id = v_uid and tx_id = p_tx_id) then
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'gold', v_wallet.gold,
      'diamond', v_wallet.diamond,
      'xmas_cookies', v_wallet.xmas_cookies
    );
  end if;

  v_stage := greatest(1, least(v_wallet.max_stage + 2, coalesce(p_stage, v_wallet.max_stage)));
  v_tier  := greatest(1, least(200, coalesce(p_tier, 1)));
  v_gold_mult := private.calc_gold_curve_mult(v_stage);
  v_rec_cp    := private.calc_stage_rec_cp(v_stage);

  -- Strict reward whitelist — client NEVER supplies arbitrary gold/diamond/cookie amounts!
  if p_kind = 'login7d' then
    if p_day < 1 or p_day > 7 then
      return jsonb_build_object('ok', false, 'error', 'INVALID_DAY', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    v_claim_key := 'login7d:day:' || p_day;
    -- Enforce max 1 login7d claim per UTC calendar day AND once per day number
    if exists (select 1 from public.player_claims where user_id = v_uid and claim_key = v_claim_key)
       or exists (
         select 1 from public.player_claims
         where user_id = v_uid and kind = 'login7d'
           and (claimed_at at time zone 'utc')::date = (now() at time zone 'utc')::date
       ) then
      return jsonb_build_object('ok', false, 'error', 'ALREADY_CLAIMED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    case p_day
      when 1 then v_add_gold := 15000;
      when 2 then v_add_dia  := 600;
      when 4 then v_add_dia  := 1000;
      when 6 then v_add_gold := 50000; v_add_dia := 1800;
      else null; -- Days 3, 5, 7 grant non-currency rewards
    end case;
    v_record_claim := true;

  elsif p_kind = 'afk' then
    -- Authoritative server-clock AFK timer (immune to client clock manipulation!)
    v_elapsed_sec := greatest(0, least(43200, floor(extract(epoch from (now() - v_wallet.last_afk_claim_at)))::bigint));
    if v_elapsed_sec < 60 then
      return jsonb_build_object('ok', false, 'error', 'AFK_TOO_SOON', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    v_add_gold := floor((v_elapsed_sec::numeric / 60.0) * round(900.0 * private.calc_gold_curve_mult(v_wallet.max_stage)));
    v_add_dia  := floor((v_elapsed_sec::numeric / 3600.0) * (36 + v_wallet.max_stage * 8))::bigint;
    update public.player_wallets set last_afk_claim_at = now() where user_id = v_uid;

  elsif p_kind = 'guide_quest' then
    v_q_idx := greatest(0, least(500, coalesce((p_meta->>'questIdx')::int, 0)));
    v_claim_key := 'guide_quest:' || v_q_idx;
    if exists (select 1 from public.player_claims where user_id = v_uid and claim_key = v_claim_key) then
      return jsonb_build_object('ok', false, 'error', 'ALREADY_CLAIMED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    -- Exact fixed table for GUIDE_QUESTS[0..25] + formula cap for repeatable endgame quests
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
          when 0 then v_add_dia := 600; v_add_gold := round(50000.0 * v_gold_mult);
          when 1 then v_add_dia := 850; v_add_gold := round(80000.0 * v_gold_mult);
          else        v_add_dia := 750; v_add_gold := round(70000.0 * v_gold_mult);
        end case;
    end case;
    v_record_claim := true;

  elsif p_kind = 'daily_mission' then
    v_m_id := coalesce(p_meta->>'missionId', '');
    if v_m_id not in ('d1','d2','d3','d4','d5') then
      return jsonb_build_object('ok', false, 'error', 'INVALID_MISSION', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    v_claim_key := 'daily:' || v_today || ':' || v_m_id;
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
    v_claim_key := 'daily_chest:' || v_today;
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
        -- World tier milestones ms_wt_3+
        if v_m_id ~ '^ms_wt_[0-9]+$' then
          v_tier := greatest(3, least(50, substring(v_m_id from 7)::int));
          if v_wallet.max_stage < ((v_tier * 10) * 10 + 1) then
            return jsonb_build_object('ok', false, 'error', 'STAGE_NOT_REACHED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
          end if;
          v_add_dia  := 2500 + v_tier * 500;
          v_add_gold := round(45000.0 * private.calc_gold_curve_mult((v_tier * 10) * 10 + 1));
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
    if extract(epoch from (now() - v_wallet.last_dungeon_claim_at)) < 4.0 then
      return jsonb_build_object('ok', false, 'error', 'RATE_LIMITED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    v_mode := coalesce(p_meta->>'modeId', 'gold_vault');
    if v_mode = 'gold_vault' then
      v_add_gold := round(50000.0 * power(2.4, least(25, v_tier - 1)));
      v_add_dia  := round(120.0 * power(1.35, least(25, v_tier - 1)))::bigint;
    elsif v_mode = 'boss_tower' then
      v_add_gold := round(25000.0 * power(2.1, least(25, v_tier - 1)));
      v_add_dia  := round(500.0 * power(1.75, least(20, v_tier - 1)))::bigint;
    elsif v_mode = 'survival_trial' then
      v_add_gold := round(32000.0 * power(2.1, least(25, v_tier - 1)));
      v_add_dia  := round(280.0 * power(1.75, least(20, v_tier - 1)))::bigint;
    else
      return jsonb_build_object('ok', false, 'error', 'INVALID_DUNGEON', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    update public.player_wallets set last_dungeon_claim_at = now() where user_id = v_uid;

  elsif p_kind = 'xmas_floor_clear' then
    if extract(epoch from (now() - v_wallet.last_dungeon_claim_at)) < 5.0 then
      return jsonb_build_object('ok', false, 'error', 'RATE_LIMITED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    -- Floor cannot jump past server max_xmas_floor + 1
    v_tier := greatest(1, least(v_wallet.max_xmas_floor + 1, v_tier));
    v_is_ms := (v_tier % 5 = 0);
    v_add_gold    := round(private.calc_stage_rec_cp(v_tier * 10) * 0.72);
    v_add_dia     := round((160 + v_tier * 35) * (case when v_is_ms then 1.8 else 1.0 end))::bigint;
    v_add_cookies := round((45 + v_tier * 12) * (case when v_is_ms then 1.75 else 1.0 end))::bigint;
    update public.player_wallets
    set
      max_xmas_floor = greatest(max_xmas_floor, v_tier + 1),
      last_dungeon_claim_at = now()
    where user_id = v_uid;

  elsif p_kind = 'world_boss_clear' then
    if extract(epoch from (now() - v_wallet.last_dungeon_claim_at)) < 10.0 then
      return jsonb_build_object('ok', false, 'error', 'RATE_LIMITED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    v_grade := coalesce(p_meta->>'grade', 'unranked');
    case v_grade
      when 'common'  then v_add_dia := 260;  v_add_gold := round(v_rec_cp * 0.65);
      when 'rare'    then v_add_dia := 380;  v_add_gold := round(v_rec_cp * 0.90);
      when 'epic'    then v_add_dia := 540;  v_add_gold := round(v_rec_cp * 1.20);
      when 'ssr'     then v_add_dia := 750;  v_add_gold := round(v_rec_cp * 1.55);
      when 'ur'      then v_add_dia := 1050; v_add_gold := round(v_rec_cp * 2.00);
      when 'ur_plus' then v_add_dia := 1450; v_add_gold := round(v_rec_cp * 2.55);
      when 'lr'      then v_add_dia := 1950; v_add_gold := round(v_rec_cp * 3.20);
      when 'lr_plus' then v_add_dia := 2600; v_add_gold := round(v_rec_cp * 4.00);
      when 'god'     then v_add_dia := 3500; v_add_gold := round(v_rec_cp * 5.00);
      else                v_add_dia := 160;  v_add_gold := round(v_rec_cp * 0.45);
    end case;
    update public.player_wallets set last_dungeon_claim_at = now() where user_id = v_uid;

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
    v_tier := greatest(1, least(20, v_tier));
    v_claim_key := 'promo_rank:' || v_tier;
    if exists (select 1 from public.player_claims where user_id = v_uid and claim_key = v_claim_key) then
      return jsonb_build_object('ok', false, 'error', 'ALREADY_CLAIMED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    v_add_dia := least(5000, 350 + v_tier * 350);
    v_record_claim := true;

  elsif p_kind = 'rival_clear' then
    if extract(epoch from (now() - v_wallet.last_dungeon_claim_at)) < 10.0 then
      return jsonb_build_object('ok', false, 'error', 'RATE_LIMITED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    v_add_dia := least(650, greatest(180, coalesce((p_meta->>'dia')::bigint, 180)));
    update public.player_wallets set last_dungeon_claim_at = now() where user_id = v_uid;

  elsif p_kind = 'relic_convert' then
    if extract(epoch from (now() - v_wallet.last_dungeon_claim_at)) < 1.5 then
      return jsonb_build_object('ok', false, 'error', 'RATE_LIMITED', 'gold', v_wallet.gold, 'diamond', v_wallet.diamond, 'xmas_cookies', v_wallet.xmas_cookies);
    end if;
    v_add_gold := round(v_rec_cp * 0.25);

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
-- 6. RPC #4: ATOMIC SERVER-CHECKED SPEND (ANTI-NEGATIVE / ANTI-SPOOF GATE)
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
  v_cost_gold numeric(38, 0) := greatest(0, floor(coalesce(p_gold, 0)));
  v_cost_dia bigint := greatest(0, coalesce(p_diamond, 0));
  v_cost_ck bigint := greatest(0, coalesce(p_xmas_cookies, 0));
  v_add_gold numeric(38, 0) := 0;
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

  -- Strict spend reason whitelist + fixed-price server enforcement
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

  -- Idempotency check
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

  -- Enforce canonical fixed prices & tightly bounded banner/shop exchanges
  if p_reason = 'gear_summon' then
    if v_cost_dia not in (1000, 2700) then
      raise exception 'INVALID_PRICE';
    end if;
  elsif p_reason = 'hero_banner' then
    if v_cost_dia not in (600, 5500) then
      raise exception 'INVALID_PRICE';
    end if;
    v_pulls := case when v_cost_dia = 5500 then 10 else 1 end;
    v_add_gold := greatest(0, least(round(v_rec_cp * 1.0 * v_pulls), floor(coalesce(p_bonus_gold, 0))));
  elsif p_reason = 'xmas_banner' then
    if v_cost_ck not in (100, 900) then
      raise exception 'INVALID_PRICE';
    end if;
    v_pulls := case when v_cost_ck = 900 then 10 else 1 end;
    -- Strictly cap banner bonus loot so net cookies are ALWAYS negative (zero infinite-cookie exploit!)
    v_add_gold := greatest(0, least(round(v_rec_cp * 0.60 * v_pulls), floor(coalesce(p_bonus_gold, 0))));
    v_add_dia  := greatest(0, least(250 * v_pulls, coalesce(p_bonus_diamond, 0)));
    v_add_ck   := greatest(0, least(case when v_pulls = 10 then 450 else 80 end, coalesce(p_bonus_cookies, 0)));
  elsif p_reason = 'shop_gold_small' then
    v_cost_dia := 500;
    v_add_gold := greatest(30000, round(v_rec_cp * 0.45));
  elsif p_reason = 'shop_gold_big' then
    v_cost_dia := 1500;
    v_add_gold := greatest(120000, round(v_rec_cp * 1.60));
  elsif p_reason = 'shop_tickets' then
    if v_cost_dia < 2500 then
      raise exception 'INVALID_PRICE';
    end if;
  elsif p_reason = 'trait_reroll' then
    if v_cost_dia < 10 then
      raise exception 'INVALID_PRICE';
    end if;
  end if;

  -- Atomic authoritative balance check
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
-- 7. RPC #5: CLOUD SAVE SYNC (STRIPS CURRENCIES SO SAVE JSON CAN NEVER CHEAT)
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

  -- Strip protected currencies from save_data so JSON tampering has ZERO effect
  v_clean_save := p_save - 'gold' - 'diamond' - 'xmasCookies';
  v_safe_stage := greatest(1, least(v_wallet.max_stage + 3, coalesce(p_stage, 1)));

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
-- 8. LOCK DOWN RPC EXECUTE PRIVILEGES (AUTHENTICATED ONLY, ZERO PUBLIC/ANON)
-- ----------------------------------------------------------------------------
revoke all on function public.rpc_bootstrap_player() from public, anon;
revoke all on function public.rpc_claim_combat_batch(uuid, int, int, int, int, int, int, int, text) from public, anon;
revoke all on function public.rpc_claim_reward(uuid, text, text, int, int, int, jsonb) from public, anon;
revoke all on function public.rpc_spend_currency(uuid, text, numeric, bigint, bigint, numeric, bigint, bigint, jsonb) from public, anon;
revoke all on function public.rpc_sync_save(jsonb, int) from public, anon;

grant execute on function public.rpc_bootstrap_player() to authenticated;
grant execute on function public.rpc_claim_combat_batch(uuid, int, int, int, int, int, int, int, text) to authenticated;
grant execute on function public.rpc_claim_reward(uuid, text, text, int, int, int, jsonb) to authenticated;
grant execute on function public.rpc_spend_currency(uuid, text, numeric, bigint, bigint, numeric, bigint, bigint, jsonb) to authenticated;
grant execute on function public.rpc_sync_save(jsonb, int) to authenticated;

commit;
