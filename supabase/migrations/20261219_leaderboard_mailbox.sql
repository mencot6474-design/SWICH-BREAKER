-- ============================================================================
-- SWITCHBREAKER Tahap 4 · Global Leaderboard & Server Mailbox (RLS + RPC)
-- Target Supabase Project: ivdyverdicqzmztwwjsp
--
-- Security guarantees:
--   1. ZERO direct INSERT/UPDATE/DELETE from anon/authenticated on
--      player_leaderboard or player_mail.
--   2. Leaderboard reads NEVER expose emails, full UUIDs, save JSON, or exact
--      wallet balances. Only display name, avatar id, short #TAG, and metrics.
--   3. max_stage and best_xmas_floor are sourced exclusively from server
--      player_wallets. best_cp and best_wb_dmg are sanity-capped against stage.
--   4. Mail rewards are strictly server-defined, expiry-checked, ownership-
--      checked (global NULL or caller auth.uid()), and idempotently claimed
--      inside player_claims + currency_ledger under SELECT ... FOR UPDATE.
--   5. Safe & idempotent: can be re-run without duplicating seeded mail.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. LEADERBOARD TABLE (PUBLIC-SAFE PROJECTION)
-- ----------------------------------------------------------------------------
create table if not exists public.player_leaderboard (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'COMMANDER' check (char_length(display_name) between 1 and 18),
  avatar_hero_id text check (avatar_hero_id is null or avatar_hero_id ~ '^[a-z0-9_]{1,24}$'),
  max_stage int not null default 1 check (max_stage >= 1),
  best_cp numeric not null default 0 check (best_cp >= 0),
  best_xmas_floor int not null default 1 check (best_xmas_floor >= 1),
  best_wb_dmg numeric not null default 0 check (best_wb_dmg >= 0),
  last_sync_at timestamptz not null default to_timestamp(0),
  updated_at timestamptz not null default now()
);

create index if not exists idx_lb_stage
  on public.player_leaderboard (max_stage desc, best_cp desc, updated_at asc);

create index if not exists idx_lb_cp
  on public.player_leaderboard (best_cp desc, max_stage desc, updated_at asc);

create index if not exists idx_lb_xmas
  on public.player_leaderboard (best_xmas_floor desc, max_stage desc, updated_at asc);

create index if not exists idx_lb_wb
  on public.player_leaderboard (best_wb_dmg desc, max_stage desc, updated_at asc);

alter table public.player_leaderboard enable row level security;
alter table public.player_leaderboard force row level security;

revoke all on public.player_leaderboard from public, anon, authenticated;
grant select on public.player_leaderboard to authenticated;

