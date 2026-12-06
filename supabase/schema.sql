-- Blackfield Partners assessments: tables, security rules, and functions.
-- Run once in the Blackfield Partners Supabase project: SQL Editor > New query > paste > Run.
-- Safe to run again; it updates rules without deleting data.

create extension if not exists pgcrypto with schema extensions;

-- Admins. Admin rights also require a second factor (authenticator app) in the current session.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (select 1 from admins where user_id = auth.uid())
$$;

-- Guest access codes. Only the SHA-256 hash is stored.
create table if not exists public.access_codes (
  code_hash text primary key,
  label text,
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

-- Test results. Submitting needs a valid, active guest code; only admins can read.
create table if not exists public.results (
  id text primary key check (char_length(id) between 3 and 40),
  test text not null check (test in ('police', 'teacher')),
  name text not null check (char_length(name) between 1 and 60),
  org text check (char_length(org) <= 80),
  department text check (char_length(department) <= 80),
  answers jsonb not null check (jsonb_typeof(answers) = 'array' and jsonb_array_length(answers) <= 50),
  dims jsonb not null check (jsonb_typeof(dims) = 'object'),
  flags jsonb not null default '[]'::jsonb check (jsonb_typeof(flags) = 'array'),
  access_code text not null,
  created_at timestamptz not null default now()
);

-- Replace the submitted guest code with its hash before anything is stored or checked.
create or replace function public.hash_result_code()
returns trigger language plpgsql set search_path = public, extensions
as $$
begin
  new.access_code := encode(extensions.digest(new.access_code, 'sha256'), 'hex');
  new.created_at := now();
  return new;
end $$;
drop trigger if exists hash_result_code on public.results;
create trigger hash_result_code before insert on public.results
  for each row execute function public.hash_result_code();

create or replace function public.valid_code_hash(h text)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from access_codes
                 where code_hash = h and active and (expires_at is null or expires_at > now()))
$$;

-- Issued badges. Admins only. revoked_at marks a revoked badge.
create table if not exists public.badges (
  id text primary key check (char_length(id) between 3 and 40),
  token text not null check (char_length(token) <= 4000),
  payload jsonb not null,
  email text check (char_length(email) <= 120),
  result_id text references public.results (id) on delete set null,
  issued_by uuid default auth.uid() references auth.users (id),
  issued_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_reason text check (char_length(revoked_reason) <= 200)
);

alter table public.admins enable row level security;
alter table public.access_codes enable row level security;
alter table public.results enable row level security;
alter table public.badges enable row level security;

drop policy if exists "anyone can submit a result" on public.results;
drop policy if exists "submit with a valid code" on public.results;
create policy "submit with a valid code" on public.results
  for insert to anon, authenticated with check (public.valid_code_hash(access_code));

drop policy if exists "admins read results" on public.results;
create policy "admins read results" on public.results
  for select to authenticated using (public.is_admin());

drop policy if exists "admins delete results" on public.results;
create policy "admins delete results" on public.results
  for delete to authenticated using (public.is_admin());

drop policy if exists "admins manage badges" on public.badges;
create policy "admins manage badges" on public.badges
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins read admins" on public.admins;
create policy "admins read admins" on public.admins
  for select to authenticated using (public.is_admin());

drop policy if exists "admins manage codes" on public.access_codes;
create policy "admins manage codes" on public.access_codes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Table permissions, granted explicitly (works with "Grant API access automatically" turned off).
-- Row level security above still decides which rows each person can touch.
revoke all on public.admins, public.access_codes, public.results, public.badges from anon, authenticated;
grant insert on public.results to anon, authenticated;
grant select, delete on public.results to authenticated;
grant select, insert, update on public.badges to authenticated;
grant select on public.admins to authenticated;
grant select, insert, update on public.access_codes to authenticated;

-- Public check for the verification page. Returns only 'active', 'revoked' or 'unknown'.
create or replace function public.badge_status(badge_id text)
returns text language sql stable security definer set search_path = public
as $$
  select case when b.id is null then 'unknown'
              when b.revoked_at is not null then 'revoked'
              else 'active' end
  from (select 1) as one left join badges b on b.id = badge_id
