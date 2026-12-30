# Security Specification — Ava Flow User Accounts & Sync

## Data Invariants
1. Every document under `/users/{userId}` and its subcollections belongs exclusively to the verified Firebase Auth user whose `request.auth.uid == userId`.
2. Users can NEVER read another user's profile, email (PII), settings, snippets, vocabulary, or usage logs.
3. Users can ONLY create their own profile with `plan == "free"` and `dailyCloudLimit == 25`, and can NEVER self-upgrade `plan` or `dailyCloudLimit`.
4. All ownership fields (`uid`, `ownerId`) and creation timestamps (`createdAt`) are immutable after creation.
5. All timestamps (`createdAt`, `updatedAt`, `lastActiveAt`) must equal `request.time`.
6. Cloud usage logs (`/users/{userId}/usageLogs/{logId}`) are append-only (`update` denied).
7. Every string, path ID, and numeric field is strictly bounded in size/range.
8. Unknown / shadow fields are rejected via `keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.

## Dirty Dozen Adversarial Payloads
1. **Cross-user profile read**: User B attempts `get /users/{userA}` → `PERMISSION_DENIED`.
2. **Self-upgrade plan on create**: User A creates `/users/{userA}` with `plan: "pro"` → `PERMISSION_DENIED`.
3. **Self-upgrade plan on update**: User A updates `/users/{userA}` changing `plan` or `dailyCloudLimit` → `PERMISSION_DENIED`.
4. **Shadow field injection**: User A creates snippet with extra `isAdmin: true` field → `PERMISSION_DENIED`.
5. **Unverified email write**: User A with `email_verified: false` attempts to create profile → `PERMISSION_DENIED`.
6. **Owner UID spoofing**: User A creates `/users/{userA}/vocab/r1` with `ownerId: userB` → `PERMISSION_DENIED`.
7. **Timestamp forgery**: User A creates snippet with `createdAt` set to a past client date → `PERMISSION_DENIED`.
8. **ID poisoning**: User A creates snippet at path with invalid characters or length > 128 → `PERMISSION_DENIED`.
9. **Oversized body DoS**: User A creates snippet with `body` > 4000 chars → `PERMISSION_DENIED`.
10. **Usage log tampering**: User A attempts `update` on an existing `/users/{userA}/usageLogs/{logId}` → `PERMISSION_DENIED`.
11. **Invalid quota/duration bounds**: User A creates usage log with `durationSec: -5` or `totalTokens: 9999999` → `PERMISSION_DENIED`.
12. **Blanket collection listing**: User B attempts `list /users` or `list /users/{userA}/snippets` → `PERMISSION_DENIED`.
