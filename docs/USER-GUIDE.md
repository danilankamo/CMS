# Campus Maintenance System — Student & Staff User Guide (T-19)

**Task:** T-19 — Update user guide (part of 5.5)  
**Owner:** Bilisuma Jabesa  
**Reviewer:** Dani Jafer  
**Applies to:** Sprint 1 (Account Registration, Login, and Request Submission)  
**References:** [README.md](../README.md), [SRS.md](./SRS.md), [REQUIREMENTS-SHEET.md](./REQUIREMENTS-SHEET.md)

> **Important Safety Notice ([SRS NFR-12.12](./SRS.md#L453)):**  
> The Campus Maintenance System (CMS) is **not for emergencies**. If there is an immediate danger to people—such as fire, severe flooding, risk of electric shock, or injury—report it at once to the **campus security office** or your **dormitory proctor** in person or by phone.

---

## 1. Before You Start

- **What you need:** Any modern web browser (Chrome, Edge, or Firefox on desktop or mobile) connected to the campus network or internet (`NFR-4.1`, `NFR-10.9`). No installation is required.
- **What is available in Sprint 1:**
  - Registering a **Student** or **Staff** account
  - Signing in and out
  - Submitting a maintenance request with a category and campus location and receiving a tracking ID (`REQ-YYYY-XXXXX`)
- **Coming in future sprints:** Photo attachments, viewing your full request history/details, administrator assignment, and worker status updates.

---

## 2. Creating an Account (Register)

1. Open the CMS web app in your browser and click **Register** on the login page (or go directly to `/register`).
2. Fill in the registration form:
   - **Full name** *(required)* — Enter your name (at least 2 characters).
   - **Campus email** *(required)* — Enter your institutional email address (for example `you@campus.edu`).
   - **Account type** *(required)* — Choose **Student** (dorm & classroom issues) or **Staff** (office & facility issues).  
     *Note: Technician and administrator accounts are created by system administrators.*
   - **Student / Staff ID** *(optional)* — Enter your campus ID if you have one (for example `UGR/2304/17`).
   - **Password** *(required)* — Must be at least **8 characters** and include at least **one uppercase letter**, **one lowercase letter**, and **one number**. A password strength bar helps you check as you type, and you can use the eye icon to show/hide your password.
   - **Confirm password** *(required)* — Re-enter the exact same password.
3. Click **Create account**.
4. Once registered, you are signed in automatically and taken to your **Dashboard** (`/dashboard`).

<!-- Screenshot slot (capture from /register and save under docs/screenshots/):
![Register Page](screenshots/register-page.png)
-->

---

## 3. Signing In and Signing Out (Login / Logout)

### Signing In
1. Go to `/login`.
2. Enter your **Campus email** and **Password**.
3. Click **Sign in**.
4. You will be redirected to your portal based on your account role:
   - **Student / Staff** → `/dashboard`
   - **Technician** → `/technician`
   - **Administrator** → `/admin`

<!-- Screenshot slot (capture from /login and save under docs/screenshots/):
![Login Page](screenshots/login-page.png)
-->

### Signing Out
- Click the **Log out** button in the top-right header of your Dashboard to end your session safely and return to `/login`.

---

## 4. Submitting a Maintenance Request

1. Sign in as a **Student** or **Staff** user to open your **Dashboard**.
2. Open the **New Maintenance Request** form *(being added in T-06 / T-12)*.
3. Complete the required fields:
   - **Request Title** *(required, up to 100 characters)* — Short summary of the problem (e.g., `Broken ceiling light in CS Lab`).
   - **Category** *(required)* — Pick the closest match from the list:
     - `Plumbing & Water`
     - `Electrical & Lighting`
     - `Furniture & Fixtures`
     - `Doors, Windows & Locks`
     - `Network & IT Infrastructure`
     - `HVAC & Ventilation`
     - `Sanitation & Civil Works`
     - `Other`
   - **Campus Area** *(required)* — Choose your campus (`4 Kilo (CNCS)`, `6 Kilo (Main Campus)`, `5 Kilo (AAiT)`, or `FBE Campus`).
   - **Building / Block** *(required)* — Choose the building or dormitory block where the problem is located.
   - **Floor & Room / Dorm Number** — **Required for dormitory buildings**; optional for classrooms, labs, libraries, and offices.
   - **Problem Description** *(required, 10–1000 characters)* — Describe the problem clearly so a maintenance worker knows what to fix.  
     *Privacy reminder ([NFR-12.5](./SRS.md#L446)): Describe only the physical issue—do not name or accuse individuals.*
4. Click **Submit Request**.
5. After submission succeeds, you will see a confirmation message with your unique **Request ID** (for example `REQ-2026-00001`). Keep this ID for reference.

<!-- Screenshot slots (reuse from T-15 docs/evidence/ or save under docs/screenshots/):
![New Request Form](screenshots/new-request-form.png)
![Request Confirmation with ID](screenshots/request-confirmation.png)
-->

---

## 5. Common Errors & How to Fix Them

| Message / Situation | Cause | What to Do |
|---|---|---|
| `"Email already in use"` | An account already exists with that campus email. | Go to **Login** and sign in instead, or check for a typo in your email. |
| `"Invalid email or password"` | Wrong email or password on login. | Re-check your campus email spelling and use the eye icon to verify your password. |
| Inline red message under a field | A required field is empty or doesn't meet length/format rules. | Fix the highlighted field; your other entered values stay intact. |
| `"Floor is required for dormitory buildings"` | A dormitory building was selected without floor/room details. | Fill in both **Floor** and **Room / Dorm Number** and submit again. |
| `"Unable to connect to the server..."` | Backend API is unreachable or network dropped. | Check your campus/internet connection and try again in a moment. |
| `"Your session has expired. Please log in again."` | Your login token expired or is invalid. | Sign in again on `/login`. |

---

## 6. Screenshot Checklist (Before Final Review)

Capture and verify these 4 images before requesting **Dani's** review on `T-19`:

- [ ] `docs/screenshots/register-page.png` — Registration screen (`/register`)
- [ ] `docs/screenshots/login-page.png` — Login screen (`/login`)
- [ ] `docs/screenshots/new-request-form.png` — New Maintenance Request form *(available after T-06)*
- [ ] `docs/screenshots/request-confirmation.png` — Request confirmation displaying generated `REQ-YYYY-XXXXX` ID *(available after T-12)*
