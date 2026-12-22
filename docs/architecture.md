# Wagearn architecture

## Implementation order

1. Establish the App Router, design tokens, cookie-based auth and database policies.
2. Build challenges, a seven-step setup form, versioned rules and private invitations.
3. Connect the personal ledger, private evidence, immutable submissions and review workflow.
4. Build rankings, dashboard, analytics and notifications from authorized reads.
5. Finalize rounds transactionally, generate Wrapped and support rematches.
6. Exercise financial calculations, access controls and primary browser flows before deployment.

## Relationships

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : owns
  PROFILES ||--o{ TRANSACTIONS : records
  PROFILES ||--o{ COMPETITION_MEMBERS : joins
  COMPETITIONS ||--o{ COMPETITION_RULES : versions
  COMPETITIONS ||--o{ COMPETITION_MEMBERS : includes
  COMPETITION_MEMBERS ||--o{ COMPETITION_ROLES : grants
  COMPETITIONS ||--o{ INVITATIONS : issues
  INVITATIONS ||--o{ INVITATION_REDEMPTIONS : tracks
  TRANSACTIONS ||--o{ PAYMENT_PROOFS : attaches
  TRANSACTIONS ||--o{ COMPETITION_SUBMISSIONS : snapshots
  COMPETITIONS ||--o{ COMPETITION_SUBMISSIONS : receives
  COMPETITION_SUBMISSIONS ||--o{ SUBMISSION_PROOFS : links
  PAYMENT_PROOFS ||--o{ SUBMISSION_PROOFS : preserves
  COMPETITION_SUBMISSIONS ||--o{ SUBMISSION_REVIEWS : records
  COMPETITION_SUBMISSIONS ||--o{ DISPUTES : challenges
  COMPETITIONS ||--o{ LEADERBOARD_SNAPSHOTS : ranks
  COMPETITIONS ||--o{ WRAPPED_REPORTS : summarizes
  COMPETITIONS ||--o{ ACTIVITIES : records
  COMPETITIONS ||--o{ AUDIT_LOGS : audits
  PROFILES ||--o{ NOTIFICATIONS : receives
```

## Route structure

- Public product, demo, terms and privacy pages.
- Email and OAuth entry points, callback, password recovery and onboarding.
- Authenticated dashboard, private ledger and analytics.
- Competition list, creation wizard and detail tabs for rankings, transactions, analytics, participants, rules, verification, settings and Wrapped.
- Invitation redemption, exact username lookup, notifications, profiles and account settings.
- Authenticated evidence upload/download and ledger export route handlers.
