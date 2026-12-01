create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  phone text,
  role text not null check (role in ('buyer', 'producer', 'merchant', 'seller')),
  organization_name text,
  location text,
  description text,
  avatar_url text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists location text;
alter table public.profiles add column if not exists description text;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists is_admin boolean not null default false;

alter table public.profiles enable row level security;

revoke all on table public.profiles from public, anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (full_name, phone, organization_name, location, description, avatar_url) on table public.profiles to authenticated;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
on public.profiles for select
to authenticated
using ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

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

drop trigger if exists on_auth_user_created_agroconecta on auth.users;
create trigger on_auth_user_created_agroconecta
after insert on auth.users
for each row execute function public.handle_new_agroconecta_user();

create table if not exists public.categories (
  id text primary key,
  name text not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.subcategories (
  id text primary key,
  category_id text not null references public.categories(id) on delete cascade,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.reference_products (
  id uuid primary key default gen_random_uuid(),
  subcategory_id text not null references public.subcategories(id) on delete restrict,
  name text not null,
  variety text,
  suggested_unit text,
  description text,
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  reference_product_id uuid references public.reference_products(id) on delete set null,
  title text not null constraint listings_title_length_check check (length(btrim(title)) between 3 and 120),
  description text constraint listings_description_length_check check (description is null or length(description) <= 2000),
  category_id text references public.categories(id) on delete set null,
  subcategory_id text references public.subcategories(id) on delete set null,
  variety text,
  price numeric(12,2) constraint listings_price_nonnegative_check check (price is null or price >= 0),
  unit text,
  quantity numeric(12,2) constraint listings_quantity_nonnegative_check check (quantity is null or quantity >= 0),
  location text not null constraint listings_location_length_check check (length(btrim(location)) between 2 and 160),
  availability text not null default 'Disponible' check (availability in ('Disponible','Temporada','Por pedido','Agotado')),
  delivery_modes text[] not null default '{}',
  contact_allowed boolean not null default true,
  status text not null default 'active' check (status in ('active','inactive','blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.listing_photos (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  image_url text not null,
  storage_path text,
  sort_order integer not null default 0 constraint listing_photos_sort_order_check check (sort_order >= 0),
  created_at timestamptz not null default now()
);

alter table public.listing_photos add column if not exists storage_path text;

create table if not exists public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  seller_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid references public.listings(id) on delete set null,
  constraint conversations_distinct_participants_check check (buyer_id <> seller_id),
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null constraint messages_body_length_check check (length(btrim(body)) between 1 and 2000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid references public.listings(id) on delete cascade,
  reason text not null constraint reports_reason_length_check check (length(btrim(reason)) between 1 and 120),
  details text constraint reports_details_length_check check (details is null or length(details) <= 1000),
  status text not null default 'open' check (status in ('open','reviewing','resolved')),
  created_at timestamptz not null default now()
);

revoke all on table public.categories, public.subcategories, public.reference_products,
  public.listings, public.listing_photos, public.favorites, public.conversations,
  public.messages, public.notifications, public.reports
  from public, anon, authenticated;

grant select on table public.categories to anon, authenticated;
grant select on table public.subcategories to anon, authenticated;
grant select on table public.reference_products to anon, authenticated;
grant select on table public.listings to anon, authenticated;
grant insert, update, delete on table public.listings to authenticated;
grant select on table public.listing_photos to anon, authenticated;
grant insert, delete on table public.listing_photos to authenticated;
grant select, insert, update, delete on table public.favorites to authenticated;
grant select, insert on table public.conversations to authenticated;
grant select, insert on table public.messages to authenticated;
grant select on table public.notifications to authenticated;
grant update (read_at) on table public.notifications to authenticated;
grant select, insert, update on table public.reports to authenticated;

create index if not exists listings_status_category_idx on public.listings(status, category_id);
create index if not exists listings_location_idx on public.listings(location);
create index if not exists listings_seller_idx on public.listings(seller_id);
create index if not exists listing_photos_listing_order_idx on public.listing_photos(listing_id, sort_order);
create index if not exists messages_conversation_idx on public.messages(conversation_id, created_at);
create index if not exists notifications_user_idx on public.notifications(user_id, read_at);

alter table public.categories enable row level security;
alter table public.subcategories enable row level security;
alter table public.reference_products enable row level security;
alter table public.listings enable row level security;
alter table public.listing_photos enable row level security;
alter table public.favorites enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.reports enable row level security;

drop policy if exists "catalog_read" on public.categories;
create policy "catalog_read" on public.categories for select using (is_active);
drop policy if exists "subcategories_read" on public.subcategories;
create policy "subcategories_read" on public.subcategories for select using (is_active);
drop policy if exists "reference_products_read" on public.reference_products;
create policy "reference_products_read" on public.reference_products for select using (is_active);

drop policy if exists "active_listings_read" on public.listings;
create policy "active_listings_read" on public.listings for select using (status = 'active' or seller_id = (select auth.uid()));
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

drop policy if exists "listing_photos_read" on public.listing_photos;
create policy "listing_photos_read" on public.listing_photos for select using (exists (select 1 from public.listings l where l.id = listing_id and (l.status = 'active' or l.seller_id = (select auth.uid()))));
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

drop policy if exists "favorites_own" on public.favorites;
create policy "favorites_own" on public.favorites for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "conversations_participants" on public.conversations;
drop policy if exists "conversations_participants_read" on public.conversations;
create policy "conversations_participants_read"
on public.conversations for select to authenticated
using (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()));
drop policy if exists "conversations_buyer_create" on public.conversations;
create policy "conversations_buyer_create"
on public.conversations for insert to authenticated
with check (
  buyer_id = (select auth.uid())
  and seller_id <> (select auth.uid())
  and listing_id is not null
  and exists (
    select 1 from public.listings l
    where l.id = conversations.listing_id
      and l.seller_id = conversations.seller_id
      and l.status = 'active'
  )
);
drop policy if exists "messages_participants" on public.messages;
drop policy if exists "messages_participants_read" on public.messages;
create policy "messages_participants_read"
on public.messages for select to authenticated
using (
  exists (
    select 1 from public.conversations c
    where c.id = conversation_id
      and (c.buyer_id = (select auth.uid()) or c.seller_id = (select auth.uid()))
  )
);
drop policy if exists "messages_sender_insert" on public.messages;
create policy "messages_sender_insert"
on public.messages for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_id
      and (c.buyer_id = (select auth.uid()) or c.seller_id = (select auth.uid()))
  )
);

create or replace function public.notify_agroconecta_message_recipient()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recipient_id uuid;
begin
  select case
    when new.sender_id = c.buyer_id then c.seller_id
    else c.buyer_id
  end
  into recipient_id
  from public.conversations c
  where c.id = new.conversation_id;

  if recipient_id is not null and recipient_id <> new.sender_id then
    insert into public.notifications (user_id, type, title, body, link)
    values (
      recipient_id,
      'new_message',
      'Nuevo mensaje',
      pg_catalog.left(new.body, 180),
      '/frontend/pages/mensajes.html?conversation=' || new.conversation_id::text
    );
  end if;

  return new;
end;
$$;

revoke all on function public.notify_agroconecta_message_recipient() from public, anon, authenticated;
drop trigger if exists messages_notify_recipient on public.messages;
create trigger messages_notify_recipient
after insert on public.messages
for each row execute function public.notify_agroconecta_message_recipient();

drop policy if exists "notifications_own" on public.notifications;
create policy "notifications_own" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own" on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "reports_insert_own" on public.reports;
create policy "reports_insert_own" on public.reports for insert to authenticated with check (reporter_id = (select auth.uid()));
drop policy if exists "reports_read_own" on public.reports;
create policy "reports_read_own" on public.reports for select to authenticated using (reporter_id = (select auth.uid()));

create or replace function public.notify_agroconecta_admins_on_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, type, title, body, link)
  select p.id, 'new_report', 'Nuevo reporte', pg_catalog.left(new.reason, 180), '/frontend/pages/admin.html'
  from public.profiles p
  where p.is_admin;
  return new;
