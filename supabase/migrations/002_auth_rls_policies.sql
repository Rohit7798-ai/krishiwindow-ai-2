-- Farmer-scoped RLS policies for authenticated Supabase users

drop policy if exists "farms_select_own" on public.farms;
create policy "farms_select_own" on public.farms
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "farms_insert_own" on public.farms;
create policy "farms_insert_own" on public.farms
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "farms_update_own" on public.farms;
create policy "farms_update_own" on public.farms
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "farms_delete_own" on public.farms;
create policy "farms_delete_own" on public.farms
  for delete to authenticated
  using (auth.uid() = user_id);

drop policy if exists "diary_select_own" on public.farm_diary_logs;
create policy "diary_select_own" on public.farm_diary_logs
  for select to authenticated
  using (
    exists (
      select 1 from public.farms f
      where f.id = farm_diary_logs.farm_id and f.user_id = auth.uid()
    )
  );

drop policy if exists "diary_insert_own" on public.farm_diary_logs;
create policy "diary_insert_own" on public.farm_diary_logs
  for insert to authenticated
  with check (
    exists (
      select 1 from public.farms f
      where f.id = farm_diary_logs.farm_id and f.user_id = auth.uid()
    )
  );

drop policy if exists "diary_update_own" on public.farm_diary_logs;
create policy "diary_update_own" on public.farm_diary_logs
  for update to authenticated
  using (
    exists (
      select 1 from public.farms f
      where f.id = farm_diary_logs.farm_id and f.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.farms f
      where f.id = farm_diary_logs.farm_id and f.user_id = auth.uid()
    )
  );

drop policy if exists "diary_delete_own" on public.farm_diary_logs;
create policy "diary_delete_own" on public.farm_diary_logs
  for delete to authenticated
  using (
    exists (
      select 1 from public.farms f
      where f.id = farm_diary_logs.farm_id and f.user_id = auth.uid()
    )
  );

drop policy if exists "mandi_history_public_read" on public.mandi_history;
create policy "mandi_history_public_read" on public.mandi_history
  for select to anon, authenticated
  using (true);

drop policy if exists "schemes_public_read" on public.schemes;
create policy "schemes_public_read" on public.schemes
  for select to anon, authenticated
  using (true);
