-- Live sync for vet appointments: adding, editing or deleting one is
-- broadcast on the household's private channel 'household:<id>', like care
-- logs and medications (see 20261123000000_household_realtime.sql).

create trigger appointments_broadcast
  after insert or update or delete on public.appointments
  for each row execute function private.broadcast_household_change();
