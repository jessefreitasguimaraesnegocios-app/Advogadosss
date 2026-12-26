# Security Specification — Pauta Jurídica

## 1. Data Invariants
- All law firm records live under `/firms/{firmId}/...` where `firmId === request.auth.uid`.
- Only authenticated users with verified emails (`request.auth.token.email_verified == true`) can access their own firm namespace.
- No PII (client email, phone, CPF/CNPJ, lawyer contacts) is readable across firms or by unauthenticated callers.
- Every document enforces `ownerId == request.auth.uid` on create and immutability of `ownerId` and `createdAt` on update.
- Every `createdAt` / `updatedAt` uses server `request.time`.
- All strings and arrays have strict `.size()` bounds; all IDs match `^[a-zA-Z0-9_\-]+$`.
- List queries evaluate `resource.data.ownerId == request.auth.uid` directly in security rules.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read of `/firms/abc/clients` -> `PERMISSION_DENIED`
2. Cross-tenant get of `/firms/otherUid/cases/c1` -> `PERMISSION_DENIED`
3. Unverified email spoof trying to create `/firms/uid/cases/c1` -> `PERMISSION_DENIED`
4. Shadow field injection (`isAdmin: true`) on `/firms/uid` create -> `PERMISSION_DENIED`
5. Identity spoofing (`ownerId: 'otherUid'`) on `/firms/uid/lawyers/l1` create -> `PERMISSION_DENIED`
6. Oversized ID (`>128` chars or special chars) on `/firms/uid/cases/{badId}` -> `PERMISSION_DENIED`
7. Oversized `rawText` (`>8000` chars) on `/firms/uid/movements/m1` -> `PERMISSION_DENIED`
8. Client-forged `createdAt` timestamp instead of `request.time` -> `PERMISSION_DENIED`
9. Modifying immutable `ownerId` during case update -> `PERMISSION_DENIED`
10. Invalid enum value for `system` (`"SistemaFake"`) on case create -> `PERMISSION_DENIED`
11. Unbounded `extraUfs` list (`>27` elements) on lawyer create -> `PERMISSION_DENIED`
12. Querying `allow list` without matching `ownerId` -> `PERMISSION_DENIED`
