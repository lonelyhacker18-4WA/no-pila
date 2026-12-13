# Baranggay No-Pila

Laravel 13 backs the resident app, single-window ticket queue, staff desk, admin dashboard, and separate public queue screens. The resident home screen opens at `/`.

## Run locally

```powershell
cd C:\xampp\htdocs\barangay-no-pila
composer install
npm install
php artisan migrate
npm run build
php artisan serve --host=127.0.0.1 --port=8000
```

Open `http://127.0.0.1:8000/` for the resident app, `http://127.0.0.1:8000/queue` for the public board, or `http://127.0.0.1:8000/queue/priority` for the priority screen. The home screen is visible without signing in; its navigation and service actions prompt for sign-in. New residents create an account and then sign in. Keep the Artisan server running. For live front end edits, run `npm run dev` in another terminal. Apache should serve the `public` directory rather than the project root.

## Accounts and admin

The initial admin account is provisioned locally using the email and password supplied by the project owner. No admin password is stored in source control. For a fresh database, create an admin with a hidden password prompt:

```powershell
php artisan no-pila:create-admin admin@example.com
```

Sign in from the resident app's **Account** tab. Registration collects full name, email, birth date, phone number, and password. Age is calculated from birth date; sign-in uses email and password. The Account profile shows these details and lets existing users complete or correct their name, birth date, and phone number.

Admin accounts see **Open admin dashboard** and **Open staff queue desk**. The admin dashboard has separate **Residents** and **Staff** sections, each with its own account creation form and search by name, age, phone number, or email. When creating an account, the admin sets and confirms its password; the password is stored as a hash and is never shown in account responses. Admins can edit, deactivate, and reactivate accounts in either section. Deactivation removes access while preserving ticket and action history. The dashboard also provides appointment settings, summary counts, and ticket, application, and action history.

## Ticket rules

- An account may hold one active ticket. It may create at most three tickets per local day; cancellations still count toward that limit. Staff can issue an on-site guest ticket without an account.
- Online appointments are limited to two morning and two afternoon slots per open date. Admin can configure working days, session hours, and the late check-in grace period. The initial settings are Monday–Friday, 08:00–12:00 and 13:00–17:00, with 15 minutes after session end for check-in. Booking closes when a session begins.
- An appointment ticket shows its number, date, and session. Staff verify the number and date when the resident arrives. A checked-in appointment enters the priority line. An unchecked appointment becomes a no-show after its session and grace period.
- Staff issue on-site regular or confirmed priority tickets. They can move a waiting regular ticket into priority. The original number remains in the action history.
- All priority tickets are served before regular tickets. Within each line, saved arrival order decides who is next. Only staff actions call, recall, skip, return, or complete a number. The public screens check for those changes every 10 seconds and show ticket numbers without resident names or priority reasons.
- Residents sign in before submitting a document form. Their Account screen shows their profile, current ticket number, appointment date, and submitted applications. Reference lookup has been removed. Staff confirm the original Purok Clearance in person and issue a ticket from the saved form.

## Checks

```powershell
php artisan test --compact
npx tsc --noEmit
npm run build
```

Signature images are stored on Laravel's private local disk and served only to active staff or admin users. The admin should set a record retention policy before real resident information is collected.
