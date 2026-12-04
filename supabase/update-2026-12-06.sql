-- Emails: the test taker can leave an address for a receipt; each result and badge is emailed once.
alter table public.results add column if not exists email text check (email is null or (char_length(email) <= 120 and position('@' in email) > 1));
alter table public.results add column if not exists emailed_at timestamptz;
alter table public.badges  add column if not exists emailed_at timestamptz;
