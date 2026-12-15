-- Kapur Chupur support, team access, stock and purchasing extension.
-- Run after schema.sql when provisioning a separate Supabase project.
create schema if not exists private;
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Studio friend',
  role text not null default 'customer' check (role in ('customer','admin','manager','staff','support')),
  created_at timestamptz not null default now()
);
alter table public.user_profiles enable row level security;
create or replace function private.has_any_role(roles text[]) returns boolean
language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.user_profiles p where p.user_id=(select auth.uid()) and p.role=any(roles)); $$;
revoke all on function private.has_any_role(text[]) from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.has_any_role(text[]) to authenticated;
create or replace function public.create_user_profile() returns trigger
language plpgsql security definer set search_path=''
as $$ begin insert into public.user_profiles(user_id,display_name) values(new.id,coalesce(nullif(new.raw_user_meta_data->>'name',''),split_part(new.email,'@',1))) on conflict(user_id) do nothing; return new; end; $$;
revoke all on function public.create_user_profile() from public,anon,authenticated;
drop trigger if exists create_user_profile on auth.users;
create trigger create_user_profile after insert on auth.users for each row execute function public.create_user_profile();
insert into public.user_profiles(user_id,display_name,role)
select id,coalesce(nullif(raw_user_meta_data->>'name',''),split_part(email,'@',1)),coalesce(raw_app_meta_data->>'role','customer')
from auth.users on conflict(user_id) do nothing;

