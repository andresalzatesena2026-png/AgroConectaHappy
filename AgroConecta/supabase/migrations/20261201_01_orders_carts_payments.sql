-- Additive migration: persistent carts, orders, order items and payment records.
-- Apply after schema backup and only once.

begin;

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
grant select, insert on table public.order_items to authenticated;
grant select on table public.payments to authenticated;
grant update(status, provider_reference) on table public.payments to authenticated;

create index if not exists cart_items_listing_idx on public.cart_items(listing_id);
create index if not exists orders_buyer_created_idx on public.orders(buyer_id, created_at desc);
create index if not exists orders_seller_created_idx on public.orders(seller_id, created_at desc);
create index if not exists order_items_listing_idx on public.order_items(listing_id);
create index if not exists payments_status_idx on public.payments(status);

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
      if listing_row.seller_id <> seller then continue; end if;
      if listing_row.seller_id = buyer then raise exception 'No puedes comprar tu propia publicación'; end if;
      if listing_row.price is null then raise exception 'La publicación % no tiene precio publicado', listing_row.title; end if;
      if listing_row.quantity is not null and listing_row.quantity < qty then
        raise exception 'No hay suficiente inventario para %', listing_row.title;
      end if;

      line_subtotal := round(listing_row.price * qty, 2);
      insert into public.order_items (order_id, listing_id, quantity, unit, unit_price, subtotal)
      values (
        new_order_id, listing, qty, coalesce(nullif(btrim(listing_row.unit),''),'unidad'),
        listing_row.price, line_subtotal
      );

      if listing_row.quantity is not null then
        update public.listings
        set quantity = listing_row.quantity - qty, updated_at = now()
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
  end if;
  return new;
end;
$$;

revoke all on function public.restore_order_inventory() from public, anon, authenticated;
drop trigger if exists orders_restore_inventory on public.orders;
create trigger orders_restore_inventory
after update of status on public.orders
for each row execute function public.restore_order_inventory();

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

commit;
