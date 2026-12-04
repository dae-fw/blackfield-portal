-- Run once in Supabase SQL Editor (2026-12-04): department column + PIN attempt limit.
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
