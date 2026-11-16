-- Per-pet care routine.
--   pets.feedings    the pet's daily feeding checklist, e.g. {Breakfast,Dinner,"Has kibble"}.
--                    Each item is checked off once a day. Empty = a plain "Fed" button.
--   pets.quick_logs  which of the other one-tap buttons this pet shows.
--   care_logs.label  which checklist item a 'fed' log ticked off, e.g. 'Breakfast'.

alter table public.pets
  add column feedings text[] not null default '{}'
    check (cardinality(feedings) <= 8),
  add column quick_logs text[] not null default '{walked,bath,groomed}'
    check (quick_logs <@ array['walked', 'bath', 'groomed']);

alter table public.care_logs
  add column label text check (char_length(label) <= 40);

-- Existing pets: cats don't get Walked or Groomed buttons by default.
update public.pets set quick_logs = '{bath}' where species = 'cat';

-- pets has column-level update permissions, so the new columns need their own grant.
grant update (feedings, quick_logs) on public.pets to authenticated;
