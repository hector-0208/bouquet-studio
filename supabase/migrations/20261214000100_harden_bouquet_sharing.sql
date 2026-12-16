
begin;

revoke select on public.bouquets from public, anon;

create or replace function public.get_bouquet(p_id text)
returns table (id text, state jsonb, photo_url text, created_at timestamptz)
language sql stable security definer
set search_path = ''
as $$
  select b.id, b.state, b.photo_url, b.created_at
  from public.bouquets as b
  where p_id ~ '^[A-Za-z0-9_-]{6,24}$' and b.id = p_id
  limit 1
$$;

revoke all on function public.get_bouquet(text) from public;
grant execute on function public.get_bouquet(text) to anon;

-- Existing rows remain readable. The constraints apply to all new writes.
alter table public.bouquets
  add constraint bouquets_state_bytes check (pg_column_size(state) <= 16384) not valid,
  add constraint bouquets_photo_location check (
    photo_url is null or photo_url ~ '^https://spatqceluwuksxmurvns[.]supabase[.]co/storage/v1/object/public/bouquet-photos/[A-Za-z0-9_-]{6,32}[.](jpg|jpeg|png|webp)$'
  ) not valid,
  add constraint bouquets_new_id_length check (id ~ '^[A-Za-z0-9_-]{16}$') not valid;

-- A restrictive policy overrides permissive listing policies for anon only.
-- Public downloads use the public bucket endpoint and bypass object SELECT.
create policy bouquet_photos_no_anon_listing on storage.objects
as restrictive for select to anon
using (bucket_id <> 'bouquet-photos');

create policy bouquet_photos_anon_key_format on storage.objects
as restrictive for insert to anon
with check (bucket_id <> 'bouquet-photos' or name ~ '^[A-Za-z0-9_-]{16}[.](jpg|png|webp)$');

update storage.buckets
set file_size_limit = least(coalesce(file_size_limit, 1572864), 1572864),
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'bouquet-photos';

create index if not exists bouquets_created_at_idx on public.bouquets (created_at);

create or replace function public.limit_bouquet_insert()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(195931, 1);
  new.created_at := pg_catalog.clock_timestamp();
  if (select count(*) from public.bouquets) >= 2500 then
    raise exception 'Bouquet storage is full' using errcode = 'P0001';
  end if;
  if (select count(*) from public.bouquets where created_at > new.created_at - interval '1 hour') >= 30 then
    raise exception 'Bouquet hourly limit reached' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.limit_bouquet_insert() from public;
create trigger bouquets_limit_insert
before insert on public.bouquets
for each row execute function public.limit_bouquet_insert();

commit;
