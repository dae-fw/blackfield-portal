-- Demo shortcut: any 6-digit PIN ending in 9 opens the portal (see DEMO_ANY_9 in assets/app.js).
-- Results from those visits are submitted with this shared demo code.
insert into public.access_codes (code_hash, label)
values (encode(extensions.digest('demo-any-pin-ending-9', 'sha256'), 'hex'), 'Demo: any PIN ending in 9')
on conflict (code_hash) do update set active = true, expires_at = null;

-- After the demo, switch it off:
-- update public.access_codes set active = false where label = 'Demo: any PIN ending in 9';
