# Clinic Appointment Management System – Server

Express + MongoDB (Mongoose) REST API with JWT authentication and role-based access for three roles: **Admin**, **Doctor**, **Patient**.

## Setup

```bash
cd server
npm install
cp .env.example .env     # then edit values
npm run dev              # or: npm start
```

Requires Node 18+ and a running MongoDB (local or Atlas).

On startup the server connects to MongoDB, creates the default admin if no admin exists, and (optionally) inserts sample data.

## Environment variables

| Variable | Description | Default / example |
|---|---|---|
| `PORT` | API port | `5000` |
| `MONGO_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/clinic_appointments` |
| `JWT_SECRET` | Secret used to sign tokens (**required**) | long random string |
| `JWT_EXPIRES_IN` | Token lifetime | `7d` |
| `CLIENT_URL` | Allowed CORS origin(s), comma-separated | `http://localhost:5173` |
| `CLINIC_TIMEZONE` | IANA timezone used to decide whether a slot is in the past | `Asia/Karachi` |
| `CLINIC_OPEN_TIME` / `CLINIC_CLOSE_TIME` | Default booking hours when a doctor has not set availability | `09:00` / `17:00` |
| `SLOT_MINUTES` | Slot length; booking times must fall on these marks (prevents overlapping 10:00 / 10:10 requests) | `30` |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Default admin created if none exists | `Clinic Admin` / `admin@clinic.com` / `Admin@12345` |
| `SEED_SAMPLE_DATA` | `true` inserts sample doctors, patients, appointments | `false` |

## Seeded credentials

- **Admin:** `admin@clinic.com` / `Admin@12345` (or whatever you set in `.env`)
- With `SEED_SAMPLE_DATA=true` (or `npm run seed`), all sample users share the password `Password@123`:
  - Doctors: `dr.ahmed@clinic.com` (Cardiologist, 5 yrs), `dr.sara@clinic.com`, `dr.bilal@clinic.com`, `dr.ayesha@clinic.com`
  - Patients: `ali@example.com`, `fatima@example.com`, `usman@example.com`

Seeding is idempotent and never duplicates users. Change the admin password before any real deployment.

## Project structure

```
server/
  src/
    server.js              app + startup
    config/db.js           MongoDB connection
    models/                User, Appointment, DoctorAvailability
    middleware/            auth.js (JWT + roles), errorHandler.js
    controllers/           auth, doctor, appointment, admin
    routes/                auth, doctor, appointment, admin
    utils/                 seed.js, helpers.js, dateTime.js, generateToken.js
```

## Authentication

Send the token from login/register on every protected request:

```
Authorization: Bearer <token>
```

Deactivated users cannot log in, and existing tokens stop working immediately (the user is re-checked on every request). Passwords are hashed with bcryptjs and never returned.

## API

All responses are JSON with `success: true|false`. Errors return `{ success: false, message, errors? }`.

### Public
| Method | Endpoint | Notes |
|---|---|---|
| POST | `/api/auth/register` | `name, email, password` – always creates a **patient** |
| POST | `/api/auth/login` | `email, password` → `{ token, user }` |

### Public, read-only (for the guided booking flow before login)
| Method | Endpoint | Notes |
|---|---|---|
| GET | `/api/public/doctors` | Same as `/api/doctors` but without email/phone. Query: `search`, `specialization` |
| GET | `/api/public/doctors/:id` | Doctor profile, availability, upcoming leaves, `nextAvailable` |
| GET | `/api/public/doctors/:id/slots?date=YYYY-MM-DD` | Bookable slots for that day |

Booking itself (`POST /api/appointments`) still requires a logged-in patient.

### Authenticated (any role)
| Method | Endpoint | Notes |
|---|---|---|
| GET | `/api/auth/me` | Current user |
| GET | `/api/doctors` | Active doctors. Query: `search` (name/specialization), `specialization` |
| GET | `/api/doctors/:id` | Doctor details + availability (if set) |
| GET | `/api/doctors/:id/slots?date=YYYY-MM-DD` | Bookable slots only: within working hours, not already approved, and not in the past (at 2 PM today, the 9 AM slot is not offered). Doctor on leave (deactivated) returns 404 |

### Patient
| Method | Endpoint | Notes |
|---|---|---|
| POST | `/api/appointments` | `doctor, appointmentDate (YYYY-MM-DD), appointmentTime (HH:MM), reason` |
| GET | `/api/appointments/my` | Own appointments, doctor populated. Optional `?status=` |
| PATCH | `/api/appointments/:id/cancel` | Only own + `pending` |

