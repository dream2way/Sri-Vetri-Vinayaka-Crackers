# Sri-Vetri-Vinayaka-Crackers

E-Commerce & Bulk Enquiry platform for **Sri Vetri Vinayaka Crackers** (Sivakasi), built with Next.js 16 (App Router), TypeScript, Tailwind CSS v4, Radix UI, Zustand, Recharts, **Cloud Firestore**, **Firebase Storage**, and **Firebase App Hosting**.

## Features

- **Storefront**: Homepage with Admin-controlled Special Offer banner, Category showcase, Product Catalogue (`/shop`) with search, SKU/category/PESO/price filters, Product Details with bulk tier pricing & reviews, Cart, Checkout (Razorpay & COD), and printable GST Tax Invoices.
- **Hybrid Bulk Enquiry**: Bulk Enquiry List (`/enquiry`) with live WhatsApp (`wa.me`) message preview and Contact Form (`/contact`) persisted to Cloud Firestore.
- **Customer Portal**: Registration, Sign In, Saved Lists, Wishlist, Delivery Addresses, and Order tracking (`/account`).
- **Admin Console (`/admin`)**: Dashboard analytics, Product CRUD with Firebase Storage image upload (`/api/upload`), Order fulfillment & tracking, Enquiry queue, Category & Coupon management, Homepage Special Offer toggle, Customer directory, and Showroom settings.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and set `AUTH_SECRET`, `FIREBASE_SERVICE_ACCOUNT_JSON` (or configure Google Application Default Credentials), and Razorpay keys.
3. Enable **Cloud Firestore** and **Firebase Storage** in your Firebase project (`sri-vetri-vinayaka-crackers`).
4. Start the development server:
   ```bash
   npm run dev
   ```

## Firebase App Hosting Secrets (Production)

Before rolling out on Firebase App Hosting, set the secrets referenced in `apphosting.yaml`:

```bash
firebase apphosting:secrets:set AUTH_SECRET
firebase apphosting:secrets:set ADMIN_INITIAL_PASSWORD
firebase apphosting:secrets:set RAZORPAY_KEY_ID
firebase apphosting:secrets:set RAZORPAY_KEY_SECRET
firebase apphosting:secrets:set RAZORPAY_WEBHOOK_SECRET
```

Deploy Firestore and Storage security rules:

```bash
firebase deploy --only firestore:rules,storage
```
