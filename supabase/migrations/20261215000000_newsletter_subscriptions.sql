create table public.newsletter_subscribers (
  email text primary key check (email = lower(email) and length(email) <= 254 and email ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
  subscribed_at timestamptz not null default now()
);
alter table public.newsletter_subscribers enable row level security;
revoke all on public.newsletter_subscribers from anon, authenticated;
grant insert on public.newsletter_subscribers to anon, authenticated;
create policy "Anyone may subscribe to the newsletter"
on public.newsletter_subscribers
for insert
to anon, authenticated
with check (email = lower(email));

