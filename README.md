# Vesta — Lodge Management System

A web-based lodge management system for managing rooms, guests, active bookings, guest expenses, payments, checkout history, expiry-aware inventory (FEFO), operational hotel expenses, and financial reports.

## Features

- **Authentication:** Admin login powered by Passport Local, `bcrypt` (with pepper), and 12-hour JWT tokens protecting all API routes.
- **Dashboard:** Today's revenue and expenses KPIs, color-coded room status grid (`#F72E2B` red for booked, `#76DE7D` green for free, amber for maintenance), low-stock alerts, and near-expiry/expired highlights.
- **Rooms:** Create, update, delete, and view rooms with status indicators (`Available`, `Occupied`, `Maintenance`).
- **Active Bookings & Guest Folios:** Register new guests or pick existing guests, assign available rooms, move bookings between rooms, delete bookings safely (blocked if expenses or payments exist), and add persistent guest charges until checkout.
- **Payments & Checkout:** Single or split payments across `Cash`, `Credit Card`, `E-Sewa`, `Bank Transfer`, and `Khalti`. Checkout archives the stay, itemized expenses, and payment records into `GuestHistory` and marks the room `Available`.
- **Customer History:** Browse archived stays and click any row to view guest details, check-in/out times, expenses, and payments.
- **Inventory & Consumption Log:** Manage categories, products, and stock batches with optional expiry dates. Adding a matching product/category/batch/expiry merges quantities into the existing row. Stock deductions follow **FEFO (First-Expired, First-Out)** and log usage automatically; expired items (`days < 0`) highlight in red.
- **Hotel Expenses:** Add, edit, delete, and filter operational lodge expenses.
- **Reports:** Daily, Weekly, Monthly, and Yearly (Jan–Dec) views with revenue, expenses, net income, expense breakdown pie chart, payment method breakdown, and revenue vs. expenses bar chart.

## Tech Stack

- **Frontend:** React 18, Vite 6, Lucide React, Custom CSS
- **Backend:** Node.js, Express 5, `mysql2`, Passport.js (`passport-local`), `bcrypt`, `jsonwebtoken`, `cors`, `dotenv`
- **Database:** MySQL (11 tables auto-created on server startup)

## Project Structure

```text
LodgeManagementSystem/
├── Backend/
│   ├── controllers/        # Business logic & SQL queries
│   ├── Modules/            # Table creation scripts (auto-run on startup)
│   ├── routes/             # Express route definitions
│   ├── db.js               # MySQL connection pool & DB initialization
│   ├── jwt_auth.js         # JWT verification & token generation
│   ├── password.js         # Passport local strategy with bcrypt + pepper
│   ├── server.js           # Express app entry point
│   └── package.json
├── frontend/
│   ├── public/             # Logo & favicon assets
│   ├── src/
│   │   ├── components/     # Layout & Modal
│   │   ├── pages/          # 9 application pages
│   │   ├── api.js          # Fetch API wrapper with JWT header
│   │   ├── styles.css      # Global styling
│   │   └── utils.js        # Date & currency helpers
│   ├── vite.config.js      # Dev server & /api proxy config
│   └── package.json
└── vercel.json             # Optional Vercel multi-service config
```

## Environment Variables

Create `Backend/.env` with:

```env
PORT=3002
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_db_password
DB_NAME=Vesta
DB_SSL=false
ADMIN_USER=admin
ADMIN_PASSWORD=your_admin_password
PEPPER_STR=your_random_pepper_string
JWT_SECRET=your_random_jwt_secret
FRONTEND_URL=http://localhost:5173
```

*(Optional)* For the frontend, set `VITE_API_URL` if the API is not served at `/api`:

```env
VITE_API_URL=http://localhost:3002
```

## Getting Started

### 1. Start the Backend

```bash
cd Backend
npm install
node server.js
```

For auto-reload during development:

```bash
npx nodemon server.js
```

The server listens on `PORT` (use `3002` to match Vite's default `/api` proxy in `frontend/vite.config.js`) and automatically creates the `Vesta` database and all 11 tables on startup.

### 2. Start the Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` and log in using `ADMIN_USER` and `ADMIN_PASSWORD`.

### Production Build (Frontend)

```bash
cd frontend
npm run build
```

## Database Tables

Created automatically by `Backend/Modules/*.js`:

- `Guest`
- `Room`
- `activebooking`
- `GuestExpenses`
- `GuestPayment`
- `GuestHistory`
- `HotelExpenses`
- `category`
- `Products`
- `Inventory`
- `InventoryUsage`

## API Endpoints

All routes except `/login` require an `Authorization: Bearer <token>` header.

| Route | Purpose |
| --- | --- |
| `/login` | Admin authentication (returns JWT) |
| `/room` | Room CRUD |
| `/guest` | Guest records |
| `/activeBooking` | Create, view, update, and delete active bookings |
| `/guestExpenses` | Guest charges tied to an active booking |
| `/guestPayment` | Guest payment recording |
| `/checkout` | Archive booking to `GuestHistory` and free room |
| `/guesthistory` | Archived guest stays |
| `/hotelExpenses` | Operational lodge expenses |
| `/categories` | Inventory categories |
| `/products` | Inventory products |
| `/inventory` | Stock batch CRUD |
| `/deductProduct` | FEFO stock deduction |
| `/inventoryUses` | Consumption log history |

## Deployment Configuration

A `vercel.json` is included in the repository root to route `/api/*` requests to `Backend/server.js` and all other paths to the Vite `frontend/` build. Ensure `DB_SSL=true` when connecting to a TLS-required MySQL host.
