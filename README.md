# Farmers Own Market

**Farmers Own Market** is a full-stack direct farm-to-consumer web marketplace built to connect local Indian farmers directly with buyers without middlemen. Farmers can manage fresh produce listings with crop photos and transparent INR (`₹/kg`) pricing, while customers can browse harvests, pay securely via UPI/Cards/COD, and track deliveries in real time.

---

## Key Features

### Customer Experience
- **Fresh Produce Marketplace (`/`):** Search crops or farms, filter by category (`Vegetables`, `Fruits`, `Grains`, `Dairy`) and `Organic Only`, pick quantities in `0.5 kg` increments with live full item pricing, and inspect verified farm details in the **Farmer Profile Modal**.
- **Harvest Basket & Secure Checkout (`/checkout`):** Slide-over cart drawer leading to a full checkout page showing delivery address, itemized full-price summary, and an explicit payment confirmation modal before processing.
- **Payment Methods Vault (`/payment-methods`):** Save and manage **UPI IDs**, **Debit Cards**, and **Credit Cards** (sandbox gateway tokenization with Luhn/expiry/CVV checks — **raw card numbers, CVV, and UPI PINs are never stored**).
- **UPI QR & UTR Verification:** Displays a scannable PhonePe/UPI QR code, `upi://pay` app links, and requires a 12-digit UTR reference for Farmer/Admin verification (preventing unpaid orders from being self-marked as paid).
- **Order Tracking & Receipts (`/orders`):** Visual 4-step delivery progress bar (`Order Placed` -> `Packed` -> `Out for Delivery` -> `Delivered`), payment status badges, and printable/downloadable receipts with Transaction ID, Date, and Time.

### Farmer Dashboard (`/farmer`)
- **Crop Inventory CRUD:** Add, edit, and delete produce listings (`Name`, `Category`, `Price per kg`, `Stock kg`, `Harvest Date`, `Organic` flag, `Description`) with **local crop photo upload** (`JPG`, `PNG`, `WEBP`, `GIF` up to 5 MB) or image URL + live preview.
- **Incoming Order Fulfillment:** Update delivery stages across the 4-step workflow and confirm or decline pending UPI payments using the customer's submitted 12-digit UTR.

### Admin Control Center (`/admin`)
- **Platform Overview:** Live metrics for total users, verified/pending farmers, total orders, and direct farm GMV.
- **Farmer Verification & Order Oversight:** Approve or revoke farmer verification badges and monitor or verify platform-wide orders.

### Authentication (`/login`, `/register`)
- Supports **Username / Email** login, **Show/Hide Password**, **Remember Me** (`localStorage` vs. `sessionStorage`), **Forgot Password** verification reset, and registration with duplicate username/email prevention and `bcryptjs` password hashing.
- Includes **1-Click Demo Login** buttons on `/login` for instant testing of **Customer**, **Farmer**, and **Admin** roles.

---

## Tech Stack

- **Frontend:** React (`^19.0.0`), Vite (`^6.1.0`), Tailwind CSS (`^4.0.6`), React Router (`^7.1.5`), Lucide Icons (`^0.475.0`), `qrcode` (`^1.5.4`)
- **Backend:** Node.js, Express.js (`^4.21.2`), JSON Web Tokens (`jsonwebtoken` `^9.0.2`), `bcryptjs` (`^2.4.3`), `cors`, `dotenv`
- **Database:** SQLite via `better-sqlite3` (`^13.2.0`) stored locally at `server/database.db` (auto-initialized and auto-seeded on first run)
- **Dev Tooling:** `concurrently` (`^9.1.2`) and `node --watch`

---

## Project Structure

