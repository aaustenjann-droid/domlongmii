# Security Specification — Weighbridge & Invoice App

## 1. Data Invariants
1. **Individual User Isolation**: Every document (`UserProfile`, `Product`, `Invoice`, `UserSettings`) lives under `/users/{userId}` and can only be read, listed, created, updated, or deleted by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **Ownership Integrity**: `ownerId` (or `uid` on `UserProfile`) must equal `request.auth.uid` on creation and is strictly immutable on update.
3. **Master Gate & Atomicity**: Subcollection writes (`products`, `invoices`, `settings`) require `/users/{userId}` to exist (or be created atomically in the same batch via `existsAfter`).
4. **Strict Schemas & Bounded Payloads**: Every write validates required keys, disallows unknown/ghost fields (`hasOnly`), enforces types, and bounds all strings and `items` arrays (`size() <= 50`).
5. **Temporal Integrity**: `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on both create and update.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/users/uid1/invoices/inv1`.
2. Unauthenticated write to `/users/uid1/products/prod1`.
3. Cross-user read: `uid2` attempts `get` on `/users/uid1/invoices/inv1`.
4. Cross-user list: `uid2` attempts `list` on `/users/uid1/invoices`.
5. Unverified email user (`email_verified: false`) attempts write to `/users/uid1/products/prod1`.
6. Identity spoofing: `uid1` creates invoice in `/users/uid1/invoices/inv1` with `ownerId: "uid2"`.
7. Shadow/Ghost field injection: `uid1` creates product with `{ ..., isAdmin: true }`.
8. Path ID poisoning: `uid1` writes to `/users/uid1/products/invalid$id!` or >128-char ID.
9. Oversized string exhaustion: `uid1` creates invoice with 50KB `notes` field (`> 1000` chars).
10. Unbounded array injection: `uid1` creates invoice with `items` array of length 51 (`> 50`).
11. Immutable field mutation: `uid1` updates `createdAt` or `ownerId` on an existing invoice.
12. Client timestamp spoofing: `uid1` creates product with `updatedAt` set to a past timestamp instead of `serverTimestamp()`.
