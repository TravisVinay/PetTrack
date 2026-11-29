-- Live sync for medications: giving a dose (or undoing it), and adding,
-- editing or stopping a medication, is broadcast on the household's private
-- channel 'household:<id>', the same way as care logs (see
-- 20261123000000_household_realtime.sql for the channel and its policy).

create trigger medications_broadcast
  after insert or update or delete on public.medications
  for each row execute function private.broadcast_household_change();

create trigger medication_doses_broadcast
  after insert or update or delete on public.medication_doses
  for each row execute function private.broadcast_household_change();
