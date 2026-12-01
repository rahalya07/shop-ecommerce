# Shop — Full-Stack E-Commerce Application

React (Vite) + Redux Toolkit + Tailwind CSS v4 on the frontend, Node.js + Express + MySQL on the backend.

> The MySQL schema includes database-backed product categories, customer addresses, and authenticated shopping carts.

## Setup

1. **Server**
   ```bash
   cd server
   npm install
   cp .env.example .env      # configure DB_PASSWORD, JWT_SECRET, REFRESH_SECRET, SMTP_*
   npm run db:setup          # initialize a new database without dropping existing tables
   npm run db:migrate        # add categories, addresses, and carts to an existing database
   npm run dev               # http://localhost:5000
   ```
2. **Client** (new terminal)
   ```bash
   cd client
   npm install
   npm run dev               # http://localhost:5173
   ```

## Authentication & Security Features
- **Registration + Email OTP (`POST /api/auth/register`, `/verify-otp`, `/resend-otp`)**: Collects full name, email, mobile number, password, and confirm password; hashes passwords with `bcrypt`; stores pending sign-ups in `email_otps` with hashed 6-digit OTPs (5-minute expiry, 45-second resend cooldown, max 5 incorrect attempts, single-use).
- **2-Step Login with OTP (`POST /api/auth/login`, `/login/verify-otp`, `/login/resend-otp`)**: Validates credentials first without issuing a session token, emails a fresh 6-digit login OTP, and issues access + `HttpOnly` `SameSite=Lax` refresh tokens only after OTP verification. Redirects customers to `/` and admins to `/admin`.
- **Password Recovery (`POST /api/auth/forgot-password`, `/verify-reset-otp`, `/reset-password`)**: 3-step recovery flow using single-use 5-minute OTPs and a short-lived `resetToken`. Updating a password automatically invalidates all prior access and refresh tokens.
- **Session Rotation & Profile (`POST /api/auth/refresh`, `/logout`, `GET /api/auth/me`, `PATCH /api/auth/profile`, `POST /api/auth/change-password`)**: Short-lived 15-minute access JWTs paired with rotating `HttpOnly` refresh cookies and SameOrigin CSRF checks.
- **API Hardening**: Security response headers, sliding-window rate limiters on auth/OTP and API endpoints, parameterized SQL queries, and magic-byte + MIME validation on local image uploads (`server/uploads/`).

## Customer & Admin Features
- **Storefront & Discovery**: Database-backed categories, keyword search, price range filters, in-stock filter, sorting (`newest`, `popular`, `price_asc`, `price_desc`, `name_asc`), pagination, product details with quantity stepper and related items, and a server-persisted cart for signed-in customers.
- **Checkout & Orders**: Customer address book stored in MySQL, Card payment or Cash on Delivery (`COD`), atomic MySQL transactions with `FOR UPDATE` stock locks, order confirmation emails, and visual order progress tracking (`Confirmed -> Shipped -> Delivered`).
- **Admin Panel**:
  - **Dashboard**: Revenue, order status breakdown, low-stock alerts, best-selling products, and daily sales analytics chart with date range filters (`?from=&to=`).
  - **Products**: Create/edit/delete products, plus local image upload (`POST /api/products/upload`) with JPEG/PNG/WebP/GIF magic-byte validation.
  - **Inventory**: Low-stock / out-of-stock filters and atomic stock adjustment controls (`PATCH /api/products/:id/stock`).
  - **Orders**: Search & filter by order `#`, customer name/email, status, and date range; update order status.
  - **Customers**: Search registered customers and inspect individual customer order histories.

## API Overview
| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register`, `/verify-otp`, `/resend-otp` | Public |
| POST | `/api/auth/login`, `/login/verify-otp`, `/login/resend-otp` | Public |
| POST | `/api/auth/forgot-password`, `/verify-reset-otp`, `/reset-password` | Public |
| POST | `/api/auth/refresh`, `/logout` | Cookie / SameOrigin |
| GET / PATCH / POST | `/api/auth/me`, `/profile`, `/change-password` | Authenticated |
| GET | `/api/products`, `/api/products/categories`, `/api/products/:id` | Public |
| POST / PUT / PATCH / DELETE | `/api/products/upload`, `/`, `/:id`, `/:id/stock` | Admin |
| GET / POST / PUT / DELETE | `/api/addresses`, `/api/addresses/:id` | Authenticated |
| GET / POST / PUT / DELETE | `/api/cart`, `/api/cart/items`, `/api/cart/items/:productId` | Authenticated |
| POST | `/api/orders/validate-cart` | Public |
| POST / GET | `/api/orders/checkout`, `/api/orders/mine` | Authenticated |
| GET / PATCH | `/api/orders`, `/api/orders/:id/status` | Admin |
| GET | `/api/admin/stats`, `/customers`, `/customers/:id` | Admin |

## Assumptions & Limitations
- `npm run db:migrate` is required once for an existing database before starting the updated server. It is idempotent and preserves existing records while adding categories, addresses, carts, and assigning matching legacy products to categories.
- Product categories are seeded as Electronics, Workspace, Bags & Travel, and Lifestyle; admins assign them when creating or editing a product.
- Brands, SKU, discounts/coupons, multiple gallery images per product, user mobile numbers, product ratings/reviews, and `inventory_logs` audit history are not implemented.
- **Order statuses** remain strictly within the existing `orders.status` ENUM (`paid`, `shipped`, `delivered`); `cancelled` and `returned` workflows are omitted because the DB ENUM was not altered.
- **Cash on Delivery** orders are recorded in `payments` with `card_last4 = 'CASH'` so they work cleanly within the existing `payments` table constraints.

## Testing
```bash
# Build frontend
cd client && npm run build

# Run backend API integration tests (requires MySQL configured in server/.env)
cd server && npm test
```