$$;

revoke all on function public.badge_status(text) from public;
grant execute on function public.badge_status(text) to anon, authenticated;
-- The insert rule calls this as the visitor, so they need permission to run it. It only answers yes or no for a hash.
revoke all on function public.valid_code_hash(text) from public;
grant execute on function public.valid_code_hash(text) to anon, authenticated;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Added later: department on results (safe to run again).
alter table public.results add column if not exists department text check (char_length(department) <= 80);

-- Added later: brute-force protection for 6-digit PINs (safe to run again).
-- Each network address gets 10 wrong tries per 15 minutes; after that every check answers no.
create table if not exists public.code_attempts (ip text not null, at timestamptz not null default now());
create index if not exists code_attempts_ip_at on public.code_attempts (ip, at);
alter table public.code_attempts enable row level security;
revoke all on public.code_attempts from anon, authenticated;

create or replace function public.valid_code_hash(h text)
returns boolean language plpgsql volatile security definer set search_path = public
as $$
declare
  v_ip text := coalesce(nullif(split_part(coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for', ''), ',', 1), ''), 'unknown');
  v_ok boolean;
begin
  if (select count(*) from code_attempts a where a.ip = v_ip and a.at > now() - interval '15 minutes') >= 10 then
    return false;
  end if;
  select exists (select 1 from access_codes
                 where code_hash = h and active and (expires_at is null or expires_at > now())) into v_ok;
  if not v_ok then
    insert into code_attempts (ip) values (v_ip);
    delete from code_attempts where at < now() - interval '1 day';
  end if;
  return v_ok;
end $$;
revoke all on function public.valid_code_hash(text) from public;
grant execute on function public.valid_code_hash(text) to anon, authenticated;

-- Added later: admin roles and invites (safe to run again).
-- 1. Roles: 'super' can remove admins; every admin can invite.
alter table public.admins add column if not exists role text not null default 'admin';
alter table public.admins drop constraint if exists admins_role_check;
alter table public.admins add constraint admins_role_check check (role in ('super', 'admin'));
alter table public.admins add column if not exists email text;
update public.admins a set email = lower(u.email) from auth.users u where u.id = a.user_id and a.email is null;

create or replace function public.is_super()
returns boolean language sql stable security definer set search_path = public
as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (select 1 from admins where user_id = auth.uid() and role = 'super')
$$;
revoke all on function public.is_super() from public;
grant execute on function public.is_super() to authenticated;

-- Super admins can remove other admins (never themselves).
drop policy if exists "super removes admins" on public.admins;
create policy "super removes admins" on public.admins
  for delete to authenticated using (public.is_super() and user_id <> auth.uid());
grant delete on public.admins to authenticated;

-- 2. Invites: any admin invites an email; that person signs up, confirms the email, and is made an admin.
create table if not exists public.admin_invites (
  email text primary key check (email = lower(email) and position('@' in email) > 1),
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz
);
alter table public.admin_invites enable row level security;
revoke all on public.admin_invites from anon, authenticated;
grant select, insert, delete on public.admin_invites to authenticated;
drop policy if exists "admins read invites" on public.admin_invites;
create policy "admins read invites" on public.admin_invites for select to authenticated using (public.is_admin());
drop policy if exists "admins create invites" on public.admin_invites;
create policy "admins create invites" on public.admin_invites for insert to authenticated with check (public.is_admin() and invited_by = auth.uid());
drop policy if exists "admins cancel invites" on public.admin_invites;
create policy "admins cancel invites" on public.admin_invites for delete to authenticated using (public.is_admin());

-- Called after sign-in: a confirmed email with a live invite becomes an admin.
create or replace function public.claim_admin_invite()
returns boolean language plpgsql security definer set search_path = public
as $$
declare v_email text; v_confirmed timestamptz;
begin
  if auth.uid() is null then return false; end if;
  if exists (select 1 from admins where user_id = auth.uid()) then return true; end if;
  select lower(email), email_confirmed_at into v_email, v_confirmed from auth.users where id = auth.uid();
  if v_email is null or v_confirmed is null then return false; end if;
  if not exists (select 1 from admin_invites where email = v_email and accepted_at is null and expires_at > now()) then return false; end if;
  insert into admins (user_id, role, email) values (auth.uid(), 'admin', v_email);
  update admin_invites set accepted_at = now() where email = v_email;
  return true;
end $$;
revoke all on function public.claim_admin_invite() from public;
grant execute on function public.claim_admin_invite() to authenticated;

-- 3. Invite links: each invite carries a one-time secret (only its fingerprint is stored).
alter table public.admin_invites add column if not exists token_hash text;

-- The invite page looks up which email a link belongs to. Unknown, used, or expired links get nothing.
create or replace function public.invite_email(t text)
returns text language sql stable security definer set search_path = public, extensions
as $$
  select email from admin_invites
   where token_hash = encode(extensions.digest(t, 'sha256'), 'hex')
     and accepted_at is null and expires_at > now()
$$;
revoke all on function public.invite_email(text) from public;
grant execute on function public.invite_email(text) to anon, authenticated;

-- 4. Sign-up guard: an account can only be created with a live invite link for that exact email.
--    Turn it on in Authentication > Hooks > "Before User Created" > Postgres > public.hook_before_user_created.
create or replace function public.hook_before_user_created(event jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_email text := lower(coalesce(event->'user'->>'email', ''));
  v_token text := coalesce(event->'user'->'user_metadata'->>'invite', event->'user'->'raw_user_meta_data'->>'invite', '');
begin
  if v_token <> '' and exists (
       select 1 from admin_invites
        where email = v_email and accepted_at is null and expires_at > now()
          and token_hash = encode(extensions.digest(v_token, 'sha256'), 'hex')) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'Sign-up is by invitation only.'));
end $$;
revoke all on function public.hook_before_user_created(jsonb) from public, anon, authenticated;
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
grant usage on schema public to supabase_auth_admin;

-- ===== One-time setup, run these lines separately after the above =====
-- 1. Create your admin login: Authentication > Users > Add user (email + strong password, auto-confirm).
-- 2. Make it an admin (replace the email):
--    insert into public.admins (user_id) select id from auth.users where email = 'you@example.com';
-- 3. Add the guest code attendees will use (replace the code and label):
--    insert into public.access_codes (code_hash, label)
--    values (encode(extensions.digest('YOUR-GUEST-CODE', 'sha256'), 'hex'), 'Meeting guests');
-- To turn a guest code off later:
--    update public.access_codes set active = false where label = 'Meeting guests';
-- Emails: the test taker can leave an address for a receipt; each result and badge is emailed once.
alter table public.results add column if not exists email text check (email is null or (char_length(email) <= 120 and position('@' in email) > 1));
alter table public.results add column if not exists emailed_at timestamptz;
alter table public.badges  add column if not exists emailed_at timestamptz;

-- The email function reads and marks badges and results, and looks up who issued a badge.
-- Automatic API grants are off in this project, so the server role needs these explicitly.
grant select, update on public.badges to service_role;
grant select, update on public.results to service_role;
grant select on public.admins to service_role;

-- Admins can delete badges permanently (RLS already limits this to admins).
grant delete on public.badges to authenticated;

-- Demo shortcut: any 6-digit PIN ending in 9 opens the portal (see DEMO_ANY_9 in assets/app.js).
-- Results from those visits are submitted with this shared demo code.
insert into public.access_codes (code_hash, label)
values (encode(extensions.digest('demo-any-pin-ending-9', 'sha256'), 'hex'), 'Demo: any PIN ending in 9')
on conflict (code_hash) do update set active = true, expires_at = null;

-- After the demo, switch it off:
-- update public.access_codes set active = false where label = 'Demo: any PIN ending in 9';
