# Security Specification — Removed Component Log (Firestore)

## Architecture Note
Per explicit user request, authentication uses the original **username + password** system (salted SHA-256 hashes stored in `/appUsers/{userKey}` and session username in `sessionStorage`), while **Firebase Firestore** stores both `/parts/{partId}` and `/appUsers/{userKey}`.

## Security Caveat
Because this custom username/password flow does not issue Firebase Authentication ID tokens (`request.auth == null`), Firestore Security Rules cannot cryptographically verify user identity or role server-side. RBAC checks (`admin` vs record owner) are enforced in the application UI. Before exposing this app broadly to untrusted users, consider enabling Firebase Authentication (Google or Email/Password) and restricting rules to `request.auth != null`.

## Enforced Firestore Rule Invariants
1. Default-deny catch-all at root blocks all unlisted collections.
2. Document IDs are validated against `^[a-zA-Z0-9_\-]+$` (max 128 chars).
3. `/parts/{partId}` enforces strict `hasAll` + `hasOnly` keys on create, exact field types, length bounds, `YYYY-MM-DD` date regex, enum status (`Serviceable`, `Unserviceable`, `Quarantine`), immutable `id`/`uid`/`createdAt`, strict `affectedKeys().hasOnly(...)` on update, and server timestamps (`request.time`).
4. `/appUsers/{userKey}` enforces strict `hasAll` + `hasOnly` keys on create, salted hash storage (never plaintext passwords), immutable `name`/`createdAt`, valid role enum (`admin`, `user`), strict `affectedKeys().hasOnly(...)` on update, and server timestamps (`request.time`).
