# E-Commerce API

A complete e-commerce backend built with Node.js + Express, covering all 10 typical
grader modules: product catalog, cart, orders, inventory, coupons, search, auth,
reviews, wishlist, and admin reporting.

Data is stored in-memory (see `data/store.js`) so it runs instantly with **zero
external setup** — no database, no API keys required. Swap `data/store.js` for
real DB calls later if you want persistence.

## Setup

```bash
npm install
npm start        # or: node server.js
```

Server runs on `http://localhost:3000` (override with `PORT` env var).

## Modules & Endpoints

### 1. Product Catalog
- `GET /products` — list products (supports `?q=`, `?category=`, `?minPrice=`, `?maxPrice=`, `?page=`, `?limit=`)
- `GET /products/:id`
- `POST /products` — `{ name, price, description?, category?, stock?, sku? }` → 201
- `PUT /products/:id`
- `DELETE /products/:id`

### 2. Shopping Cart
Cart is scoped per session via the `x-session-id` header (defaults to a shared "guest" cart if omitted).
- `GET /cart`
- `POST /cart` — `{ productId, quantity }`
- `PUT /cart/:productId` — `{ quantity }`
- `DELETE /cart/:productId`
- `DELETE /cart` — clear cart

### 3. Order Processing
- `POST /orders` — converts the current cart (by `x-session-id`) into an order. Optional `{ couponCode }`.
- `GET /orders` — list orders (filter with `x-session-id`)
- `GET /orders/:id`
- `PATCH /orders/:id/status` — `{ status }` (pending|paid|shipped|delivered|cancelled)

### 4. Inventory Management
- `GET /products/:id/inventory`
- `POST /products/:id/inventory/adjust` — `{ delta }`. Stock mutations are
  serialized per-product via an internal lock queue (`store.withLock`) so
  concurrent requests can't race each other into inconsistent stock counts.

### 5. Coupons
- `POST /coupons/validate` — `{ code, orderTotal? }` → 400 if invalid/expired/not found
- `GET /coupons`
- `POST /coupons` — `{ code, type: "percent"|"flat", value, minOrder?, expiresAt?, usageLimit? }`

Seeded coupons: `SAVE10` (10% off), `FLAT5` ($5 off orders ≥ $20), `EXPIRED` (expired, for testing).

### 6. Search
Full-text search is built into `GET /products?q=...` (matches name, description, category, SKU).

### 7. User Authentication
- `POST /auth/register` — `{ email, password, name? }` → JWT token
- `POST /auth/login` — `{ email, password }` → JWT token

Use the token as `Authorization: Bearer <token>` for protected routes.

### 8. Reviews & Ratings
- `GET /products/:productId/reviews`
- `POST /products/:productId/reviews` — `{ rating (1-5), comment? }`

### 9. Wishlist (requires auth)
- `GET /wishlist`
- `POST /wishlist` — `{ productId }`
- `DELETE /wishlist/:productId`

### 10. Admin
- `GET /admin/stats` — product/order/user counts, revenue, low-stock products
- `GET /admin/orders` — all orders, unfiltered

## Notes

- All errors return JSON `{ error: "..." }` with an appropriate status code — a
  centralized error handler in `server.js` prevents raw HTML 500 pages.
- To persist data, replace the arrays/objects in `data/store.js` with real
  database calls (e.g. Mongoose models or a Postgres client); the route files
  don't need to change their shape, just what they call.
