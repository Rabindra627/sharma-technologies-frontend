# Sharma Technologies Employee App

Flutter Android employee self-service client for the existing Sharma Technologies
API. It supports employee sign-in, an employee profile, QR attendance check-in
and check-out, and monthly attendance history. It does not connect to MongoDB
directly.

## Requirements

- Flutter SDK and Android SDK
- The Next.js backend deployed or running locally
- An active employee record linked to the employee's user account by `userId`
  or matching email

If this folder was created without the Flutter SDK, generate its Android platform
files once from this directory:

```powershell
flutter create --org com.sharmatechnologies --project-name sharma_employee_app --platforms android .
```

Then add these permissions inside the generated
`android/app/src/main/AndroidManifest.xml`, before the `<application>` element:

```xml
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
```

For local HTTP testing only, add the following
`android/app/src/debug/AndroidManifest.xml`. Do not enable cleartext traffic in
the release manifest:

```xml
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application android:usesCleartextTraffic="true" />
</manifest>
```

Fetch dependencies and run the app with the backend origin:

```powershell
flutter pub get
flutter run --dart-define=API_BASE_URL=https://your-backend.example.com
```

For the Android emulator and a backend running on the development computer, use
`http://10.0.2.2:3000` as `API_BASE_URL`. Physical devices need a reachable
development host; production deployments must use HTTPS.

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
- `GET|POST /api/auth/payroll-attendance/attendance/scan` — existing QR status
  and attendance submission endpoints
- `POST /api/auth/logout` — existing logout endpoint

The app sends the backend's existing JWT as an HTTP cookie and stores it with
Android encrypted storage. The new self-service endpoints only return data for
the employee linked to the authenticated user. Run
`npm run migrate:attendance` after deploying schema changes and ensure MongoDB
supports transactions for QR attendance.