```text
Farmers-Own-Market/
├── package.json                 # Root scripts (dev, start, install:all, build)
├── client/                      # React + Vite + Tailwind frontend
│   ├── index.html
│   ├── vite.config.js           # Proxies /api and /uploads to localhost:5000
│   ├── public/phonepe-qr.jpg    # UPI QR code asset
│   └── src/
│       ├── api.js               # API helper, INR/date/time formatters, catalog sync
│       ├── App.jsx              # Routes & app shell
│       ├── components/          # Navbar, CartDrawer, PaymentMethodForm, UpiPaymentPanel, etc.
│       ├── context/             # AuthContext, CartContext, ToastContext
│       ├── pages/               # Marketplace, Login, Register, Checkout, PaymentMethods, MyOrders, FarmerDashboard, AdminPanel
│       └── utils/               # Client-side card Luhn, expiry, CVV, and UPI validation
└── server/                      # Express + SQLite backend
    └── src/
        ├── index.js             # Express entry point & /uploads static server
        ├── db.js                # SQLite schema & safe migrations
        ├── seed.js              # Auto-seeds sample farmers, crops, orders & demo payment methods
        ├── constants.js         # Domain enums (categories, order statuses, payment methods)
        ├── middleware/auth.js   # JWT verification & role guards
        ├── routes/              # auth, products, farmers, orders, payments, admin
        └── services/            # paymentValidation & sandbox paymentGateway
```

---

## Setup Instructions

### Prerequisites
- **Node.js** `v18+` (tested with Node.js `v26.13.1` and `npm 11.20.0`)

### 1. Clone the Repository
```bash
git clone https://github.com/AravindKV12/Farmers-Own-Market.git
cd Farmers-Own-Market
```

### 2. Install Dependencies
Install dependencies for the root workspace, `/server`, and `/client`:
```bash
npm run install:all
```
> **Windows PowerShell note:** If PowerShell script execution policy blocks `npm.ps1`, run `npm.cmd run install:all` (or use Command Prompt).

### 3. Start the Application (Development)
Run both the Express API (`http://localhost:5000`) and Vite React app (`http://localhost:5173`) concurrently:
```bash
npm run dev
```
*(Or `npm.cmd run dev` in PowerShell.)*

On first startup, the server automatically creates `server/database.db` and seeds sample data.

### 4. Production Build (Optional)
```bash
npm run build
```
To run the built preview alongside the API server:
```bash
npm start
```

---

## Seeded Demo Data & Accounts

Use the **1-Click Demo Login** buttons on `/login`, or log in manually using the seeded usernames/emails (demo password: `demo123`):

| Role | Name | Username | Email |
| --- | --- | --- | --- |
| **Customer** | Ananya Sharma | `ananya` | `ananya@example.com` |
| **Farmer (Verified)** | Ramesh Gowda | `ramesh` | `ramesh@greenvalley.in` |
| **Farmer (Verified)** | Lakshmi Narayanan | `lakshmi` | `lakshmi@sunharvest.in` |
| **Farmer (Pending)** | Vikram Deshmukh | `vikram` | `vikram@deccanorganics.in` |
| **Admin** | Priya Menon | `admin` | `admin@farmersmarket.in` |

- **Seeded Catalog:** 12 produce items across Vegetables, Fruits, Grains, and Dairy priced in INR (`₹/kg`).
- **Seeded Orders:** 2 sample orders (`Packed` and `Out for Delivery`) with receipts and 2 tokenized demo payment methods (`ananya@okhdfcbank` and `Visa Debit •••• 4242`).

---

## API Overview

- `GET /api/health` — Server health check
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/demo-login`, `POST /api/auth/forgot-password`, `GET /api/auth/me`
- `GET /api/products`, `POST /api/products`, `PUT /api/products/:id`, `DELETE /api/products/:id`, `POST /api/products/upload-image`
- `GET /api/farmers/:id` — Public farm profile and listed produce
- `GET /api/orders/my`, `GET /api/orders/farmer`, `PATCH /api/orders/:id/status`
- `GET /api/payments/methods`, `POST /api/payments/methods`, `PATCH /api/payments/methods/:id/default`, `DELETE /api/payments/methods/:id`
- `POST /api/payments/checkout`, `POST /api/payments/:transactionId/submit-utr`, `POST /api/payments/:transactionId/verify`, `GET /api/payments/:transactionId/receipt`
- `GET /api/admin/overview`, `PATCH /api/admin/farmers/:id/verify`

---

## Note on Sandbox Payments
All card and UPI gateway flows run in **Sandbox Test Mode** locally — no live payment gateway keys or real-money charges are executed.

## Team
- **Aravind K V** (`1CR24IS027`)
- **Yashwanth** (`1CR24IS193`)
- **Guidance:** Asst. Prof. Poornima Manjunath · Department of ISE, CMRIT Bengaluru
