-- Kapur Chupur commerce schema. Run in the new project's Supabase SQL editor.
create extension if not exists pgcrypto;

create table if not exists public.products (
  id text primary key,
  name text not null,
  category text not null check (category in ('Women','Men','Objects')),
  price integer not null check (price >= 0),
  old_price integer,
  image text not null,
  tone text not null default '#e8dfd2',
  tag text,
  stock integer not null default 0 check (stock >= 0),
  rating numeric(2,1) not null default 5.0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  customer_name text not null,
  delivery_address text not null,
  status text not null default 'Processing' check (status in ('Processing','Packed','Shipped','Delivered','Cancelled')),
  subtotal integer not null check (subtotal >= 0),
  discount integer not null default 0,
  total integer not null check (total >= 0),
  payment_status text not null default 'sandbox' check (payment_status in ('sandbox','paid','failed','refunded')),
  tracking_code text,
  created_at timestamptz not null default now()
);
alter table public.orders add column if not exists delivery_address text not null default '';

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id text not null references public.products(id),
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price integer not null check (unit_price >= 0)
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  body text not null,
  created_at timestamptz not null default now(),
  unique (product_id, user_id)
);

create table if not exists public.discount_codes (
  code text primary key,
  percent_off integer not null check (percent_off between 1 and 80),
  active boolean not null default true,
  expires_at timestamptz,
  uses integer not null default 0
);

alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.reviews enable row level security;
alter table public.discount_codes enable row level security;

grant select on public.products to anon, authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select, insert on public.orders to authenticated;
grant select, insert on public.order_items to authenticated;
grant update on public.orders to authenticated;
grant select on public.reviews to anon, authenticated;
grant insert, update, delete on public.reviews to authenticated;
grant select on public.discount_codes to anon, authenticated;
grant insert, update, delete on public.discount_codes to authenticated;

drop policy if exists "active products are public" on public.products;
create policy "active products are public" on public.products for select to anon, authenticated using (active = true);
drop policy if exists "admins manage products" on public.products;
create policy "admins manage products" on public.products for all to authenticated
  using ((select auth.jwt()->'app_metadata'->>'role') = 'admin')
  with check ((select auth.jwt()->'app_metadata'->>'role') = 'admin');

drop policy if exists "customers read own orders" on public.orders;
create policy "customers read own orders" on public.orders for select to authenticated using ((select auth.uid()) = user_id or (select auth.jwt()->'app_metadata'->>'role') = 'admin');
drop policy if exists "customers create own orders" on public.orders;
create policy "customers create own orders" on public.orders for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "admins process orders" on public.orders;
create policy "admins process orders" on public.orders for update to authenticated
  using ((select auth.jwt()->'app_metadata'->>'role') = 'admin')
  with check ((select auth.jwt()->'app_metadata'->>'role') = 'admin');
drop policy if exists "customers read own order items" on public.order_items;
create policy "customers read own order items" on public.order_items for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id and (o.user_id = (select auth.uid()) or (select auth.jwt()->'app_metadata'->>'role') = 'admin')));
drop policy if exists "customers add own order items" on public.order_items;
create policy "customers add own order items" on public.order_items for insert to authenticated with check (exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));

drop policy if exists "reviews are public" on public.reviews;
create policy "reviews are public" on public.reviews for select to anon, authenticated using (true);
drop policy if exists "customers write own reviews" on public.reviews;
create policy "customers write own reviews" on public.reviews for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "customers edit own reviews" on public.reviews;
create policy "customers edit own reviews" on public.reviews for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "active discounts are readable" on public.discount_codes;
create policy "active discounts are readable" on public.discount_codes for select to anon, authenticated using (active = true and (expires_at is null or expires_at > now()));
drop policy if exists "admins manage discounts" on public.discount_codes;
create policy "admins manage discounts" on public.discount_codes for all to authenticated
  using ((select auth.jwt()->'app_metadata'->>'role') = 'admin')
  with check ((select auth.jwt()->'app_metadata'->>'role') = 'admin');

