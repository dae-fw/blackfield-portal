-- Run once in Supabase SQL Editor (2026-12-05): admin roles and admin invites. Safe to run again.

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