drop policy if exists player_leaderboard_select_own on public.player_leaderboard;
create policy player_leaderboard_select_own
  on public.player_leaderboard
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 2. SERVER MAILBOX TABLE (ADMIN / SERVICE_ROLE WRITES ONLY)
-- ----------------------------------------------------------------------------
create table if not exists public.player_mail (
  id uuid primary key default gen_random_uuid(),
  target_user_id uuid references auth.users(id) on delete cascade,
  sender text not null default 'REALM COUNCIL' check (char_length(sender) between 1 and 28),
  category text not null default 'reward' check (category in ('reward', 'event', 'notice', 'comp')),
  title text not null check (char_length(title) between 1 and 64),
  body text not null check (char_length(body) between 1 and 1000),
  reward_gold numeric not null default 0 check (reward_gold >= 0),
  reward_diamond bigint not null default 0 check (reward_diamond >= 0),
  reward_cookies bigint not null default 0 check (reward_cookies >= 0),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_player_mail_target_created
  on public.player_mail (target_user_id, created_at desc);

alter table public.player_mail enable row level security;
alter table public.player_mail force row level security;

revoke all on public.player_mail from public, anon, authenticated;
grant select on public.player_mail to authenticated;

drop policy if exists player_mail_select_visible on public.player_mail;
create policy player_mail_select_visible
  on public.player_mail
  for select
  to authenticated
  using (
    (target_user_id is null or target_user_id = (select auth.uid()))
    and (expires_at is null or expires_at > now())
  );

-- Idempotent launch welcome mail (visible to all Hunters; claimed once per account)
insert into public.player_mail (
  id, target_user_id, sender, category, title, body,
  reward_gold, reward_diamond, reward_cookies, expires_at
) values (
  '00000000-0000-4000-8000-000000000001'::uuid,
  null,
  'SANCTUARY COUNCIL',
  'reward',
  'Welcome to SWITCHBREAKER',
  'Thank you for joining the Sanctuary. Claim this starter supply pack to temper your blade, climb the global leaderboard, and prepare for Titan Raids.',
  15000,
  500,
  0,
  null
) on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 3. RPC: SYNC LEADERBOARD PROFILE (CLAMPED TO SERVER WALLET TRUTH)
-- ----------------------------------------------------------------------------
create or replace function public.rpc_sync_leaderboard(
  p_name text default 'COMMANDER',
  p_avatar_hero_id text default null,
  p_cp numeric default 0,
  p_wb_dmg numeric default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_wallet public.player_wallets%rowtype;
  v_existing public.player_leaderboard%rowtype;
  v_clean_name text;
  v_clean_avatar text;
  v_rec_cp numeric;
  v_cp_cap numeric;
  v_wb_cap numeric;
  v_safe_cp numeric;
  v_safe_wb numeric;
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  insert into public.player_wallets (user_id) values (v_uid) on conflict (user_id) do nothing;

  select * into v_wallet
  from public.player_wallets
  where user_id = v_uid;

  select * into v_existing
  from public.player_leaderboard
  where user_id = v_uid;

  -- Gentle 2s rate limit after initial row creation
  if v_existing.user_id is not null and extract(epoch from (now() - v_existing.last_sync_at)) < 2.0 then
    return jsonb_build_object(
      'ok', true,
      'throttled', true,
      'max_stage', v_existing.max_stage,
      'best_cp', v_existing.best_cp,
      'best_xmas_floor', v_existing.best_xmas_floor,
      'best_wb_dmg', v_existing.best_wb_dmg
    );
  end if;

  -- Sanitize display name (strip HTML angle brackets, quotes, control chars)
  v_clean_name := regexp_replace(coalesce(p_name, 'COMMANDER'), '[<>&"''\x00-\x1F]', '', 'g');
  v_clean_name := left(btrim(v_clean_name), 18);
  if v_clean_name = '' then
    v_clean_name := 'COMMANDER';
  end if;

  v_clean_avatar := nullif(lower(btrim(coalesce(p_avatar_hero_id, ''))), '');
  if v_clean_avatar is not null and v_clean_avatar !~ '^[a-z0-9_]{1,24}$' then
    v_clean_avatar := null;
  end if;

  v_rec_cp := private.calc_stage_rec_cp(v_wallet.max_stage);
  v_cp_cap := greatest(1000000::numeric, v_rec_cp * 1000000::numeric);
  v_wb_cap := greatest(5000000::numeric, v_rec_cp * 5000000::numeric);

  v_safe_cp := greatest(0::numeric, least(v_cp_cap, floor(coalesce(p_cp, 0))));
  v_safe_wb := greatest(0::numeric, least(v_wb_cap, floor(coalesce(p_wb_dmg, 0))));

  insert into public.player_leaderboard (
    user_id, display_name, avatar_hero_id,
    max_stage, best_cp, best_xmas_floor, best_wb_dmg,
    last_sync_at, updated_at
  ) values (
    v_uid, v_clean_name, v_clean_avatar,
    greatest(1, v_wallet.max_stage),
    v_safe_cp,
    greatest(1, v_wallet.max_xmas_floor),
    v_safe_wb,
    now(), now()
  )
  on conflict (user_id) do update
  set
    display_name = excluded.display_name,
    avatar_hero_id = excluded.avatar_hero_id,
    max_stage = greatest(public.player_leaderboard.max_stage, excluded.max_stage),
    best_cp = greatest(public.player_leaderboard.best_cp, excluded.best_cp),
    best_xmas_floor = greatest(public.player_leaderboard.best_xmas_floor, excluded.best_xmas_floor),
    best_wb_dmg = greatest(public.player_leaderboard.best_wb_dmg, excluded.best_wb_dmg),
    last_sync_at = now(),
    updated_at = now()
  returning * into v_existing;

  return jsonb_build_object(
    'ok', true,
    'display_name', v_existing.display_name,
    'avatar_hero_id', v_existing.avatar_hero_id,
    'max_stage', v_existing.max_stage,
    'best_cp', v_existing.best_cp,
    'best_xmas_floor', v_existing.best_xmas_floor,
    'best_wb_dmg', v_existing.best_wb_dmg
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 4. RPC: GET GLOBAL LEADERBOARD (ZERO EMAIL / FULL UUID LEAKAGE)
-- ----------------------------------------------------------------------------
create or replace function public.rpc_get_leaderboard(
  p_metric text default 'stage',
  p_limit int default 50
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_metric text := lower(coalesce(p_metric, 'stage'));
  v_limit int := greatest(1, least(100, coalesce(p_limit, 50)));
  v_entries jsonb := '[]'::jsonb;
  v_me jsonb := null;
  v_total bigint := 0;
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  if v_metric not in ('stage', 'cp', 'xmas', 'wb') then
    v_metric := 'stage';
  end if;

  select count(*) into v_total from public.player_leaderboard;

  with ranked as (
    select
      user_id,
      display_name,
      avatar_hero_id,
      max_stage,
      best_cp,
      best_xmas_floor,
      best_wb_dmg,
      updated_at,
      row_number() over (
        order by
          case
            when v_metric = 'cp'   then best_cp
            when v_metric = 'xmas' then best_xmas_floor::numeric
            when v_metric = 'wb'   then best_wb_dmg
            else max_stage::numeric
          end desc,
          case
            when v_metric = 'stage' then best_cp
            else max_stage::numeric
          end desc,
          updated_at asc
      ) as rnk
    from public.player_leaderboard
  )
  select
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'rank', r.rnk,
            'tag', upper(left(replace(r.user_id::text, '-', ''), 4)),
            'display_name', r.display_name,
            'avatar_hero_id', r.avatar_hero_id,
            'max_stage', r.max_stage,
            'best_cp', r.best_cp,
            'best_xmas_floor', r.best_xmas_floor,
            'best_wb_dmg', r.best_wb_dmg,
            'is_me', (r.user_id = v_uid)
          ) order by r.rnk asc
        )
        from ranked r
        where r.rnk <= v_limit
      ),
      '[]'::jsonb
    ),
    (
      select jsonb_build_object(
        'rank', r.rnk,
        'tag', upper(left(replace(r.user_id::text, '-', ''), 4)),
        'display_name', r.display_name,
        'avatar_hero_id', r.avatar_hero_id,
        'max_stage', r.max_stage,
        'best_cp', r.best_cp,
        'best_xmas_floor', r.best_xmas_floor,
        'best_wb_dmg', r.best_wb_dmg,
        'is_me', true
      )
      from ranked r
      where r.user_id = v_uid
      limit 1
    )
  into v_entries, v_me;

  return jsonb_build_object(
    'ok', true,
    'metric', v_metric,
    'total_players', v_total,
    'entries', v_entries,
    'me', v_me,
    'server_now', now()
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 5. RPC: GET MAILBOX
-- ----------------------------------------------------------------------------
create or replace function public.rpc_get_mailbox()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_items jsonb := '[]'::jsonb;
  v_unclaimed bigint := 0;
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  with visible as (
    select
      m.id,
      m.sender,
      m.category,
      m.title,
      m.body,
      m.reward_gold,
      m.reward_diamond,
      m.reward_cookies,
      m.expires_at,
      m.created_at,
      exists (
        select 1 from public.player_claims c
        where c.user_id = v_uid
          and c.claim_key = 'mail:' || m.id::text
      ) as claimed
    from public.player_mail m
    where (m.target_user_id is null or m.target_user_id = v_uid)
      and (m.expires_at is null or m.expires_at > now())
  )
  select
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', v.id,
            'sender', v.sender,
            'category', v.category,
            'title', v.title,
            'body', v.body,
            'reward_gold', v.reward_gold,
            'reward_diamond', v.reward_diamond,
            'reward_cookies', v.reward_cookies,
            'has_reward', (v.reward_gold > 0 or v.reward_diamond > 0 or v.reward_cookies > 0),
            'claimed', v.claimed,
            'expires_at', v.expires_at,
            'created_at', v.created_at
          ) order by v.claimed asc, v.created_at desc
        )
        from visible v
      ),
      '[]'::jsonb
    ),
    (
      select count(*)
      from visible v
      where not v.claimed
    )
  into v_items, v_unclaimed;

  return jsonb_build_object(
    'ok', true,
    'unclaimed_count', v_unclaimed,
    'items', v_items,
    'server_now', now()
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. RPC: CLAIM SINGLE MAIL (ATOMIC + IDEMPOTENT)
-- ----------------------------------------------------------------------------
create or replace function public.rpc_claim_mail(
  p_tx_id uuid,
  p_mail_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_wallet public.player_wallets%rowtype;
  v_mail public.player_mail%rowtype;
  v_claim_key text;
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;
  if p_tx_id is null or p_mail_id is null then
    raise exception 'INVALID_PARAMS';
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

  select * into v_mail
  from public.player_mail
  where id = p_mail_id
    and (target_user_id is null or target_user_id = v_uid)
    and (expires_at is null or expires_at > now());

  if v_mail.id is null then
    return jsonb_build_object(
      'ok', false,
      'error', 'MAIL_NOT_FOUND',
      'gold', v_wallet.gold,
      'diamond', v_wallet.diamond,
      'xmas_cookies', v_wallet.xmas_cookies
    );
  end if;

  v_claim_key := 'mail:' || v_mail.id::text;
  if exists (select 1 from public.player_claims where user_id = v_uid and claim_key = v_claim_key) then
    return jsonb_build_object(
      'ok', false,
      'error', 'ALREADY_CLAIMED',
      'gold', v_wallet.gold,
      'diamond', v_wallet.diamond,
      'xmas_cookies', v_wallet.xmas_cookies
    );
  end if;

  update public.player_wallets
  set
    gold = gold + v_mail.reward_gold,
    diamond = diamond + v_mail.reward_diamond,
    xmas_cookies = xmas_cookies + v_mail.reward_cookies,
    updated_at = now()
  where user_id = v_uid
  returning * into v_wallet;

  insert into public.player_claims (
    user_id, claim_key, kind, gold_awarded, diamond_awarded, cookies_awarded
  ) values (
    v_uid, v_claim_key, 'mail', v_mail.reward_gold, v_mail.reward_diamond, v_mail.reward_cookies
  );

  insert into public.currency_ledger (
    user_id, tx_id, action, delta_gold, delta_diamond, delta_xmas_cookies,
    balance_gold, balance_diamond, balance_xmas_cookies, meta
  ) values (
    v_uid, p_tx_id, 'claim:mail',
    v_mail.reward_gold, v_mail.reward_diamond, v_mail.reward_cookies,
    v_wallet.gold, v_wallet.diamond, v_wallet.xmas_cookies,
    jsonb_build_object('mail_id', v_mail.id, 'title', v_mail.title)
  );

  return jsonb_build_object(
    'ok', true,
    'mail_id', v_mail.id,
    'delta_gold', v_mail.reward_gold,
    'delta_diamond', v_mail.reward_diamond,
    'delta_xmas_cookies', v_mail.reward_cookies,
    'gold', v_wallet.gold,
    'diamond', v_wallet.diamond,
    'xmas_cookies', v_wallet.xmas_cookies
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 7. RPC: CLAIM ALL UNCLAIMED MAIL (ATOMIC BATCH)
-- ----------------------------------------------------------------------------
create or replace function public.rpc_claim_all_mail(p_tx_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_wallet public.player_wallets%rowtype;
  v_mail record;
  v_cnt int := 0;
  v_sum_gold numeric := 0;
  v_sum_dia bigint := 0;
  v_sum_ck bigint := 0;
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
      'claimed_count', 0,
      'gold', v_wallet.gold,
      'diamond', v_wallet.diamond,
      'xmas_cookies', v_wallet.xmas_cookies
    );
  end if;

  for v_mail in
    select m.*
    from public.player_mail m
    where (m.target_user_id is null or m.target_user_id = v_uid)
      and (m.expires_at is null or m.expires_at > now())
      and not exists (
        select 1 from public.player_claims c
        where c.user_id = v_uid and c.claim_key = 'mail:' || m.id::text
      )
    order by m.created_at asc
  loop
    insert into public.player_claims (
      user_id, claim_key, kind, gold_awarded, diamond_awarded, cookies_awarded
    ) values (
      v_uid, 'mail:' || v_mail.id::text, 'mail',
      v_mail.reward_gold, v_mail.reward_diamond, v_mail.reward_cookies
    );
    v_sum_gold := v_sum_gold + v_mail.reward_gold;
    v_sum_dia  := v_sum_dia + v_mail.reward_diamond;
    v_sum_ck   := v_sum_ck + v_mail.reward_cookies;
    v_cnt := v_cnt + 1;
  end loop;

  if v_cnt = 0 then
    return jsonb_build_object(
      'ok', true,
      'claimed_count', 0,
      'delta_gold', 0,
      'delta_diamond', 0,
      'delta_xmas_cookies', 0,
      'gold', v_wallet.gold,
      'diamond', v_wallet.diamond,
      'xmas_cookies', v_wallet.xmas_cookies
    );
  end if;

  update public.player_wallets
  set
    gold = gold + v_sum_gold,
    diamond = diamond + v_sum_dia,
    xmas_cookies = xmas_cookies + v_sum_ck,
    updated_at = now()
  where user_id = v_uid
  returning * into v_wallet;

  insert into public.currency_ledger (
    user_id, tx_id, action, delta_gold, delta_diamond, delta_xmas_cookies,
    balance_gold, balance_diamond, balance_xmas_cookies, meta
  ) values (
    v_uid, p_tx_id, 'claim:mail_all',
    v_sum_gold, v_sum_dia, v_sum_ck,
    v_wallet.gold, v_wallet.diamond, v_wallet.xmas_cookies,
    jsonb_build_object('claimed_count', v_cnt)
  );

  return jsonb_build_object(
    'ok', true,
    'claimed_count', v_cnt,
    'delta_gold', v_sum_gold,
    'delta_diamond', v_sum_dia,
    'delta_xmas_cookies', v_sum_ck,
    'gold', v_wallet.gold,
    'diamond', v_wallet.diamond,
    'xmas_cookies', v_wallet.xmas_cookies
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 8. LOCK DOWN EXECUTE PRIVILEGES
-- ----------------------------------------------------------------------------
revoke all on function public.rpc_sync_leaderboard(text, text, numeric, numeric) from public, anon;
revoke all on function public.rpc_get_leaderboard(text, int) from public, anon;
revoke all on function public.rpc_get_mailbox() from public, anon;
revoke all on function public.rpc_claim_mail(uuid, uuid) from public, anon;
revoke all on function public.rpc_claim_all_mail(uuid) from public, anon;

grant execute on function public.rpc_sync_leaderboard(text, text, numeric, numeric) to authenticated;
grant execute on function public.rpc_get_leaderboard(text, int) to authenticated;
grant execute on function public.rpc_get_mailbox() to authenticated;
grant execute on function public.rpc_claim_mail(uuid, uuid) to authenticated;
grant execute on function public.rpc_claim_all_mail(uuid) to authenticated;

commit;
