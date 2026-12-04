-- The email function reads and marks badges and results, and looks up who issued a badge.
-- Automatic API grants are off in this project, so the server role needs these explicitly.
grant select, update on public.badges to service_role;
grant select, update on public.results to service_role;
grant select on public.admins to service_role;
