-- The most recent log of each type for each pet, e.g. "last bath" for the Today view.
-- security_invoker makes the view obey the caller's row-level security on care_logs,
-- so members only ever see their own household's rows.

create view public.last_care_logs
with (security_invoker = true)
as
select distinct on (pet_id, type)
  pet_id,
  household_id,
  type,
  logged_at,
  logged_by
from public.care_logs
order by pet_id, type, logged_at desc;

revoke all on public.last_care_logs from anon, authenticated;
grant select on public.last_care_logs to authenticated;
