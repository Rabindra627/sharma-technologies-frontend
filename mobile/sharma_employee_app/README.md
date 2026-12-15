# PeoplePulse

Flutter Android employee self-service app, powered by Sharma Technologies, for
the existing Sharma Technologies API. It supports employee sign-in, QR
attendance check-in and check-out, monthly
attendance history, approved salary slips, leave requests, employee profile and
photo updates, private document uploads, company-awarded certificates, and
salary bank account details. It does not connect to MongoDB directly.

## Requirements

- Flutter SDK and Android SDK
- The Next.js backend deployed or running locally
- An active employee record linked to the employee's user account by `userId`
  or matching email

The Android platform files are included. Camera and location permissions are
declared in the main manifest. Cleartext traffic is enabled only in the debug
manifest for local HTTP testing; release builds must use HTTPS.
The launcher uses the Sharma Technologies employee-app logo with adaptive icon
support and density-specific images for Android phones.

Fetch dependencies and run the app. It defaults to the deployed Sharma
Technologies backend:

```powershell
flutter pub get
flutter run
```

To use a different backend, override `API_BASE_URL` with its origin (scheme,
host, and optional port only). For an Android emulator and a backend running on
the development computer, use:

```powershell
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000
```

For a physical Android phone, `localhost` and `10.0.2.2` do not point to the
development computer. Either use the backend's deployed HTTPS origin, or put
the phone and computer on the same Wi-Fi and use the computer's LAN IP, for
example `http://192.168.1.20:3000`. The development server must accept LAN
connections and the computer firewall must allow its port. Local HTTP is only
enabled in debug builds; release builds must use HTTPS.

Build an installable release APK using the production backend default:

```powershell
flutter build apk --release
```

Rebuild and reinstall the APK after changing its backend URL; the URL is
compiled into the app.

The backend—not the phone—connects to MongoDB. Configure `MONGODB_URI` and
`JWT_SECRET` in the backend deployment environment, and ensure the database is
reachable from that backend. The signed-in user must also have an employee
profile linked to their account.

## Attendance behavior

The app scans the same `/attendance/check-in?token=...` QR code used by the web
attendance page and submits it to the existing signed-QR endpoint. The backend
remains authoritative for organization matching, device enrollment, network
policy, location policy, duplicate prevention, and attendance timestamps.
Camera permission is needed to scan. Location is requested only when company
attendance policy requires it; if it is unavailable, the server may reject the
attendance.

The first device may be enrolled by the existing attendance policy. Later scans
from a different device can be denied until an administrator updates the policy
or employee enrollment. Sign-out removes the session token from this device.

## API endpoints

- `POST /api/auth/login` — existing account authentication
- `GET /api/auth/employee` — signed-in employee's own profile
- `GET /api/auth/employee/attendance?month=YYYY-MM` — own attendance history
- `PATCH /api/auth/employee/profile` — update the employee's name and phone
- `GET /api/auth/employee/payroll` — own approved and paid salary slips
- `GET|POST /api/auth/employee/leave` — view and request leave
- `GET|POST /api/auth/employee/documents` — list and upload employee documents
- `DELETE /api/auth/employee/documents/:id` — remove an uploaded document
- `GET /api/auth/employee/certificates` — view company-awarded certificates
- `GET|PUT /api/auth/employee/bank-account` — view or update salary account
  details; account numbers are only returned as their last four digits
- `POST /api/auth/employees/:id/certificates` — award an employee certificate
  (requires employee-management access)
- `GET|POST /api/auth/payroll-attendance/attendance/scan` — existing QR status
  and attendance submission endpoints
- `POST /api/auth/logout` — existing logout endpoint

The app sends the backend's existing JWT as an HTTP cookie and stores it with
Android encrypted storage. The new self-service endpoints only return data for
the employee linked to the authenticated user. Run
`npm run migrate:attendance` after deploying schema changes and ensure MongoDB
supports transactions for QR attendance.

Employee documents are uploaded to Cloudinary as authenticated assets. Configure
the Cloudinary credentials in the backend deployment for profile photos and
document uploads. Only approved or paid payroll records are available in the
employee app; draft and review-only records are not exposed.
