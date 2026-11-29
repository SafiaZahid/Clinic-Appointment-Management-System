# City Care Clinic: Frontend (React + Vite)

Clinic Appointment Management System UI for the **Admin**, **Doctor** and **Patient** roles. It talks to the Express/MongoDB backend in `../server`.

## Setup

```bash
cd client
npm install
cp .env.example .env      # Windows: copy .env.example .env
npm run dev               # http://localhost:5173
```

Start the backend first (`cd server && npm install && npm run dev`, port 5000).

| Variable | Purpose | Default |
|---|---|---|
| `VITE_API_URL` | API base URL, must end with `/api` | `http://localhost:5000/api` |
| `VITE_CLINIC_NAME` | Name shown in header/footer | City Care Clinic |
| `VITE_CLINIC_PHONE` | Utility bar phone | +92 42 111 222 333 |
| `VITE_CLINIC_EMERGENCY` | Emergency number | 1122 |
| `VITE_DEMO_LOGINS` | Show demo login buttons | true |
| `VITE_IDLE_MINUTES` | Auto sign-out after this many idle minutes | 30 |

Server `.env`: set `CLIENT_URL=http://localhost:5173` for CORS. Build: `npm run build` (output in `dist/`).

## Credentials

- **Admin** (auto-created from the server `.env`): `ADMIN_EMAIL` / `ADMIN_PASSWORD`. Defaults: `admin@clinic.com` / `Admin@12345`.
- With `SEED_SAMPLE_DATA=true` the server also creates sample doctors (e.g. `dr.ahmed@clinic.com`) and patients (e.g. `ali@example.com`), all with password `Password@123`.
- **Demo buttons for judges:** the Sign in page has one-click *Admin / Doctor / Patient* buttons (`admin@clinic.com`, `dr.ahmed@clinic.com`, `ali@example.com`). The Doctor and Patient ones need `SEED_SAMPLE_DATA=true` in `server/.env` (restart the server once). Hide them with `VITE_DEMO_LOGINS=false`.
- Change the admin password and `JWT_SECRET` before deploying anywhere public.

## Test the full workflow

1. Log in as **admin** → *Manage Users* → **Add doctor**: Dr. Ahmed, Cardiologist, 5 years, with an email and password.
2. Log out. On the landing page click **Book Appointment**:
   steps 1 to 5 (patient info → problem and duration → doctor → date and time → review). At step 5 you are sent to **Register/Login**; your answers are kept, and you return to the review step.
   Register a new patient and confirm → **Thank you!** screen.
3. Log in as **Dr. Ahmed** → *Appointment Requests* → **Approve**. (Also try search by patient name, status tabs, the details modal and writing a consultation record.)
4. Log in as the **patient** → *My Appointments*: status is **Approved**. Pending appointments can be cancelled; approved ones cannot.
5. Log in as **admin** → *All Appointments* and *Dashboard*: you see every appointment and the updated stats.

Extras: doctor leave and working hours (*Schedule & Leave*), patient health profile and medical records with printable prescriptions, notifications bell, light/dark toggle (top bar).

## Notes

- Guests browse doctors through the read-only `/api/public/doctors*` routes (no email/phone exposed); logged-in users use `/api/doctors*`. The server in `server.zip` includes these.
- The login token lives in `sessionStorage`: closing the browser/tab signs you out, and an idle timeout (default 30 min) signs you out too. The unsent booking draft is also in `sessionStorage`.
- A booking is always for the signed-in patient (name, gender and age come from the account).
- Fonts load from Google Fonts; the UI falls back to system fonts if offline.

## Deploy (Vercel for the client, Render for the API)

1. **API first** (Render, Railway or similar): root directory `server`, build `npm install`, start `npm start`. Environment variables: `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL` (the Vercel URL, comma-separate several), `ADMIN_*`, `SEED_SAMPLE_DATA=true` (for demo logins). In MongoDB Atlas → Network Access, allow `0.0.0.0/0`. Check `https://YOUR-API/api/health`.
2. **Client on Vercel**: import the repo, set *Root Directory* to `client`, framework *Vite*. Add the env var `VITE_API_URL=https://YOUR-API/api` (must end with `/api`) and the `VITE_CLINIC_*` ones, then deploy. `vercel.json` makes page refreshes work on routes like `/patient/appointments`.
3. Put the Vercel URL into the API's `CLIENT_URL` and redeploy the API (CORS).
4. Vite reads env vars at build time: after changing `VITE_*` on Vercel, redeploy.
5. Before going public: new `JWT_SECRET`, a strong admin password, and hide demo buttons with `VITE_DEMO_LOGINS=false`.
