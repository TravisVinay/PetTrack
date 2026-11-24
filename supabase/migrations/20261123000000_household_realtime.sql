-- Live sync: every change to a household's care logs is broadcast on a private
-- Realtime channel named 'household:<household id>'. Only members of that
-- household may listen (policy on realtime.messages below).
--
-- Broadcast from a trigger rather than "postgres_changes" because the latter
-- cannot filter DELETE events by household, so an Undo on one phone would not
-- reach the others. Later tables (medications, appointments) can reuse
-- private.broadcast_household_change with the same channel.

create function private.broadcast_household_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  hid uuid := coalesce(new.household_id, old.household_id);
begin
  perform realtime.broadcast_changes(
    'household:' || hid::text,  -- topic
    tg_table_name,              -- event, e.g. 'care_logs'
    tg_op,                      -- INSERT / UPDATE / DELETE
    tg_table_name,
    tg_table_schema,
    new,
    old
  );
  return null;
end;
$$;

revoke execute on function private.broadcast_household_change() from public;

create trigger care_logs_broadcast
  after insert or update or delete on public.care_logs
  for each row execute function private.broadcast_household_change();

-- Members can receive broadcasts on their own household's channel, and nothing
-- else. The CASE makes sure the uuid cast only runs on a well-formed topic.
create policy "members can receive their household's changes"
on realtime.messages
for select
to authenticated
using (
  realtime.messages.extension = 'broadcast'
  and case
    when (select realtime.topic()) ~ '^household:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then private.is_household_member(substring((select realtime.topic()) from 11)::uuid)
    else false
  end
);
