# Dewada Green Security Specification (Phase 0)

## 1. Data Invariants
1. Every plot inventory record in `/plots/{plotId}` is publicly readable and strictly writable only by a verified admin email (`ddangewar@gmail.com` or runtime bootstrap owner `babusamal446@gmail.com`) or an active UID in `/admins/{uid}`.
2. Plot `status` must strictly belong to `['available', 'booked', 'sold']`, `ratePerSqFt` must be a non-negative number bounded to `<= 1000000`, `notes` must be `<= 500` chars, and `updatedAt` must equal `request.time`.
3. Project settings at `/settings/main` are publicly readable via `get` only; `list` is denied; writes are restricted to verified admins with strict field bounds.
4. Buyer inquiries in `/inquiries/{inquiryId}` contain PII (`name`, `phone`, `message`). Public visitors may only `create` valid documents with `createdAt == request.time`. Public `get`, `list`, `update`, and `delete` are unconditionally denied. Only verified admins may `get`, `list`, or `delete` inquiries.
5. All document IDs are hardened with `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, length `<= 128`).

## 2. The Dirty Dozen Rejected Payloads
1. Unauthenticated `update` on `/plots/1` changing `status` to `'sold'` -> `PERMISSION_DENIED`.
2. Verified non-admin `update` on `/plots/1` -> `PERMISSION_DENIED`.
3. Admin email with `email_verified: false` attempting `update` on `/plots/1` -> `PERMISSION_DENIED`.
4. Admin `create` on `/plots/1` with extra shadow field `isFeatured: true` -> `PERMISSION_DENIED`.
5. Admin `update` on `/plots/1` with `ratePerSqFt: -500` or string `'2500'` -> `PERMISSION_DENIED`.
6. Admin `update` on `/plots/1` with client-forged `updatedAt` timestamp (`!= request.time`) -> `PERMISSION_DENIED`.
7. Public `get` or `list` on `/inquiries` -> `PERMISSION_DENIED`.
8. Unauthenticated `create` on `/inquiries/bad..id!` (invalid ID poisoning) -> `PERMISSION_DENIED`.
9. Unauthenticated `create` on `/inquiries/inq1` with 2KB `message` -> `PERMISSION_DENIED`.
10. Unauthenticated `create` on `/inquiries/inq1` with shadow field `adminNote: 'vip'` -> `PERMISSION_DENIED`.
11. Unauthenticated `create` on `/inquiries/inq1` with invalid `phone: 'abc'` -> `PERMISSION_DENIED`.
12. Unauthenticated `write` on `/settings/main` or `/admins/{uid}` -> `PERMISSION_DENIED`.