end;
$$;

revoke all on function public.notify_agroconecta_admins_on_report() from public, anon, authenticated;
drop trigger if exists reports_notify_admins on public.reports;
create trigger reports_notify_admins
after insert on public.reports
for each row execute function public.notify_agroconecta_admins_on_report();

insert into public.categories (id, name, description) values
('frutas','Frutas','Frutas frescas de clima tropical, frío y cítricos'),
('verduras','Verduras y hortalizas','Hortalizas de fruto, hojas, bulbos y aliños'),
('tuberculos','Tubérculos y raíces','Tubérculos y raíces frescas'),
('leguminosas','Leguminosas','Fríjoles, habas, arvejas, lentejas y garbanzos'),
('granos','Cereales y granos','Granos secos, cereales y semillas agrícolas'),
('hierbas','Hierbas aromáticas','Hierbas frescas y aromáticas')
on conflict (id) do update set name = excluded.name, description = excluded.description;

insert into public.subcategories (id, category_id, name) values
('frutas-tropicales','frutas','Tropicales'),
('frutas-frio','frutas','Clima frío'),
('frutas-citricos','frutas','Cítricos'),
('frutas-exoticas','frutas','Exóticas'),
('verduras-fruto','verduras','Hortalizas de fruto'),
('verduras-hojas','verduras','Hortalizas de hojas'),
('verduras-bulbos','verduras','Bulbos y aliños'),
('verduras-raices','verduras','Raíces y vegetales'),
('tuberculos-papa','tuberculos','Papa'),
('tuberculos-frescos','tuberculos','Raíces frescas'),
('tuberculos-tropicales','tuberculos','Tubérculos tropicales'),
('leguminosas-frijoles','leguminosas','Fríjoles'),
('leguminosas-habas','leguminosas','Habas y arvejas'),
('leguminosas-lentejas','leguminosas','Lentejas'),
('leguminosas-otros','leguminosas','Otros legumbres'),
('granos-maiz','granos','Maíz'),
('granos-arroz','granos','Arroz'),
('granos-cereales','granos','Cereales'),
('granos-semillas','granos','Semillas'),
('hierbas-frescas','hierbas','Hierbas frescas'),
('hierbas-condimentos','hierbas','Condimentos'),
('hierbas-infusiones','hierbas','Infusiones')
on conflict (id) do update set category_id = excluded.category_id, name = excluded.name;

