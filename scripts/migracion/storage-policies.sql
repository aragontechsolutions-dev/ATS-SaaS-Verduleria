-- Bucket "landing" y sus políticas (docs/IMAGENES.md). Las políticas de Storage no
-- viajan en el volcado de la base: se recrean en el proyecto nuevo. Idempotente.
insert into storage.buckets (id, name, public)
values ('landing', 'landing', true)
on conflict (id) do update set public = true;

drop policy if exists "landing lectura publica" on storage.objects;
drop policy if exists "landing insert auth" on storage.objects;
drop policy if exists "landing update auth" on storage.objects;
drop policy if exists "landing delete auth" on storage.objects;

create policy "landing lectura publica" on storage.objects
  for select using ( bucket_id = 'landing' );
create policy "landing insert auth" on storage.objects
  for insert to authenticated with check ( bucket_id = 'landing' );
create policy "landing update auth" on storage.objects
  for update to authenticated using ( bucket_id = 'landing' );
create policy "landing delete auth" on storage.objects
  for delete to authenticated using ( bucket_id = 'landing' );
