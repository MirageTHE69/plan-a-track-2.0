-- Two small additions, both optional columns, so nothing existing changes:
-- 1. Swaminarayan food on each event: the share of the guests (in %) served Swaminarayan food (no onion, no garlic),
--    typed while making the client's menu and shown on the documents and in the kitchen.
-- 2. A photo for each cutlery and crockery item (storage path in the account's media), shown as a thumbnail in
--    Cutlery, on challans and beside cutlery lines in a booking.
-- Run after 0029. Safe to run again.

alter table public.event_functions add column if not exists swaminarayan_pct numeric(5, 2);
do $$ begin
  alter table public.event_functions add constraint event_functions_swaminarayan_pct_range check (swaminarayan_pct is null or (swaminarayan_pct >= 0 and swaminarayan_pct <= 100));
exception when duplicate_object then null; end $$;

alter table public.assets add column if not exists photo_path text;
