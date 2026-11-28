-- Additive, idempotent migration for existing AgroConecta Supabase projects.
-- Apply only after reviewing the target project's current schema and backup.

alter table public.listing_photos
  add column if not exists storage_path text;

create index if not exists listing_photos_listing_order_idx
  on public.listing_photos (listing_id, sort_order);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'listings_title_length_check' and conrelid = 'public.listings'::regclass) then
    alter table public.listings add constraint listings_title_length_check
      check (length(btrim(title)) between 3 and 120) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'listings_description_length_check' and conrelid = 'public.listings'::regclass) then
    alter table public.listings add constraint listings_description_length_check
      check (description is null or length(description) <= 2000) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'listings_price_nonnegative_check' and conrelid = 'public.listings'::regclass) then
    alter table public.listings add constraint listings_price_nonnegative_check
      check (price is null or price >= 0) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'listings_quantity_nonnegative_check' and conrelid = 'public.listings'::regclass) then
    alter table public.listings add constraint listings_quantity_nonnegative_check
      check (quantity is null or quantity >= 0) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'listings_location_length_check' and conrelid = 'public.listings'::regclass) then
    alter table public.listings add constraint listings_location_length_check
      check (length(btrim(location)) between 2 and 160) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'listing_photos_sort_order_check' and conrelid = 'public.listing_photos'::regclass) then
    alter table public.listing_photos add constraint listing_photos_sort_order_check
      check (sort_order >= 0) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'messages_body_length_check' and conrelid = 'public.messages'::regclass) then
    alter table public.messages add constraint messages_body_length_check
      check (length(btrim(body)) between 1 and 2000) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'reports_reason_length_check' and conrelid = 'public.reports'::regclass) then
    alter table public.reports add constraint reports_reason_length_check
      check (length(btrim(reason)) between 1 and 120) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'reports_details_length_check' and conrelid = 'public.reports'::regclass) then
    alter table public.reports add constraint reports_details_length_check
      check (details is null or length(details) <= 1000) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'conversations_distinct_participants_check' and conrelid = 'public.conversations'::regclass) then
    alter table public.conversations add constraint conversations_distinct_participants_check
      check (buyer_id <> seller_id) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'contact_messages_name_length_check' and conrelid = 'public.contact_messages'::regclass) then
    alter table public.contact_messages add constraint contact_messages_name_length_check
      check (length(btrim(name)) between 3 and 120) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'contact_messages_email_length_check' and conrelid = 'public.contact_messages'::regclass) then
    alter table public.contact_messages add constraint contact_messages_email_length_check
      check (length(btrim(email)) between 5 and 254) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'contact_messages_topic_length_check' and conrelid = 'public.contact_messages'::regclass) then
    alter table public.contact_messages add constraint contact_messages_topic_length_check
      check (length(btrim(topic)) between 1 and 80) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'contact_messages_message_length_check' and conrelid = 'public.contact_messages'::regclass) then
    alter table public.contact_messages add constraint contact_messages_message_length_check
      check (length(btrim(message)) between 10 and 2000) not valid;
  end if;
end;
$$;

revoke all on table public.categories, public.subcategories, public.reference_products,
  public.listings, public.listing_photos, public.favorites, public.conversations,
  public.messages, public.notifications, public.reports, public.contact_messages
  from public, anon, authenticated;
revoke all on table public.profiles from public, anon, authenticated;
revoke all on public.public_profiles from public, anon, authenticated;

grant select on table public.categories, public.subcategories, public.reference_products
  to anon, authenticated;
grant select on table public.listings, public.listing_photos to anon, authenticated;
grant insert, update, delete on table public.listings to authenticated;
grant insert, delete on table public.listing_photos to authenticated;
grant select, insert, update, delete on table public.favorites to authenticated;
grant select, insert on table public.conversations to authenticated;
grant select, insert on table public.messages to authenticated;
grant select on table public.notifications to authenticated;
grant update (read_at) on table public.notifications to authenticated;
grant select, insert, update on table public.reports to authenticated;
grant insert on table public.contact_messages to anon, authenticated;
grant select, update on table public.contact_messages to authenticated;
grant select on table public.profiles to authenticated;
grant update (full_name, phone, organization_name, location, description, avatar_url)
  on table public.profiles to authenticated;
grant select on public.public_profiles to anon, authenticated;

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

drop policy if exists "notifications_own" on public.notifications;
create policy "notifications_own"
on public.notifications for select to authenticated
using (user_id = (select auth.uid()));
drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own"
on public.notifications for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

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

revoke all on function public.notify_agroconecta_message_recipient()
  from public, anon, authenticated;

drop trigger if exists messages_notify_recipient on public.messages;
create trigger messages_notify_recipient
after insert on public.messages
for each row execute function public.notify_agroconecta_message_recipient();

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

revoke all on function public.notify_agroconecta_admins_on_report()
  from public, anon, authenticated;

drop trigger if exists reports_notify_admins on public.reports;
create trigger reports_notify_admins
after insert on public.reports
for each row execute function public.notify_agroconecta_admins_on_report();

create or replace function public.notify_agroconecta_admins_on_contact()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, type, title, body, link)
  select p.id, 'contact_message', 'Nuevo mensaje de contacto',
    pg_catalog.left(new.topic || ': ' || new.message, 180),
    '/frontend/pages/admin.html'
  from public.profiles p
  where p.is_admin;
  return new;
end;
$$;

revoke all on function public.notify_agroconecta_admins_on_contact()
  from public, anon, authenticated;

drop trigger if exists contact_messages_notify_admins on public.contact_messages;
create trigger contact_messages_notify_admins
after insert on public.contact_messages
for each row execute function public.notify_agroconecta_admins_on_contact();
