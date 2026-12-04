-- Admins can delete badges permanently (RLS already limits this to admins).
grant delete on public.badges to authenticated;
