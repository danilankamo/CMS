# Sprint 2 and Sprint 3 Task Assignment

## Purpose

This document divides the work for **Sprint 2** and **Sprint 3** among the seven team members. It follows the existing role boundaries and the roadmap in `README.md`:

- **Sprint 2:** image upload and requester request history/details
- **Sprint 3:** role management, request assignment, and maintenance worker status updates

Each member is assigned approximately **8 hours per sprint**. Backend developers handle APIs and data behavior, frontend developers handle pages and API integration, and QA/documentation members create evidence and verify acceptance criteria.

---

## Sprint 2 — Request Photos and Request Tracking

**Roadmap scope:** US-06, US-07, and US-08
**Relevant requirements:** FR9, FR12, FR13, and FR14

| Member | Sprint 2 role | Work to complete | Hours | Reviewer |
|---|---|---|---|---|
| Abel Hadush | Backend lead, Product Owner | Own the Sprint 2 API contract. Implement request-photo upload validation (JPEG/PNG, maximum 5 MB) and integrate it into request creation. Handle storage errors and ensure a failed upload does not save an invalid request. | 8 | Hamid |
| Beza Mitiku | Backend and integration | Implement the authenticated `GET /api/requests/mine` endpoint for the current requester. Return request ID, title, category, building, status, and submission date newest first. Implement the own-request details endpoint and requester authorization checks. | 8 | Abel |
| Aklilebrhan Worku | Backend request flow | Implement editing and cancelling requests only while status is `Submitted`. Validate editable fields, preserve existing values on validation failure, and prevent unauthorized or past-status changes. | 8 | Hamid |
| Hamid Mustefa | Data design and QA | Extend the request model and storage metadata for an optional photo. Add unit/integration tests for photo validation, request lists, details, edit restrictions, and cancel restrictions. | 8 | Beza |
| Dani Jafer | Frontend lead, Scrum Master | Build the Sprint 2 photo-upload UI and request-list/details screens. Connect them to the APIs, add loading and error states, and run the sprint standup and task tracking. | 8 | Anwar |
| Anwar Ademnur | Frontend request flow | Implement edit and cancel controls on requester request pages. Confirm cancellation, preserve form values after API errors, and verify mobile and desktop behavior. | 8 | Dani |
| Bilisuma Jabesa | Requirements and test evidence | Update the requirements traceability and user guide. Capture valid and invalid submission screenshots, create Sprint 2 test evidence, and document known defects. | 8 | Dani |

### Sprint 2 priority and dependency order

Lower priority numbers are earlier. Tasks in the same priority can proceed in parallel once their listed dependencies are met. Frontend and documentation work may start against the agreed API contract with mocks while backend work is underway.

| Priority | Task | Owner | Depends on |
|---|---|---|---|
| 0 | **S2-01 — Freeze API and photo-storage contract:** decide routes, response/error shape, upload mechanism, and storage approach; share it with the team. | Abel | None |
| 1 | **S2-02 — Update request schema and storage metadata** for the optional photo. | Hamid | S2-01 |
| 1 | **S2-03 — Implement requester list and details APIs.** | Beza | S2-01, S2-02 |
| 1 | **S2-04 — Implement edit and cancel APIs** with ownership and `Submitted`-only checks. | Aklilebrhan | S2-01, S2-02 |
| 1 | **S2-05 — Implement photo validation and request upload handling.** | Abel | S2-01, S2-02 |
| 2 | **S2-06 — Build photo, list, and details screens; integrate APIs.** | Dani | S2-01 to start with mocks; S2-03 and S2-05 to integrate |
| 2 | **S2-07 — Build edit and cancel UI; integrate APIs.** | Anwar | S2-01 to start with mocks; S2-04 to integrate |
| 3 | **S2-08 — Complete API/UI tests and run the full Sprint 2 test pass.** | Hamid | S2-01 to draft tests; S2-02 to S2-07 to run integration coverage |
| 3 | **S2-09 — Finish guide, screenshots, test evidence, and known defects.** | Bilisuma | S2-01 to update docs; S2-06 to S2-08 for final evidence |

### Sprint 2 acceptance checklist

- [ ] A requester can attach one valid JPEG or PNG photo up to 5 MB.
- [ ] An invalid photo is rejected and the submitted form data remains intact.
- [ ] A requester can see only their own requests.
- [ ] The request list is newest first and includes the required summary fields.
- [ ] Request details show submitted data, current status, worker, rejection reason, notes, and status history where applicable.
- [ ] Editing and cancelling are allowed only while status is `Submitted`.
- [ ] Unauthorized users cannot view, edit, or cancel another requester's request.
- [ ] API tests and the client build pass.
- [ ] Mobile and desktop views are verified.
- [ ] Sprint 2 work is reviewed and merged according to the Git workflow.

---

## Sprint 3 — Roles, Assignment, and Worker Progress

**Roadmap scope:** US-03, US-09, US-10, and US-11
**Relevant requirements:** FR5, FR6, FR15, FR17, FR18, FR19, FR22, FR23, FR24, FR25, FR26, and FR27

