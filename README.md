# Royal Spice — Full-stack demo

This package keeps the supplied React/Vite frontend and adds a Node/Express + MySQL backend.

## 1. Requirements
- Node.js 18+ (20 LTS recommended)
- MySQL 8+

## 2. Create the database
1. Open MySQL Workbench.
2. Run `database/royal_spice.sql`.
3. Copy `backend/.env.example` to `backend/.env` and enter your local MySQL password. Change both seed passwords and `JWT_SECRET`.

## 3. Start backend
```bash
cd backend
npm install
npm run seed
npm run dev
```
Backend: `http://localhost:5000` and health check `http://localhost:5000/api/health`.

## 4. Start frontend
In another terminal at the project root:
```bash
npm install
```
Copy `.env.example` to `.env` and keep `VITE_API_URL=http://localhost:5000/api`, then:
```bash
npm run dev
```

## Login paths
- Customer: `/login` and `/register`
- Admin: `/admin/login`
- Super admin: `/super-admin/login`
- Delivery: `/delivery/login`

Seed account emails/passwords are configured in `backend/.env` (defaults in `.env.example`). Change them before use. User self-registration always creates the `user` role; staff roles are not selectable by public users.

## Included backend features
- Hashed-password registration/login, JWT authentication and role checks
- MySQL persistence for users, orders, order items, attendance and GPS samples
- COD order records and a clearly labelled simulated UPI success flow (no real payment gateway or money transfer)
- Admin order queue and kitchen status transitions; sales/order metrics
- Customer order tracking with periodic status/GPS refresh
- Delivery staff GPS sample endpoint; super-admin-only recent delivery summary and approximate distance between received GPS samples
- Daily attendance entry and super-admin-only attendance report

## Important demo limitations
- Demo UPI is simulated only. It does not collect money and must not be presented as a real payment gateway.
- GPS tracking requires delivery staff to be signed in and explicitly share location from a browser with location permission. Distance is an approximate sum between received GPS samples, not a road-route distance. It is only as accurate as the sample frequency and GPS signal.
- Attendance currently records a daily check-in; it is not biometric face recognition. A genuine face-recognition attendance system requires consent, secure image/biometric processing and additional safeguards.
- The frontend order cart uses the existing menu data. A server-side menu catalogue, stock management, real-time socket notifications, delivery assignment UI, staff account creation UI, and route-map rendering are not included in this first integration.
- Use HTTPS, secure secrets, backups, rate limiting, validation and a real payment provider before any production deployment.

## Latest update (cart popup, live tracking, toaster)
- Navbar cart icon opens a cart popup with real checkout steps: Cart > Delivery details > Payment (COD, UPI, Card, Net Banking, all simulated) > Order confirmed. Adding food only adds to the navbar cart.
- Toaster alerts across website, admin, super admin and delivery dashboards. Customers get live alerts when admin accepts / prepares / dispatches and when a delivery partner is assigned.
- Delivery login needs name + mobile number + email + password. Run `npm run seed` again (backend) so the seeded delivery user gets `DELIVERY_PHONE` (default 9876543210). New delivery staff must be created with a mobile number (Manage Staff).
- Delivery dashboard: GPS (real or Demo GPS) can be on for ONE order at a time. Mark it delivered to unlock the next order.
- Super Admin > Delivery Tracking: live map (Street / Satellite), moving bike, trail, delivery person + customer details. Customers see the same live map on Track Order.
- Demo GPS uses the public OSRM road service when reachable, otherwise a straight line.
