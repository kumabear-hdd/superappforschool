# EDUVERSE — setup and deployment notes

EDUVERSE uses Firebase as its required backend. This repository contains the Firebase client wiring, callable Cloud Functions, Firestore/Storage rules, indexes, and emulator test configuration. It is **not connected to a live Firebase project in this workspace**; do not use the preview as a production system until the external setup and checks below are complete.

## 1. Create and configure Firebase

1. Create a Firebase project and register a Web App.
2. Enable **Authentication → Email/Password** and configure authorized domains for the deployed app.
3. Create Cloud Firestore and Firebase Storage in the intended region. Confirm the region and data-residency terms meet the institution's requirements; this code does not make a residency or regulatory-compliance claim.
4. Configure Firebase App Check and production abuse controls before opening public registration.
5. Add the six `NEXT_PUBLIC_FIREBASE_*` Web App values from Firebase Project settings to the Vercel project's Development, Preview, and Production environments. The required names are listed in `.env.example`. These are public client configuration values, not Admin SDK credentials.
6. Never add service-account JSON, Admin SDK keys, signing keys, or privileged tokens to `NEXT_PUBLIC_*` variables or the browser bundle.

## 2. Deploy Firebase backend

Use an authorized Firebase CLI environment, select the intended Firebase project, install the dependencies in `functions/`, build the Functions package, then deploy the Functions, Firestore rules/indexes, and Storage rules declared in `firebase.json`. The deployed Functions use the Firebase-managed service identity; grant it only the required Firestore, Authentication, and Storage permissions. Keep a reproducible Functions lockfile in the deployment repository.

The app calls callable Functions in `us-central1`. If the Firebase project uses another region, change the client Functions initialization and deployment configuration together.

## 3. Platform administrator bootstrap

Public signup never creates platform or school-owner privileges. An authorized operator must provision the first `platform_users/{uid}` record from a trusted Admin SDK environment with `{ role: "super_admin", status: "active" }`. Do not do this from a browser or by weakening Firestore rules. No bootstrap credential or privileged seed is included in this repository.

## 4. School approval and owner invitations

Verified users can submit an application. Only a provisioned platform super admin can approve or reject it. Approval atomically creates a school tenant and a seven-day owner invitation; the invited user must sign in with the matching verified email and accept the invitation. The invitation is surfaced to the matching account in the app. Outbound email delivery for owner invitations is not configured in this project, so an operator must notify the applicant through an approved channel. Firebase Auth continues to manage its own verification and password-reset emails.

## 5. Tenant security model

- Tenant records are under `schools/{schoolId}/...`.
- Browser reads require an active membership and an explicit permission in the membership document.
- Browser writes to tenant collections, membership, role, audit, and platform records are denied. Mutations go through callable Functions that validate the authenticated user, active membership, permission, collection allowlist, required fields, and input size, then write an audit event.
- `platform_users` is server-managed. Support users do not receive implicit tenant access.
- Counseling and personnel-private collections are not made visible by general student or staff permissions.
- Storage paths are tenant-scoped, private, size-limited, and allow-listed by permission. The browser must never persist public download tokens for sensitive records.
- Rules are deny-by-default. Keep the rules and the callable authorization checks in sync when adding a collection or permission.

## 6. Emulator security tests

The tests in `scripts/firestore-rules.test.mjs` exercise cross-tenant reads/writes, disabled membership, restricted counseling data, and Storage upload rules. Run them against the Firestore and Storage emulators with the rule files from this repository. These tests have **not** been executed in this workspace because a Firebase project and Emulator Suite are not configured here. Passing TypeScript checks is not a substitute for running them.

## 7. Current implementation limits

- The visual workspace and permission-filtered module navigation are implemented, with Firestore-backed list/create/archive flows for the included record types.
- Live dashboard counts, school application review, invitation acceptance, server-side validation, and audit records require the deployed callable Functions.
- File upload/download workflows, full conversation messaging, assignment submission/revision review, attendance batch/duplicate correction workflows, guardian relationship verification, complete role editor, school map, subscription-plan/lifecycle enforcement, and support-ticket management are not complete in this implementation. Their UI is not presented as a completed workflow.
- The UI does not contain sample school or student records. The login is intentionally blocked until the actual Firebase web config is supplied.
- No Stripe or school-finance/payment module is included. School finance, library, inventory, facilities/assets, e-Rapor, and online examinations are explicitly out of scope.

Do not label EDUVERSE production-ready until Firebase is connected, Functions and rules are deployed, emulator security tests pass, backup/retention and operational monitoring are configured, and privacy/legal review for the institution's use is complete.
