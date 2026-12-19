# Sprint 1 Demo Script (3 Minutes)

## Before the presentation

- Start the Express server and React client; confirm the server is connected to MongoDB.
- Use a test database and an unused demo email. Have a strong test password ready.
- Keep the browser on the registration page. The demo should use the real API, not mock mode.
- If live registration or the database fails, use a prepared test account and explain that the live environment is unavailable.

## Spoken demo

### 0:00–0:20 | Goal

**Say:** “Sprint 1 delivers the basic requester flow for students and staff: create an account, sign in, and submit a campus maintenance request. I’ll demonstrate that complete flow.”

### 0:20–0:50 | Register

**Do:** Enter the demo name, email, account type, and a valid password; submit the form.

**Say:** “The form checks required fields and password rules. The server checks them again, rejects duplicate email addresses, hashes the password, and stores the account in MongoDB. Registration signs the user in and opens the request form.”

### 0:50–1:35 | Submit a request

**Do:** Enter a short title and description, choose a category and campus location, then submit.

**Say:** “The request must include a valid description, category, and building. The API checks those values, associates the request with the signed-in user, saves it, and returns a generated request ID.”

**Do:** Show the success confirmation and request ID.

### 1:35–2:00 | Log out and back in

**Do:** Log out, then sign in with the same demo email and password.

**Say:** “Login looks up the normalized email and compares the supplied password with the saved bcrypt hash. A match returns a signed token, and the user can access the protected app again.”

### 2:00–2:40 | Explain bcrypt and JWT

**Say:** “Bcrypt is a one-way password hashing function. It adds a salt and uses a configurable work factor—in this project, 12—so the original password is not stored and each login can be checked with bcrypt’s compare function.

“JWT is a signed access token. Ours carries the user ID and role, expires after seven days, and is sent as a Bearer token for protected endpoints. The server verifies its signature and expiry before allowing the request. A JWT is signed, not encrypted, so sensitive information should not go in its payload.”

### 2:40–3:00 | Close

**Say:** “That completes Sprint 1’s main flow: registration, authenticated access, request validation, and a saved request with a tracking ID. Request history, assignment, status updates, and full photo upload are planned for later work.”

## Likely professor questions

**Why hash passwords instead of encrypting them?**  
Passwords do not need to be recovered. Hashing is one-way; during login, bcrypt compares the submitted password with the stored hash. Encryption is reversible and would create unnecessary risk if its key were exposed.

**What is the salt, and why use bcrypt cost 12?**  
A salt makes each hash unique, even when two users choose the same password. Cost 12 makes guessing more computationally expensive while remaining practical for login. The cost can be tuned as hardware changes.

**What does the JWT contain, and is it encrypted?**  
It contains the user ID and role, plus standard timing information. It is signed to detect changes, not encrypted; anyone holding it can read its payload. We do not put passwords in it.

**How is a protected request checked?**  
The client sends the JWT in the `Authorization: Bearer` header. Middleware verifies the signature and expiry, loads the user, and rejects missing or invalid tokens before the request is saved.

**How do you handle duplicate accounts and invalid login?**  
Registration normalizes email casing, checks for an existing account, and relies on MongoDB’s unique email index as a final safeguard. Login gives one generic invalid-credentials message for an unknown email or wrong password.

**How is a request ID generated safely?**  
The server increments a MongoDB counter atomically and formats the result as `REQ-year-sequence`, avoiding duplicate IDs when requests arrive close together.

**What is outside this sprint?**  
Request history/details, assignment, status updates, comments, notifications, filtering, and complete photo upload are deferred. Sprint 1 focuses on account access and request submission.

**Where is the token stored?**  
For this sprint, the client stores it in local storage and sends it with protected API calls. For a production deployment, we would review the session design and consider secure, HTTP-only cookies and HTTPS.
