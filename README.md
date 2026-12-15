This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

Create a local environment file:

```bash
cp .env.example .env.local
```

Set `MONGODB_URI` and `JWT_SECRET` before using authentication or database-backed
features. Set a separate long random `ATTENDANCE_QR_SECRET` for signed attendance
QR codes. Cloudinary and email settings are required only for uploads and contact
email delivery.

## QR Attendance

The Payroll & Attendance dashboard displays a rotating signed QR code. Employees
sign in at `/attendance/check-in`, where the server validates their account,
device, network, location, QR expiry, and replay protection before recording a
timestamped check-in or check-out.

Each company is stored as an organization tenant. Employees, attendance records,
payroll records, QR sessions, policies, and audit events are isolated by
`organizationId`. Assign the company in User Management or the profile before
creating employees or generating a QR code.

Run the database migration after deploying schema changes:

```bash
npm run migrate:attendance
```

The attendance scan endpoint requires MongoDB transactions, so use a replica set
or managed MongoDB deployment that supports transactions.

## Android Employee App

The Flutter employee self-service app is in
[`mobile/sharma_employee_app`](./mobile/sharma_employee_app/README.md). It uses
the existing API for sign-in and QR attendance and the employee-scoped API for
profile and attendance history. The Android app never connects directly to
MongoDB.

## Monthly Payroll

HR assigns monthly salary amounts with an effective month. Starting on the 21st
of each month, the daily Vercel Cron job generates or refreshes current-month
drafts using attendance through the current date and the organization's
attendance-policy time zone (UTC if none is set). Configure a long random
`CRON_SECRET` in the deployment environment; the job calls
`/api/cron/payroll` at 12:00 UTC. HR can also run the calculation from the
Payroll dashboard after the 21st.

Payroll is prorated as monthly base salary divided by the calendar month's
Monday-Friday workdays, multiplied by payable days to date. Present, remote, and
leave count as one payable day; half-day counts as 0.5; absent and unrecorded
weekdays count as zero. Weekends are excluded. There is no holiday calendar or
tax/benefit deduction calculation in this workflow.

HR reviews drafts and submits them to Finance. Finance can approve or return a
draft for correction, then mark approved payroll as paid. Approved and paid
records have a printable payslip that can be saved as PDF from the browser; slips
are available only to HR, Finance, and administrators.

## Finance Management

Finance Management is available to administrators and users assigned the Finance
dashboard role. It provides country-separated NPR/INR invoices and bills, journal
entries and period close, bank transaction recording and reconciliation, budgets,
manual compliance reminders, reports, and an audit log.

No third-party payment gateway is used. Finance staff record customer receipts
and vendor payments against a bank or cash account, then reconcile the resulting
transaction. Bank connections remain manual, and tax
deadlines/calculations must be entered and verified by Finance staff. MongoDB
must support transactions for payment recording workflows. Invoice and bank
records are not automatically posted to the general ledger; financial
statements and trial balances include posted journals only.

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.js`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
