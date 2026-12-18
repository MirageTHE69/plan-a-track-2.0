-- Cutlery rule "for every N guests": an item such as a chamchi stand is needed once per slab of guests
-- (1 for up to 150 guests, 2 for 151 to 300, ...). The rule keeps the quantity per slab in rule_value
-- and the slab size in the new rule_guests column; the other rules ignore it.
-- Run after 0032. Safe to run again.

alter table public.assets add column if not exists rule_guests integer;

do $$
declare c record;
begin
  for c in
    select con.conname from pg_constraint con
    where con.conrelid = 'public.assets'::regclass and con.contype = 'c' and pg_get_constraintdef(con.oid) ilike '%rule_basis%'
  loop
    execute format('alter table public.assets drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.assets add constraint assets_rule_basis_check
  check (rule_basis in ('per_guest', 'per_guests', 'per_dish', 'per_function', 'manual'));

do $$ begin
  alter table public.assets add constraint assets_rule_guests_positive check (rule_guests is null or rule_guests > 0);
exception when duplicate_object then null; end $$;
