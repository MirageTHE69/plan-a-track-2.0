-- The order dishes print in on the menu PDFs (menu card, quotation, letterhead menu, small quotation):
-- 1. Each category keeps the order of its dishes (ids, first to last); dishes not in the list follow A to Z.
--    Kept per category, so a dish shown in several categories can sit at a different place in each.
-- 2. Each event can use one of the caterer's named menu orders ("Gala dinner: Soup, Live counter, Sweets ...").
--    The named orders themselves live in tenants.doc_settings (menuOrders), like the letterhead designs.
--    Empty means: the food type's order, else the default order, else A to Z.
-- Run after 0031. Safe to run again.

alter table public.menu_categories add column if not exists dish_order jsonb;
alter table public.event_functions add column if not exists menu_order_id text;
