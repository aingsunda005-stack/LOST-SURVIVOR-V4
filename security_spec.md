# Last Survivor – Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **PII Isolation**: Private data (`email`, currency balances, `settings`, `hudLayout`) resides strictly in `users_private/{userId}` and is readable/writable ONLY by `request.auth.uid == userId`.
2. **Public Profile Ownership**: `users_public/{userId}` contains zero PII and can only be created or modified by `request.auth.uid == userId` with strict schema bounds and immutable `uid`.
3. **Friend Requests Integrity**: Only the sender (`fromUid == request.auth.uid`) can create a `pending` request; only the recipient (`toUid == request.auth.uid`) can transition `status` from `pending` to `accepted` or `rejected`; list queries require `fromUid == request.auth.uid` or `toUid == request.auth.uid`.
4. **Friendship Integrity**: A friendship document may only be created or read by `userA` or `userB` (`request.auth.uid == userA || request.auth.uid == userB`), and cannot be modified arbitrarily.
5. **Party Invites Integrity**: Only `fromUid == request.auth.uid` can send a `pending` invite; only `toUid == request.auth.uid` can accept/reject; `list` requires `toUid == request.auth.uid || fromUid == request.auth.uid`.
6. **Mail Claim Atomicity**: Only `toUid == request.auth.uid` can read or mark `claimed = true` once; `claimed` cannot revert from `true` to `false`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Shadow field injection on `users_public/{uid}` (`isAdmin: true`).
2. Identity spoofing on `users_public/{otherUid}` (`uid: otherUid`).
3. Oversized 2KB nickname string on `users_public/{uid}`.
4. Unauthenticated read on `users_private/{uid}`.
5. Cross-user read on `users_private/{otherUid}` by signed-in user.
6. Unbounded `ownedItems` array (> 250 entries) on `users_private/{uid}`.
7. Invalid `rankTier: "Owner"` enum bypass on `users_public/{uid}`.
8. Friend request spoofing (`fromUid: otherUid` while signed in as attacker).
9. Sender accepting their own friend request (`status: "accepted"` by `fromUid`).
10. Blanket `list` query on `friend_requests` without `fromUid`/`toUid` filter.
11. Reverting `claimed: false` on `mail/{mailId}` after claiming reward.
12. Path ID poisoning (`users_public/bad$id..123`) failing `isValidId()`.