### Doctor
| Method | Endpoint | Notes |
|---|---|---|
| GET | `/api/appointments/doctor` | Assigned appointments, patient populated. Query: `search` (patient name), `status` |
| GET | `/api/appointments/doctor/stats` | Total + per-status counts for dashboard cards |
| PATCH | `/api/appointments/:id/status` | `{ "status": "approved" \| "rejected" }`, assigned doctor only (others get `403`) |
| GET / PUT | `/api/doctors/me/availability` | Bonus: `availableDays[], startTime, endTime` |
| POST | `/api/doctors/me/leaves` | Leave (chutti): `{ fromDate, toDate, reason? }`. Account stays active; no bookings on those days. Pending requests in the range are auto-rejected; approved ones are kept and counted in `approvedInRange` |
| GET | `/api/doctors/me/leaves` | Current and upcoming leaves |
| DELETE | `/api/doctors/me/leaves/:leaveId` | Cancel a leave (come back early) |

### Admin
| Method | Endpoint | Notes |
|---|---|---|
| GET | `/api/admin/users` | All users. Optional `?role=` and `?search=` |
| POST | `/api/admin/doctors` | `name, email, password, specialization, experience` |
| DELETE | `/api/admin/users/:id` | Doctors/patients only; also removes their appointments |
| PATCH | `/api/admin/users/:id/status` | `{ "isActive": true \| false }` (admins are protected) |
| GET | `/api/admin/appointments` | All appointments, patient + doctor populated. Optional `?status=` |
| GET | `/api/admin/stats` | `totalPatients, totalDoctors, totalAppointments, appointmentsByStatus` |

### Medical records (bonus)
Consultation notes + prescription per appointment. **Doctors write, patients read.**

| Method | Endpoint | Who | Notes |
|---|---|---|---|
| POST | `/api/records` | Doctor | `{ appointment, diagnosis?, notes?, medicines?[{name,dosage,frequency,duration,instructions}], tests?[{name,instructions,result}], followUpDate? }`. Only for your own **approved** appointment, one record per appointment |
| PATCH | `/api/records/:id` | Doctor (author) | Send only the fields to change, e.g. add a test `result` later |
| GET | `/api/records/my` | Patient | Own full history, newest first |
| GET | `/api/records/patient/:patientId` | Doctor | Only for patients with an approved appointment with you |
| GET | `/api/records/:id` | Patient (owner) or author doctor | Everyone else gets `403` |