create or replace view public.public_profiles as
select id, full_name, role, organization_name, location, description, avatar_url, created_at
from public.profiles;

revoke all on public.public_profiles from public, anon, authenticated;
grant select on public.public_profiles to anon, authenticated;

create or replace function public.is_agroconecta_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.is_admin from public.profiles p where p.id = (select auth.uid())),
    false
  );
$$;

revoke all on function public.is_agroconecta_admin() from public, anon, authenticated;
grant execute on function public.is_agroconecta_admin() to authenticated;

drop policy if exists "admin_profiles_manage" on public.profiles;
create policy "admin_profiles_manage"
on public.profiles for update
to authenticated
using (public.is_agroconecta_admin())
with check (public.is_agroconecta_admin());

drop policy if exists "admin_listings_manage" on public.listings;
create policy "admin_listings_manage"
on public.listings for all
to authenticated
using (public.is_agroconecta_admin())
with check (public.is_agroconecta_admin());

drop policy if exists "admin_reports_manage" on public.reports;
create policy "admin_reports_manage"
on public.reports for all
to authenticated
using (public.is_agroconecta_admin())
with check (public.is_agroconecta_admin());

drop policy if exists "admin_catalog_manage" on public.categories;
create policy "admin_catalog_manage"
on public.categories for all
to authenticated
using (public.is_agroconecta_admin())
with check (public.is_agroconecta_admin());

drop policy if exists "admin_subcategories_manage" on public.subcategories;
create policy "admin_subcategories_manage"
on public.subcategories for all
to authenticated
using (public.is_agroconecta_admin())
with check (public.is_agroconecta_admin());

