begin;

alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('buyer', 'producer', 'merchant', 'seller'));

create or replace function public.handle_new_agroconecta_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_role text := new.raw_user_meta_data ->> 'role';
begin
  if selected_role is null or selected_role not in ('buyer', 'producer', 'merchant', 'seller') then
    raise exception 'Unsupported AgroConecta role';
  end if;

  insert into public.profiles (id, full_name, phone, role, organization_name)
  values (
    new.id,
    coalesce(nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'full_name'), ''), 'Usuario'),
    nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'phone'), ''),
    selected_role,
    nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'organization_name'), '')
  );
  return new;
end;
$$;

revoke all on function public.handle_new_agroconecta_user() from public, anon, authenticated;

drop policy if exists "listings_insert_own" on public.listings;
create policy "listings_insert_own" on public.listings for insert to authenticated
with check (
  seller_id = (select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('producer', 'merchant', 'seller')
  )
);

drop policy if exists "listings_update_own" on public.listings;
create policy "listings_update_own" on public.listings for update to authenticated
using (
  seller_id = (select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('producer', 'merchant', 'seller')
  )
)
with check (
  seller_id = (select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('producer', 'merchant', 'seller')
  )
);

drop policy if exists "listings_delete_own" on public.listings;
create policy "listings_delete_own" on public.listings for delete to authenticated
using (
  seller_id = (select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('producer', 'merchant', 'seller')
  )
);

drop policy if exists "listing_photos_owner" on public.listing_photos;
create policy "listing_photos_owner" on public.listing_photos for all to authenticated
using (
  exists (
    select 1
    from public.listings l
    join public.profiles p on p.id = l.seller_id
    where l.id = listing_photos.listing_id
      and l.seller_id = (select auth.uid())
      and p.role in ('producer', 'merchant', 'seller')
  )
)
with check (
  exists (
    select 1
    from public.listings l
    join public.profiles p on p.id = l.seller_id
    where l.id = listing_photos.listing_id
      and l.seller_id = (select auth.uid())
      and p.role in ('producer', 'merchant', 'seller')
  )
);

drop policy if exists "listing_images_owner_write" on storage.objects;
create policy "listing_images_owner_write"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'listing-images'
  and (select auth.uid())::text = (storage.foldername(name))[1]
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('producer', 'merchant', 'seller')
  )
);

drop policy if exists "listing_images_owner_update" on storage.objects;
create policy "listing_images_owner_update"
on storage.objects for update
to authenticated
using (
  bucket_id = 'listing-images'
  and owner_id = (select auth.uid())::text
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('producer', 'merchant', 'seller')
  )
)
with check (
  bucket_id = 'listing-images'
  and (select auth.uid())::text = (storage.foldername(name))[1]
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('producer', 'merchant', 'seller')
  )
);

drop policy if exists "listing_images_owner_delete" on storage.objects;
create policy "listing_images_owner_delete"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'listing-images'
  and owner_id = (select auth.uid())::text
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('producer', 'merchant', 'seller')
  )
);

commit;