Privacy decisions: admins can **not** read medical records (they manage accounts, not health data). Deleting a patient deletes their records; deleting a doctor keeps the records (the doctor's name is stored on each record).

### Profiles, prescription print, notifications (bonus)

| Method | Endpoint | Who | Notes |
|---|---|---|---|
| PATCH | `/api/auth/me` | Any | Edit your own profile. **Patient:** `name, phone, profileImage, dateOfBirth, gender (male/female/other), bloodGroup, allergies[], chronicConditions[], emergencyContact{name,phone}`. **Doctor:** `name, phone, profileImage, bio, qualifications[], languages[], consultationFee`. Send `""` to clear an optional field. Role, email, specialization and experience cannot be changed here |
| GET | `/api/doctors/:id` | Any | Now also returns the doctor's profile fields and `nextAvailable: { date, time }` (earliest bookable slot in the next 14 days, or `null`) |
| GET | `/api/records/:id/prescription` | Patient (owner) / author doctor | Printable HTML prescription with a "Print / Save as PDF" button. Fetch it with the auth header and show it in an iframe or new window (`iframe.srcdoc = html`). Clinic name/address/phone come from `CLINIC_NAME`, `CLINIC_ADDRESS`, `CLINIC_PHONE` |
| GET | `/api/notifications` | Any | `?unread=true` optional. Returns `unreadCount` and the latest 50 |
| PATCH | `/api/notifications/:id/read` / `/read-all` | Any | Mark as read |

- **Allergy safety net:** doctors see the patient's allergies and chronic conditions on `GET /api/appointments/doctor`. When a record is saved or updated, the response includes `allergyWarnings[]` if a prescribed medicine name matches a recorded allergy. It is a simple text match (generic vs brand names are not resolved) and only warns, it never blocks.
- **Notifications are created when:** a patient books or cancels (doctor is told), a doctor approves or rejects (patient is told), a doctor's leave or deactivation auto-rejects pending requests (affected patients are told), and a record is added (patient is told). **Reminders** (appointment today/tomorrow, follow-up due within 2 days) are created the first time a patient opens their notifications, once each, so no background job is needed.
- Sample data includes health profiles for the patients (Ali has a Penicillin allergy, handy for testing the warning) and bio/qualifications/fees for the doctors.

## Business rules enforced

- Only logged-in `patient` users can book; doctor/admin get `403`.
- No bookings in the past (date + time are read in `CLINIC_TIMEZONE`, so it works the same wherever the server runs).
- Bookings are only accepted during working hours: the doctor's own availability if set, otherwise the clinic default (`CLINIC_OPEN_TIME`–`CLINIC_CLOSE_TIME`). A 4:00 AM request is rejected with a message pointing to the clinic for emergencies.
- A patient cannot hold two pending/approved appointments with the same doctor at the same date and time (`409`).
- A slot already **approved** for a doctor cannot be booked again (`409`); a partial unique index also guards against races, and approving a clashing request is rejected.
- If a doctor has set availability, bookings must fall on an available day within their hours.
- Patients see only their own appointments and can cancel only their own **pending** ones.
- Doctors see only appointments assigned to them; approving/rejecting another doctor's appointment returns `403`. Only `pending` appointments can be approved/rejected.
- A doctor cannot approve an appointment whose date/time has already passed (`409`); rejecting it is still allowed.
- Deactivating a doctor automatically rejects all of their pending appointments. Their approved ones are kept, and the doctor is hidden from search and cannot be booked. Reactivating does not restore rejected requests.
- `GET /api/appointments/my` includes `doctor.isActive` so the UI can show an "unavailable" badge.
- Doctor leave: booking on a leave date returns `409`, the slots endpoint returns `slots: []` with `onLeave: true`, and `GET /api/doctors/:id` includes `upcomingLeaves`. Leave dates cannot start in the past or overlap another leave.
- Admin accounts cannot be deleted or deactivated via the API.

## Quick test (instructor scenario)

1. `POST /api/auth/login` as admin → `POST /api/admin/doctors` (Dr. Ahmed, Cardiologist, 5).
2. Register a patient → `GET /api/doctors?search=ahmed` → `POST /api/appointments`.
3. Login as Dr. Ahmed → `GET /api/appointments/doctor` → `PATCH /api/appointments/:id/status` with `approved`.
4. Patient → `GET /api/appointments/my` shows `approved`.
5. Admin → `GET /api/admin/appointments` and `GET /api/admin/users`.

## Known limitations (not implemented)

- **No automated tests** and no pagination on list endpoints (`/admin/users`, `/admin/appointments`, etc.).
- **No rate limiting or `helmet`** (login can be brute-forced). Add `express-rate-limit` and `helmet` before a public deployment.
- **Any HH:MM time is bookable** (no fixed slot grid), so 09:00 and 09:05 are different slots. A 30-minute slot grid would be a good next step.
- **Approved appointments cannot be cancelled** by anyone (per the brief), and there is no "completed" status, so past approved appointments stay `approved`.
- **Deleting a user hard-deletes their appointments** (no audit trail, not transactional). Prefer deactivating over deleting.
- Deactivating a patient does not reject their pending appointments.
- No password change / reset or profile-edit endpoints.
- Passwords only need 6+ characters.

## Notes

- Dates are stored as midnight UTC of the chosen calendar day; the "past" check converts date + time using `CLINIC_TIMEZONE`.
- Times are 24-hour `HH:MM` strings.

## Deploy on Vercel (serverless)

`api/index.js` wraps the Express app (`src/app.js`) as a Vercel function and `vercel.json` sends every path to it. Locally nothing changes (`npm run dev`).

1. New Vercel project, import the repo, **Root Directory = `server`**, Framework = Other.
2. Environment variables: `MONGO_URI`, `JWT_SECRET` (32+ chars), `CLIENT_URL` (the client's Vercel URL; comma-separate several), `ADMIN_NAME/EMAIL/PASSWORD`, `SEED_SAMPLE_DATA=true` (optional, for demo accounts), `CLINIC_*`.
3. Atlas → Network Access → allow `0.0.0.0/0` (Vercel has no fixed IP).
4. Deploy, then open `https://YOUR-API.vercel.app/api/health`.
5. In the client project set `VITE_API_URL=https://YOUR-API.vercel.app/api` and redeploy it.

Notes: a cold start connects to MongoDB (about 1 to 3 s on the first request); no background jobs are used, so nothing else is needed.