drop policy if exists "admin_reference_manage" on public.reference_products;
create policy "admin_reference_manage"
on public.reference_products for all
to authenticated
using (public.is_agroconecta_admin())
with check (public.is_agroconecta_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('listing-images', 'listing-images', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('profile-avatars', 'profile-avatars', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "listing_images_public_read" on storage.objects;
create policy "listing_images_public_read"
on storage.objects for select
using (bucket_id = 'listing-images');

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

drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read"
on storage.objects for select
using (bucket_id = 'profile-avatars');

drop policy if exists "avatars_owner_write" on storage.objects;
create policy "avatars_owner_write"
on storage.objects for all
to authenticated
using (
  bucket_id = 'profile-avatars'
  and (select auth.uid())::text = (storage.foldername(name))[1]
)
with check (
  bucket_id = 'profile-avatars'
  and (select auth.uid())::text = (storage.foldername(name))[1]
);

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null constraint contact_messages_name_length_check check (length(btrim(name)) between 3 and 120),
  email text not null constraint contact_messages_email_length_check check (length(btrim(email)) between 5 and 254),
  topic text not null constraint contact_messages_topic_length_check check (length(btrim(topic)) between 1 and 80),
  message text not null constraint contact_messages_message_length_check check (length(btrim(message)) between 10 and 2000),
  status text not null default 'open' check (status in ('open','reviewing','resolved')),
  created_at timestamptz not null default now()
);

alter table public.contact_messages enable row level security;

revoke all on table public.contact_messages from public, anon, authenticated;
grant insert on table public.contact_messages to anon, authenticated;
grant select, update on table public.contact_messages to authenticated;

drop policy if exists "contact_insert_public" on public.contact_messages;
create policy "contact_insert_public"
on public.contact_messages for insert
to anon, authenticated
with check (length(trim(name)) >= 3 and length(trim(email)) >= 5 and length(trim(message)) >= 10);

drop policy if exists "contact_admin_manage" on public.contact_messages;
create policy "contact_admin_manage"
on public.contact_messages for all
to authenticated
using (public.is_agroconecta_admin())
with check (public.is_agroconecta_admin());

create or replace function public.notify_agroconecta_admins_on_contact()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, type, title, body, link)
  select p.id, 'contact_message', 'Nuevo mensaje de contacto', pg_catalog.left(new.topic || ': ' || new.message, 180), '/frontend/pages/admin.html'
  from public.profiles p
  where p.is_admin;
  return new;
end;
$$;

revoke all on function public.notify_agroconecta_admins_on_contact() from public, anon, authenticated;
drop trigger if exists contact_messages_notify_admins on public.contact_messages;
create trigger contact_messages_notify_admins
after insert on public.contact_messages
for each row execute function public.notify_agroconecta_admins_on_contact();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists listings_set_updated_at on public.listings;
create trigger listings_set_updated_at
before update on public.listings
for each row execute function public.set_updated_at();

drop policy if exists "admin_profiles_select" on public.profiles;
create policy "admin_profiles_select"
on public.profiles for select
to authenticated
using (public.is_agroconecta_admin());

create unique index if not exists conversations_unique_listing
on public.conversations (buyer_id, seller_id, listing_id)
where listing_id is not null;

create table if not exists public.carts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  status text not null default 'active' check (status in ('active','converted','abandoned')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cart_items (
  cart_id uuid not null references public.carts(user_id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  quantity numeric(12,2) not null check (quantity > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (cart_id, listing_id)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.profiles(id) on delete restrict,
  seller_id uuid not null references public.profiles(id) on delete restrict,
  status text not null default 'pending' check (status in ('pending','confirmed','preparing','in_transit','delivered','cancelled')),
  subtotal numeric(12,2) not null default 0 check (subtotal >= 0),
  delivery_address text not null check (length(btrim(delivery_address)) between 2 and 160),
  observations text check (observations is null or length(observations) <= 1000),
  payment_method text not null check (payment_method in ('cash','bank_transfer','cod')),
  payment_status text not null default 'pending' check (payment_status in ('pending','confirmed','rejected','refunded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  order_id uuid not null references public.orders(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete restrict,
  quantity numeric(12,2) not null check (quantity > 0),
  unit text not null,
  unit_price numeric(12,2) not null check (unit_price >= 0),
  subtotal numeric(12,2) not null check (subtotal >= 0),
  created_at timestamptz not null default now(),
  primary key (order_id, listing_id)
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  method text not null check (method in ('cash','bank_transfer','cod')),
  amount numeric(12,2) not null check (amount >= 0),
  status text not null default 'pending' check (status in ('pending','confirmed','rejected','refunded')),
  provider_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists cart_items_listing_idx on public.cart_items(listing_id);
create index if not exists orders_buyer_created_idx on public.orders(buyer_id, created_at desc);
create index if not exists orders_seller_created_idx on public.orders(seller_id, created_at desc);
create index if not exists order_items_listing_idx on public.order_items(listing_id);
create index if not exists payments_status_idx on public.payments(status);

alter table public.carts enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;

revoke all on table public.carts, public.cart_items, public.orders, public.order_items, public.payments
  from public, anon, authenticated;
grant select, insert, update, delete on table public.carts to authenticated;
grant select, insert, update, delete on table public.cart_items to authenticated;
grant select, insert on table public.orders to authenticated;
grant update(status) on table public.orders to authenticated;
grant select on table public.order_items to authenticated;
grant insert on table public.order_items to authenticated;
grant select on table public.payments to authenticated;
grant update(status, provider_reference) on table public.payments to authenticated;

drop policy if exists "carts_own" on public.carts;
create policy "carts_own" on public.carts for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "cart_items_own" on public.cart_items;
create policy "cart_items_own" on public.cart_items for all to authenticated
using (exists (select 1 from public.carts c where c.user_id = (select auth.uid()) and c.user_id = cart_items.cart_id))
with check (exists (select 1 from public.carts c where c.user_id = (select auth.uid()) and c.user_id = cart_items.cart_id));

drop policy if exists "orders_participants_read" on public.orders;
create policy "orders_participants_read" on public.orders for select to authenticated
using (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()) or public.is_agroconecta_admin());

drop policy if exists "orders_buyer_create" on public.orders;
create policy "orders_buyer_create" on public.orders for insert to authenticated
with check (buyer_id = (select auth.uid()));

drop policy if exists "orders_seller_update" on public.orders;
create policy "orders_seller_update" on public.orders for update to authenticated
using (seller_id = (select auth.uid()) or public.is_agroconecta_admin())
with check (seller_id = (select auth.uid()) or public.is_agroconecta_admin());

drop policy if exists "order_items_participants_read" on public.order_items;
create policy "order_items_participants_read" on public.order_items for select to authenticated
using (exists (
  select 1 from public.orders o
  where o.id = order_items.order_id
    and (o.buyer_id = (select auth.uid()) or o.seller_id = (select auth.uid()) or public.is_agroconecta_admin())
));

drop policy if exists "payments_participants_read" on public.payments;
create policy "payments_participants_read" on public.payments for select to authenticated
using (exists (
  select 1 from public.orders o
  where o.id = payments.order_id
    and (o.buyer_id = (select auth.uid()) or o.seller_id = (select auth.uid()) or public.is_agroconecta_admin())
));

drop policy if exists "orders_buyer_cancel" on public.orders;
create policy "orders_buyer_cancel" on public.orders for update to authenticated
using (buyer_id = (select auth.uid()) and status not in ('cancelled','delivered'))
with check (buyer_id = (select auth.uid()) and status = 'cancelled');

drop policy if exists "payments_seller_update" on public.payments;
create policy "payments_seller_update" on public.payments for update to authenticated
using (exists (
  select 1 from public.orders o
  where o.id = payments.order_id
    and o.seller_id = (select auth.uid())
))
with check (exists (
  select 1 from public.orders o
  where o.id = payments.order_id
    and o.seller_id = (select auth.uid())
));

create or replace function public.create_agroconecta_orders(
  p_listing_ids uuid[],
  p_quantities numeric[],
  p_delivery_address text,
  p_observations text default null,
  p_payment_method text default 'cod'
)
returns table(order_id uuid, seller_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  buyer uuid := (select auth.uid());
  seller uuid;
  listing uuid;
  qty numeric;
  listing_row public.listings%rowtype;
  new_order_id uuid;
  line_subtotal numeric;
  order_subtotal numeric;
  i integer;
begin
  if buyer is null then raise exception 'Debes iniciar sesión'; end if;
  if p_listing_ids is null or p_quantities is null or array_length(p_listing_ids,1) is null then
    raise exception 'No hay publicaciones en la solicitud';
  end if;
  if array_length(p_listing_ids,1) <> array_length(p_quantities,1) then
    raise exception 'Los productos y las cantidades no coinciden';
  end if;
  if length(btrim(coalesce(p_delivery_address,''))) < 2 or length(p_delivery_address) > 160 then
    raise exception 'La dirección de entrega no es válida';
  end if;
  if p_payment_method not in ('cash','bank_transfer','cod') then
    raise exception 'El método de pago no es válido';
  end if;

  for seller in
    select distinct l.seller_id
    from public.listings l
    where l.id = any(p_listing_ids)
      and l.status = 'active'
  loop
    order_subtotal := 0;
    insert into public.orders (
      buyer_id, seller_id, subtotal, delivery_address, observations, payment_method, status, payment_status
    ) values (
      buyer, seller, 0, btrim(p_delivery_address), nullif(btrim(coalesce(p_observations,'')), ''),
      p_payment_method, 'pending', 'pending'
    ) returning id into new_order_id;

    for i in 1..array_length(p_listing_ids,1) loop
      listing := p_listing_ids[i];
      qty := p_quantities[i];
      if qty is null or qty <= 0 then raise exception 'La cantidad debe ser mayor que cero'; end if;

      select * into listing_row
      from public.listings
      where id = listing
      for update;

      if listing_row.id is null then raise exception 'Una publicación ya no existe'; end if;
      if listing_row.status <> 'active' then raise exception 'La publicación % ya no está activa', listing_row.title; end if;
      if listing_row.seller_id <> seller then
        continue;
      end if;
      if listing_row.seller_id = buyer then raise exception 'No puedes comprar tu propia publicación'; end if;
      if listing_row.price is null then raise exception 'La publicación % no tiene precio publicado', listing_row.title; end if;
      if listing_row.quantity is not null and listing_row.quantity < qty then
        raise exception 'No hay suficiente inventario para %', listing_row.title;
      end if;

      line_subtotal := round(listing_row.price * qty, 2);
      insert into public.order_items (
        order_id, listing_id, quantity, unit, unit_price, subtotal
      ) values (
        new_order_id, listing, qty, coalesce(nullif(btrim(listing_row.unit),''),'unidad'),
        listing_row.price, line_subtotal
      );

      if listing_row.quantity is not null then
        update public.listings
        set quantity = listing_row.quantity - qty,
            updated_at = now()
        where id = listing;
      end if;
      order_subtotal := order_subtotal + line_subtotal;
    end loop;

    update public.orders set subtotal = round(order_subtotal,2), updated_at = now()
    where id = new_order_id;
    insert into public.payments (order_id, method, amount, status)
    values (new_order_id, p_payment_method, round(order_subtotal,2), 'pending');

    return query select new_order_id, seller;
  end loop;
end;
$$;

revoke all on function public.create_agroconecta_orders(uuid[],numeric[],text,text,text) from public, anon, authenticated;
grant execute on function public.create_agroconecta_orders(uuid[],numeric[],text,text,text) to authenticated;

create or replace function public.restore_order_inventory()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status is distinct from 'cancelled' and new.status = 'cancelled' then
    update public.listings l
    set quantity = l.quantity + oi.quantity,
        updated_at = now()
    from public.order_items oi
    where oi.order_id = new.id
      and oi.listing_id = l.id
      and l.quantity is not null;
  end;
  return new;
end;
$$;

revoke all on function public.restore_order_inventory() from public, anon, authenticated;
drop trigger if exists orders_restore_inventory on public.orders;
create trigger orders_restore_inventory
after update of status on public.orders
for each row execute function public.restore_order_inventory();

drop trigger if exists carts_set_updated_at on public.carts;
create trigger carts_set_updated_at
before update on public.carts
for each row execute function public.set_updated_at();

drop trigger if exists cart_items_set_updated_at on public.cart_items;
create trigger cart_items_set_updated_at
before update on public.cart_items
for each row execute function public.set_updated_at();

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

drop trigger if exists payments_set_updated_at on public.payments;
create trigger payments_set_updated_at
before update on public.payments
for each row execute function public.set_updated_at();

drop policy if exists "admin_orders_manage" on public.orders;
create policy "admin_orders_manage" on public.orders for all to authenticated
using (public.is_agroconecta_admin())
with check (public.is_agroconecta_admin());

drop policy if exists "admin_order_items_manage" on public.order_items;
create policy "admin_order_items_manage" on public.order_items for all to authenticated
using (public.is_agroconecta_admin())
with check (public.is_agroconecta_admin());

drop policy if exists "admin_payments_manage" on public.payments;
create policy "admin_payments_manage" on public.payments for all to authenticated
using (public.is_agroconecta_admin())
with check (public.is_agroconecta_admin());
