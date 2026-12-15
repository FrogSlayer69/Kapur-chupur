# Kapur Chupur

A Next.js storefront, staff ERP workspace, and customer support inbox for a small-batch clothing label. The shop uses sample catalog imagery and product details; replace them with the store's real photography, sizes, and policies before launch.

## Run locally

1. Install Node.js 20.9 or newer and run npm install.
2. Copy .env.example to .env.local and set the Supabase URL and publishable key.
3. In the Supabase SQL editor, run supabase/schema.sql, then supabase/studio_extension.sql.
4. Start the site with npm run dev and open http://localhost:3000.

The connected Supabase project is in ap-south-1 and has eight sample pieces plus the NOBORSHO15 sample discount. Browse products on the separate `/shop` route. Checkout is sandbox-only; it does not charge a payment method. The storefront uses GSAP and CSS motion, with reduced-motion support. Support messages use Supabase Realtime and private file storage.

## Staff access

Admins and employees sign in at `/erp` with their Supabase Auth email and password. The Mini ERP link is in the sticky navigation and the homepage. Customers open `/support` after signing in through the shop or support page. Create employee accounts in Supabase Auth. For the first administrator, promote the owner once in the SQL editor by replacing the email below:

    update public.user_profiles
    set role = 'admin'
    where user_id = (select id from auth.users where email = 'owner@example.com');

Then sign out and back in. The administrator can assign admin, manager, staff, or support roles in ERP → Team. Managers and staff can manage products, orders, stock, and purchases. Support agents can manage tickets. Customers can only see their own conversations. Roles live in user_profiles under RLS protection, not in user-editable metadata.

## Payments and launch setup

The checkout is marked as a payment sandbox and creates orders with payment_status = 'sandbox'. Add a payment provider account and test credentials before wiring a hosted payment flow. Review real prices, currency, product photos, sizes, delivery and return terms, and customer support details before taking live orders.

AI reply suggestions use the OpenAI Responses API only when OPENAI_API_KEY is configured as a server-only environment variable in Vercel. Without it, chat remains available and the draft control explains the setup requirement.

The production project is hosted on Vercel Hobby with the Supabase public URL and publishable key configured as environment variables. The free hosting plan has platform limits; check usage if traffic grows.

