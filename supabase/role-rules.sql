-- Only staff can INSERT records (admin cannot add trucks)
drop policy if exists "records insert" on public.records;
create policy "records insert" on public.records for insert to authenticated
  with check (public.my_role() = 'staff');

-- Lookups created from the record form: staff only inserts
do $$ declare t text; begin
  foreach t in array array['materials','destinations','customers'] loop
    execute format('drop policy if exists "%s insert" on public.%I', t, t);
    execute format('create policy "%s insert" on public.%I for insert to authenticated with check (public.my_role() = ''staff'')', t, t);
  end loop; end $$;

-- Deleting a user must not be blocked by records/logs they created
alter table public.records drop constraint if exists records_recorded_by_fkey;
alter table public.records add constraint records_recorded_by_fkey
  foreign key (recorded_by) references auth.users(id) on delete set null;
alter table public.activity_logs drop constraint if exists activity_logs_user_id_fkey;
alter table public.activity_logs add constraint activity_logs_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete set null;
