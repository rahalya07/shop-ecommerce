# Shop

A full-stack online store. Customers can find products, manage their account, and place orders. Admins can manage the catalog, stock, orders, and customers.

## What customers can do

1. **Create an account:** Register with an email address and verify it with a one-time code.
2. **Sign in securely:** Sign in with a password and a second one-time email code. Codes are also used for password recovery.
3. **Find products:** Browse product pages and categories, search by keyword, filter by price or stock, and sort by newest, popularity, price, or name. Product pages show details, related products, and quantity controls.
4. **Use a cart:** Add products and change quantities. Signed-in customers' carts are saved in MySQL.
5. **Place an order:** Choose a saved delivery address and pay by card or Cash on Delivery. The server checks current prices and stock, saves the order, reduces stock, and clears the cart.
6. **Manage an account:** Update profile details and password, save or edit delivery addresses, and view order progress.

## What admins can do

- View a dashboard with revenue, order summaries, low-stock alerts, best sellers, and a sales chart.
- Add, edit, or remove products and assign them to categories.
- Upload product images, or provide an image URL.
- Filter inventory for low or out-of-stock products and adjust stock.
- Search and filter orders by order number, customer, status, or date, then update their status.
- Search customers and view their order history.

## How the app works

- **Website:** React, Vite, Redux Toolkit, and Tailwind CSS.
- **API server:** Node.js and Express. It handles sign-in, product data, carts, checkout, and admin actions.
- **Database:** MySQL stores accounts, products, categories, addresses, carts, orders, and payment records.
- **Images:** New admin uploads go to Cloudinary. MySQL stores the image URL, not the image itself. Existing `/uploads/...` product images still use the server's local uploads folder.
- **Email:** Resend sends one-time codes for registration, login, and password recovery. Google SMTP sends order confirmations. OTPs are printed to the console during local development, but never logged in production.
- **Protection:** Passwords are hashed; one-time codes expire; private and admin actions require the right account; requests are validated and rate-limited.

## Important demo limitations

- **Card payments are simulated.** No real money is charged. For testing, any 16-digit number is accepted except one ending in `0000`, which is declined. Do not enter real card details.
- Cash on Delivery is also available.
- Order progress supports confirmed, shipped, and delivered. Cancellation and returns are not implemented.

## Set up the project

You need Node.js, npm, and MySQL. Start MySQL before setting up the server.

### 1. Configure and start the server

Open a terminal in the project folder:

```powershell
cd server
npm install
Copy-Item .env.example .env
```

Edit `server/.env` with your MySQL details, token secrets, and admin email/password. Keep `NODE_ENV=development` locally to print OTPs to the terminal. Add your Resend and Cloudinary credentials:

```text
RESEND_API_KEY=your_resend_api_key
RESEND_FROM_EMAIL=Shop <no-reply@your-verified-domain.com>
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

For OTPs to reach other users, verify a domain in Resend and set `RESEND_FROM_EMAIL` to an address on that domain. Resend's `resend.dev` testing sender is restricted to your own account email. Keep real credentials in `.env`; do not share or commit that file. Google SMTP is optional and used for order confirmations. In development, OTPs are printed to the terminal; they are never logged in production.

Choose **one** database command:

- **New database:** `npm run db:setup` creates missing tables and sample data. It does not erase existing records.
- **Existing Shop database:** `npm run db:migrate` adds missing schema parts and preserves existing records. It expects the database and `products` table to exist.

Start the API:

```powershell
npm run dev
```

The API is available at `http://localhost:5000`.

### 2. Start the website

Open a second terminal in the project folder:

```powershell
cd client
npm install
npm run dev
```

Open the address printed by Vite, usually `http://localhost:5173`.

## Deploying the website on Vercel and the API on Railway

The client uses `VITE_API_URL` as the API origin. Set it in Vercel to your Railway backend URL, for example `https://your-api.up.railway.app` (do not add `/api`). Set the backend's `CLIENT_URL` to the exact Vercel website origin.

Vercel and Railway default domains are different sites. For refresh-token cookies, set `NODE_ENV=production` and `COOKIE_SAME_SITE=none` on Railway. A custom frontend and API domain under the same parent domain is more reliable where browsers restrict third-party cookies. Redeploy both services after changing their variables.

<!-- On Railway, set `RESEND_API_KEY` and `RESEND_FROM_EMAIL` on the backend service. Use a sender address on a domain verified in Resend, then redeploy the backend. Configure the Google SMTP variables only if you want order-confirmation emails. -->