create table if not exists public.support_tickets (
 id uuid primary key default gen_random_uuid(), customer_id uuid not null references auth.users(id) on delete cascade,
 subject text not null, category text not null default 'Order', status text not null default 'open' check(status in ('open','pending','resolved')),
 priority text not null default 'normal' check(priority in ('low','normal','high','urgent')),
 assigned_to uuid references public.user_profiles(user_id) on delete set null, satisfaction smallint check(satisfaction between 1 and 5),
 satisfaction_note text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.support_messages (
 id uuid primary key default gen_random_uuid(), ticket_id uuid not null references public.support_tickets(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade, body text not null default '', attachment_path text,
 created_at timestamptz not null default now(), check(body <> '' or attachment_path is not null)
);
create index if not exists support_tickets_updated_idx on public.support_tickets(updated_at desc);
create index if not exists support_messages_ticket_created_idx on public.support_messages(ticket_id,created_at);
create table if not exists public.suppliers (
 id uuid primary key default gen_random_uuid(), name text not null, contact_name text, email text, phone text, city text, notes text,
 created_at timestamptz not null default now()
);
create table if not exists public.stock_movements (
 id uuid primary key default gen_random_uuid(), product_id text not null references public.products(id), quantity integer not null check(quantity>0),
 direction text not null check(direction in ('in','out')), reason text not null, reference text, created_by uuid references auth.users(id),
 created_at timestamptz not null default now()
);
create table if not exists public.purchase_orders (
 id uuid primary key default gen_random_uuid(), supplier_id uuid references public.suppliers(id) on delete set null,
 status text not null default 'draft' check(status in ('draft','ordered','received','cancelled')),
 total integer not null default 0 check(total>=0), expected_at date, created_by uuid references auth.users(id), created_at timestamptz not null default now()
);
create table if not exists public.purchase_order_items (
 id uuid primary key default gen_random_uuid(), purchase_id uuid not null references public.purchase_orders(id) on delete cascade,
 product_id text not null references public.products(id), quantity integer not null check(quantity>0), unit_cost integer not null check(unit_cost>=0)
);
alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
alter table public.suppliers enable row level security;
alter table public.stock_movements enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.purchase_order_items enable row level security;
grant select,update on public.user_profiles to authenticated;
grant select,insert,update on public.support_tickets to authenticated;
grant select,insert on public.support_messages to authenticated;
grant select,insert,update,delete on public.suppliers to authenticated;
grant select,insert on public.stock_movements to authenticated;
grant select,insert,update on public.purchase_orders to authenticated;
grant select,insert,update,delete on public.purchase_order_items to authenticated;
drop policy if exists "read own or staff profiles" on public.user_profiles;
create policy "read own or staff profiles" on public.user_profiles for select to authenticated using(user_id=(select auth.uid()) or (select private.has_any_role(array['admin','manager','staff','support'])));
drop policy if exists "admin updates team profiles" on public.user_profiles;
create policy "admin updates team profiles" on public.user_profiles for update to authenticated using((select private.has_any_role(array['admin']))) with check((select private.has_any_role(array['admin'])));
create policy "customers and agents read tickets" on public.support_tickets for select to authenticated using(customer_id=(select auth.uid()) or (select private.has_any_role(array['admin','manager','support'])));
create policy "customers create tickets" on public.support_tickets for insert to authenticated with check(customer_id=(select auth.uid()));
create policy "agents manage tickets" on public.support_tickets for update to authenticated using((select private.has_any_role(array['admin','manager','support']))) with check((select private.has_any_role(array['admin','manager','support'])));
create policy "ticket participants read messages" on public.support_messages for select to authenticated using(exists(select 1 from public.support_tickets t where t.id=ticket_id and (t.customer_id=(select auth.uid()) or (select private.has_any_role(array['admin','manager','support'])))));
create policy "ticket participants reply" on public.support_messages for insert to authenticated with check(sender_id=(select auth.uid()) and exists(select 1 from public.support_tickets t where t.id=ticket_id and (t.customer_id=(select auth.uid()) or (select private.has_any_role(array['admin','manager','support'])))));
create policy "staff manage suppliers" on public.suppliers for all to authenticated using((select private.has_any_role(array['admin','manager','staff']))) with check((select private.has_any_role(array['admin','manager','staff'])));
create policy "staff read and record stock" on public.stock_movements for all to authenticated using((select private.has_any_role(array['admin','manager','staff']))) with check((select private.has_any_role(array['admin','manager','staff'])));
create policy "staff manage purchases" on public.purchase_orders for all to authenticated using((select private.has_any_role(array['admin','manager','staff']))) with check((select private.has_any_role(array['admin','manager','staff'])));
create policy "staff manage purchase lines" on public.purchase_order_items for all to authenticated using((select private.has_any_role(array['admin','manager','staff']))) with check((select private.has_any_role(array['admin','manager','staff'])));
drop policy if exists "admins manage products" on public.products;
create policy "team manage products" on public.products for all to authenticated using((select private.has_any_role(array['admin','manager','staff']))) with check((select private.has_any_role(array['admin','manager','staff'])));
drop policy if exists "admins process orders" on public.orders;
create policy "team process orders" on public.orders for update to authenticated using((select private.has_any_role(array['admin','manager','staff']))) with check((select private.has_any_role(array['admin','manager','staff'])));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('support-files','support-files',false,5242880,array['image/png','image/jpeg','image/webp','application/pdf']) on conflict(id) do nothing;
create policy "support files read" on storage.objects for select to authenticated using(bucket_id='support-files' and exists(select 1 from public.support_tickets t where t.id::text=(storage.foldername(name))[1] and (t.customer_id=(select auth.uid()) or (select private.has_any_role(array['admin','manager','support'])))));
create policy "support files upload" on storage.objects for insert to authenticated with check(bucket_id='support-files' and exists(select 1 from public.support_tickets t where t.id::text=(storage.foldername(name))[1] and (t.customer_id=(select auth.uid()) or (select private.has_any_role(array['admin','manager','support'])))));
do $$ begin if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='support_messages') then alter publication supabase_realtime add table public.support_messages; end if; end $$;
drop policy if exists "customers rate resolved tickets" on public.support_tickets;
create policy "customers rate resolved tickets" on public.support_tickets for update to authenticated using(customer_id=(select auth.uid()) and status='resolved') with check(customer_id=(select auth.uid()) and status='resolved');
create or replace function private.touch_support_ticket() returns trigger language plpgsql security definer set search_path='' as $$ begin update public.support_tickets set updated_at=now() where id=new.ticket_id; return new; end; $$;
revoke all on function private.touch_support_ticket() from public,anon,authenticated;
drop trigger if exists support_message_touch_ticket on public.support_messages;
create trigger support_message_touch_ticket after insert on public.support_messages for each row execute function private.touch_support_ticket();

create or replace function public.erp_adjust_stock(p_product_id text,p_delta integer,p_reason text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare v_stock integer; begin
 if auth.uid() is null or not private.has_any_role(array['admin','manager','staff']) then raise exception 'ERP team access is required.'; end if;
 if p_delta=0 or abs(p_delta)>500 then raise exception 'Stock adjustment is out of range.'; end if;
 update public.products set stock=greatest(0,stock+p_delta) where id=p_product_id returning stock into v_stock;
 if not found then raise exception 'Product not found.'; end if;
 insert into public.stock_movements(product_id,quantity,direction,reason,created_by) values(p_product_id,abs(p_delta),case when p_delta>0 then 'in' else 'out' end,coalesce(nullif(p_reason,''),'Stock adjustment'),auth.uid());
 return jsonb_build_object('stock',v_stock);
end $$;
create or replace function public.erp_create_purchase(p_supplier_id uuid,p_product_id text,p_quantity integer,p_unit_cost integer) returns uuid
language plpgsql security invoker set search_path='' as $$
declare v_id uuid; begin
 if auth.uid() is null or not private.has_any_role(array['admin','manager','staff']) then raise exception 'ERP team access is required.'; end if;
 if p_quantity not between 1 and 500 or p_unit_cost<0 then raise exception 'Please check quantity and unit cost.'; end if;
 insert into public.purchase_orders(supplier_id,status,total,created_by) values(p_supplier_id,'ordered',p_quantity*p_unit_cost,auth.uid()) returning id into v_id;
 insert into public.purchase_order_items(purchase_id,product_id,quantity,unit_cost) values(v_id,p_product_id,p_quantity,p_unit_cost);
 return v_id;
end $$;
create or replace function public.erp_receive_purchase(p_purchase_id uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare item record; v_status text; begin
 if auth.uid() is null or not private.has_any_role(array['admin','manager','staff']) then raise exception 'ERP team access is required.'; end if;
 select status into v_status from public.purchase_orders where id=p_purchase_id for update;
 if not found or v_status not in ('ordered','draft') then raise exception 'Purchase order is not awaiting receipt.'; end if;
 for item in select product_id,quantity from public.purchase_order_items where purchase_id=p_purchase_id loop
  update public.products set stock=stock+item.quantity where id=item.product_id;
  insert into public.stock_movements(product_id,quantity,direction,reason,reference,created_by) values(item.product_id,item.quantity,'in','Purchase received',p_purchase_id::text,auth.uid());
 end loop;
 update public.purchase_orders set status='received' where id=p_purchase_id;
 return jsonb_build_object('status','received');
end $$;
create or replace function public.erp_create_sale(p_customer_name text,p_delivery_address text,p_product_id text,p_quantity integer) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare v_price integer; v_stock integer; v_name text; v_order uuid; begin
 if auth.uid() is null or not private.has_any_role(array['admin','manager','staff']) then raise exception 'ERP team access is required.'; end if;
 if p_quantity not between 1 and 20 then raise exception 'Quantity must be between 1 and 20.'; end if;
 select price,stock,name into v_price,v_stock,v_name from public.products where id=p_product_id and active=true for update;
 if not found or v_stock<p_quantity then raise exception 'Product is unavailable or does not have enough stock.'; end if;
 update public.products set stock=stock-p_quantity where id=p_product_id;
 insert into public.orders(user_id,customer_name,delivery_address,status,subtotal,total,payment_status) values(auth.uid(),coalesce(nullif(trim(p_customer_name),''),'Walk-in customer'),coalesce(p_delivery_address,''),'Delivered',v_price*p_quantity,v_price*p_quantity,'sandbox') returning id into v_order;
 insert into public.order_items(order_id,product_id,product_name,quantity,unit_price) values(v_order,p_product_id,v_name,p_quantity,v_price);
 insert into public.stock_movements(product_id,quantity,direction,reason,reference,created_by) values(p_product_id,p_quantity,'out','Point of sale',v_order::text,auth.uid());
 return jsonb_build_object('id',v_order,'total',v_price*p_quantity);
end $$;
revoke all on function public.erp_adjust_stock(text,integer,text),public.erp_create_purchase(uuid,text,integer,integer),public.erp_receive_purchase(uuid),public.erp_create_sale(text,text,text,integer) from public,anon;
grant execute on function public.erp_adjust_stock(text,integer,text),public.erp_create_purchase(uuid,text,integer,integer),public.erp_receive_purchase(uuid),public.erp_create_sale(text,text,text,integer) to authenticated;