| Member | Sprint 3 role | Work to complete | Hours | Reviewer |
|---|---|---|---|---|
| Abel Hadush | Backend lead, Product Owner | Implement administrator APIs to create maintenance-worker accounts and deactivate workers. Enforce role authorization and ensure deactivated workers cannot log in or receive assignments. Own the final Sprint 3 API contract. | 8 | Beza |
| Beza Mitiku | Backend and integration | Implement request assignment and reassignment APIs. Restrict assignment and reassignment to administrators, validate active workers, update status to `Assigned`, and record worker-change information. | 8 | Abel |
| Aklilebrhan Worku | Backend request flow | Implement administrator rejection and the worker status lifecycle. Validate rejection reasons, reject invalid transitions, and record every status change with old status, new status, actor, and timestamp. | 8 | Hamid |
| Hamid Mustefa | Data design and QA | Update worker, assignment, status-history, and request-note models. Add API tests for account activation/deactivation, assignment, reassignment, rejection, status transitions, and authorization. | 8 | Aklilebrhan |
| Dani Jafer | Frontend lead, Scrum Master | Build role-based navigation and the administrator/worker dashboards needed for the sprint. Connect login roles to the existing `/admin` and `/technician` routes and facilitate sprint tracking. | 8 | Anwar |
| Anwar Ademnur | Frontend request and role workflow | Build the administrator screens for worker account actions and request assignment/reassignment/rejection. Build the worker screens for assigned requests and status/progress updates. | 8 | Dani |
| Bilisuma Jabesa | Requirements and test evidence | Create role-based test scenarios, trace FR5-FR27 to test cases, capture Sprint 3 evidence, and update the user guide and known-defects list. | 8 | Hamid |

### Sprint 3 priority and dependency order

Lower priority numbers are earlier. Tasks in the same priority can proceed in parallel once their listed dependencies are met. UI and tests can be prepared from the agreed contract while endpoint work is underway.

| Priority | Task | Owner | Depends on |
|---|---|---|---|
| 0 | **S3-01 — Freeze role, assignment, and status-transition contract:** define permissions, routes, status history, and worker activation behavior. | Abel | None |
| 1 | **S3-02 — Update worker, assignment, status-history, and note data models.** | Hamid | S3-01 |
| 1 | **S3-03 — Implement worker creation/deactivation APIs** and block inactive workers from login or assignment. | Abel | S3-01, S3-02 |
| 1 | **S3-04 — Implement assignment and reassignment APIs** for active workers. | Beza | S3-01, S3-02, S3-03 |
| 1 | **S3-05 — Implement rejection and worker status/note APIs** with transition validation and history recording. | Aklilebrhan | S3-01, S3-02 |
| 2 | **S3-06 — Build role navigation and administrator/worker dashboard frame.** | Dani | S3-01 to start with mocks; S3-03 to S3-05 to integrate |
| 2 | **S3-07 — Build administrator and worker task screens; integrate APIs.** | Anwar | S3-01 to start with mocks; S3-03 to S3-06 to integrate |
| 3 | **S3-08 — Complete API and role-authorization tests.** | Hamid | S3-01 to draft tests; S3-02 to S3-07 to run integration coverage |
| 3 | **S3-09 — Finish role-based evidence, guide, and known-defects list.** | Bilisuma | S3-01 to update docs; S3-03 to S3-08 for final evidence |

### Sprint 3 acceptance checklist

- [ ] An administrator can create a maintenance-worker account.
- [ ] An administrator can deactivate a worker.
- [ ] A deactivated worker cannot log in or receive new assignments.
- [ ] An administrator can view requests and assign a `Submitted` request to an active worker.
- [ ] Assignment changes the request status from `Submitted` to `Assigned`.
- [ ] An administrator can reject a `Submitted` request with a reason of at least 10 characters.
- [ ] An administrator can reassign `Assigned` or `In Progress` requests to another active worker.
- [ ] A maintenance worker can see only currently assigned requests.
- [ ] A worker can change `Assigned` to `In Progress` and `In Progress` to `Completed`.
- [ ] A worker can add a 1-500 character note while `Assigned` or `In Progress`.
- [ ] Every status and assignment change has a recorded actor and timestamp.
- [ ] Unauthorized roles receive an authorization error.
- [ ] API tests, the client build, and role-based UI checks pass.
- [ ] Sprint 3 work is reviewed and merged according to the Git workflow.

---

## Sprint 2 and Sprint 3 balance

| Member | Sprint 2 hours | Sprint 3 hours | Total |
|---|---:|---:|---:|
| Abel Hadush | 8 | 8 | 16 |
| Beza Mitiku | 8 | 8 | 16 |
| Aklilebrhan Worku | 8 | 8 | 16 |
| Hamid Mustefa | 8 | 8 | 16 |
| Dani Jafer | 8 | 8 | 16 |
| Anwar Ademnur | 8 | 8 | 16 |
| Bilisuma Jabesa | 8 | 8 | 16 |

## Work excluded

The README defers the following items to Sprint 4:

- comments and notifications
- administrator search and filtering
- the management summary dashboard
- US-12 through US-15

Photo upload belongs to Sprint 2, even though the Sprint 1 requirement sheet marked it deferred.