-- One transaction for pricing, inventory reservation, and order creation.
drop function if exists public.checkout_cart(jsonb,text,text);
create or replace function public.checkout_cart(p_items jsonb, p_customer_name text, p_delivery_address text, p_discount_code text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item record;
  v_name text;
  v_price integer;
  v_stock integer;
  v_active boolean;
  v_subtotal integer := 0;
  v_discount integer := 0;
  v_percent integer := 0;
  v_order_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in to place an order.'; end if;
  if nullif(trim(coalesce(p_delivery_address,'')), '') is null then raise exception 'Add a delivery address to continue.'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Your bag is empty.'; end if;

  if nullif(upper(trim(coalesce(p_discount_code, ''))), '') is not null then
    select d.percent_off into v_percent from public.discount_codes d
      where d.code = upper(trim(p_discount_code)) and d.active = true
        and (d.expires_at is null or d.expires_at > now()) for update;
    if not found then raise exception 'That discount code is no longer available.'; end if;
  end if;

  for v_item in select (x.value->>'product_id')::text as product_id, (x.value->>'quantity')::integer as quantity
    from jsonb_array_elements(p_items) as x(value) loop
    if v_item.quantity is null or v_item.quantity < 1 or v_item.quantity > 10 then raise exception 'Please check the quantity for each piece.'; end if;
    select p.name,p.price,p.stock,p.active into v_name,v_price,v_stock,v_active
      from public.products p where p.id = v_item.product_id for update;
    if not found or v_active is distinct from true then raise exception 'A piece in your bag is no longer available.'; end if;
    if v_stock < v_item.quantity then raise exception 'A piece in your bag has limited stock. Please update your quantity.'; end if;
    v_subtotal := v_subtotal + v_price * v_item.quantity;
    update public.products set stock = stock - v_item.quantity where id = v_item.product_id;
  end loop;

  v_discount := round(v_subtotal * v_percent / 100.0)::integer;
  insert into public.orders(user_id,customer_name,delivery_address,subtotal,discount,total,payment_status)
    values(auth.uid(),coalesce(nullif(trim(p_customer_name),''),'Customer'),trim(p_delivery_address),v_subtotal,v_discount,v_subtotal-v_discount,'sandbox')
    returning id into v_order_id;

  for v_item in select (x.value->>'product_id')::text as product_id, (x.value->>'quantity')::integer as quantity
    from jsonb_array_elements(p_items) as x(value) loop
    select p.name,p.price into v_name,v_price from public.products p where p.id = v_item.product_id;
    insert into public.order_items(order_id,product_id,product_name,quantity,unit_price)
      values(v_order_id,v_item.product_id,v_name,v_item.quantity,v_price);
  end loop;

  return jsonb_build_object('id',v_order_id,'subtotal',v_subtotal,'discount',v_discount,'total',v_subtotal-v_discount);
end;
$$;

revoke all on function public.checkout_cart(jsonb,text,text,text) from public, anon;
grant execute on function public.checkout_cart(jsonb,text,text,text) to authenticated;

insert into public.products (id,name,category,price,old_price,image,tone,tag,stock,rating) values
('p1','Mrittika wrap blouse','Women',4850,null,'photo-1566206091558-7f218b696731','#e8dfd2','Bestseller',28,4.9),
('p2','Megh tailored jacket','Men',8900,10500,'photo-1591047139829-d91aecb6caea','#d7d0c4','Limited',12,4.8),
('p3','Noboborsho silk sari','Women',12800,null,'photo-1610030469983-98e550d6193c','#e9d9c8','New season',8,5.0),
('p4','Bhor linen overshirt','Men',6200,null,'photo-1598033129183-c4f50c736f10','#ddd9cc',null,31,4.7),
('p5','Shapla cotton dress','Women',7400,null,'photo-1595777457583-95e059d581b8','#e4d7cc','Just in',17,4.9),
('p6','Rong handloom scarf','Objects',2450,null,'photo-1601924994987-69e26d50dc26','#e3dbca',null,46,4.8),
('p7','Bonolota pleated skirt','Women',5600,null,'photo-1583496661160-fb5886a0aaaa','#ded6c7',null,14,4.6),
('p8','Shonar-gorur knit polo','Men',5200,null,'photo-1627225924765-552d49cf47ad','#dbd4c8',null,22,4.7)
on conflict (id) do nothing;

insert into public.discount_codes (code,percent_off) values ('NOBORSHO15',15) on conflict (code) do nothing;

