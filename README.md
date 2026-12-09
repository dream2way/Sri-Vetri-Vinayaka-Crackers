# Sri-Vetri-Vinayaka-Crackers

E-Commerce & Bulk Enquiry platform for **Sri Vetri Vinayaka Crackers** (Sivakasi), built with Next.js 16 (App Router), TypeScript, Tailwind CSS v4, Radix UI, Zustand, Recharts, and Prisma (SQLite).

## Features

- **Storefront**: Homepage with Admin-controlled Special Offer banner, Category showcase, Product Catalogue (`/shop`) with search, SKU/category/PESO/price filters, Product Details with bulk tier pricing & reviews, Cart, Checkout (Sandbox/Razorpay & COD), and printable GST Tax Invoices.
- **Hybrid Bulk Enquiry**: Bulk Enquiry List (`/enquiry`) with live WhatsApp (`wa.me`) message preview and Contact Form (`/contact`) persisted to the database.
- **Customer Portal**: Registration, Sign In, 2-step Password Recovery (`/forgot-password`), Saved Lists, Wishlist, Delivery Addresses, and Order tracking (`/account`).
- **Admin Console (`/admin`)**: Dashboard analytics, Product CRUD with image upload (`/api/upload`), Order fulfillment & tracking, Enquiry queue, Category & Coupon management, Homepage Special Offer toggle, Customer directory, and Showroom settings.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and update `AUTH_SECRET` (and optional Razorpay keys).
3. Sync the SQLite database & generate Prisma client:
   ```bash
   npx prisma db push
   npx prisma generate
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
