# Campus Maintenance System — Authentication API Contract

This document defines the HTTP contract between the React frontend (`client/`) and the Express backend (`server/`).

All frontend code receives the normalized internal shape `{ token, user: { id, name, email, role } }`. If the backend returns different field names (for example `accessToken` or `_id`), adjust **only** `mapAuthResponse` in [`realAuthApi.js`](./realAuthApi.js).

---

## Base URL

Configured via `VITE_API_URL` (for example `http://localhost:5001/api`).

---

## Role Strings (exact)

- `"student"`
- `"staff"`
- `"technician"`
- `"admin"`

> **Note:** Only `"student"` and `"staff"` are permitted for public self-registration. `"technician"` and `"admin"` accounts are created by administrators.

---

## Endpoints

### 1. Register

`POST /api/auth/register`

**Request Body**
```json
{
  "name": "Abebe Bikila",
  "email": "abebe@campus.edu",
  "password": "Password1",
  "role": "student"
}
```
- `role` is optional (`"student"` or `"staff"`, defaults to `"student"`).
- Optional campus ID (`universityId`) may also be included if provided by the user.

**Success Response — `201 Created`**
```json
{
  "token": "<jwt-token>",
  "user": {
    "id": "65f1a2b3c4d5e6f7a8b9c0d1",
    "name": "Abebe Bikila",
    "email": "abebe@campus.edu",
    "role": "student"
  }
}
```

---

### 2. Login

`POST /api/auth/login`

**Request Body**
```json
{
  "email": "abebe@campus.edu",
  "password": "Password1"
}
```

**Success Response — `200 OK`**
```json
{
  "token": "<jwt-token>",
  "user": {
    "id": "65f1a2b3c4d5e6f7a8b9c0d1",
    "name": "Abebe Bikila",
    "email": "abebe@campus.edu",
    "role": "student"
  }
}
```

---

### 3. Restore Session (Recommended)

`GET /api/auth/me`

**Headers**
```
Authorization: Bearer <jwt-token>
```

**Success Response — `200 OK`**
```json
{
  "user": {
    "id": "65f1a2b3c4d5e6f7a8b9c0d1",
    "name": "Abebe Bikila",
    "email": "abebe@campus.edu",
    "role": "student"
  }
}
```

---

## Error Responses

**Standard Error Shape**
```json
{
  "message": "General error description",
  "errors": {
    "email": "Email already in use"
  }
}
```
- `errors` is optional and maps field names to field-specific validation messages.

**Expected Status Codes**
| Status | Meaning | Example `message` |
|---|---|---|
| `400` | Validation failure | `"Validation failed"` (with `errors` object) |
| `401` | Invalid credentials or expired/missing token | `"Invalid email or password"` |
| `409` | Duplicate email on registration | `"Email already in use"` (plus `errors.email`) |
| `500` | Unexpected server error | `"Internal server error"` |
