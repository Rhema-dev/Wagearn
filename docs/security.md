# Security and privacy operations

## Access boundaries

- Next.js refreshes Supabase Auth cookies in Proxy. The database owns authorization and calculates scores. Ordinary clients have no write permission on submissions, reviews, snapshots, audit logs, or competition rules.
- RLS restricts personal ledger and notification reads to the owner. Exact username lookup returns the public profile fields and honors blocks. Competition data requires membership. Review eligibility further checks rule version, designated role, membership state, and conflicts of interest.
- Competition writes lock their competition row. A submission locks its source transaction, freezes its financial fields and proof associations, and uses a unique current-version constraint. Corrections create new versions and require an independent review. Finalization takes the same lock and writes one authoritative snapshot per eligible member and one report per report scope.
- Invitation links use 256-bit random secrets and store only their SHA‑256 digest. Redemption locks the competition and invitation rows, checks use counts, membership capacity, blocking and the current rule version, and records a unique redemption per person.
- Realtime publishes only safe activity rows. A private channel policy checks competition membership and updated scores are fetched through the authorized API. The UI also refreshes when it regains focus and periodically while visible.

## Evidence and retention

Start an upload with an authenticated request. The service reads the transaction owner before issuing a signed upload ticket for a random private quarantine key. The browser transfers directly to Storage. The server checks image codecs or PDF framing, hashes the exact original bytes and re-encodes images without metadata before promoting them. PDFs are downloaded as attachments. They are not rendered in the app. File hashes and bucket paths are excluded from ordinary table grants.

Files can be downloaded by their uploader or a designated reviewer of an associated submission version. The Next.js endpoint asks the database to check authorization and issues a 45-second signed download URL. Members see scores and the information permitted by the round’s sharing settings. Identical evidence warnings refer to the same uploader. A screenshot and peer decision establish evidence for a challenge under its rules.

The default retention period is 90 days. Operators can update `private.configuration.retention_days`. The daily authenticated maintenance route removes expired files and abandoned uploads. It preserves evidence linked to challenges with active review windows. Run maintenance in staging and confirm Storage removals and database records agree. On a self-hosted app, schedule `GET /api/maintenance` with the `Authorization: Bearer <CRON_SECRET>` header.

## Moderation and account requests

- Review moderation records in `public.user_reports` using an operator account. Follow the organization's reporting policy before acting on participant data.
- Privacy settings record account deletion requests in `public.deletion_requests`. Verify the request, check relevant active disputes and retention obligations, and remove eligible evidence through the Storage API before calling `public.remove_proof_record` as a service operator. Then call `private.anonymize_profile(user_uuid)` as a database administrator. It removes profile identifiers, private labels, goals and notifications, removes unsubmitted ledger entries, and retains anonymized scoring history and final snapshots.
- Revoke the account’s sessions and disable Supabase Auth sign-in using an authorized Auth operator account. Preserve the Auth UUID used for historical foreign keys. Follow your approved retention policy for Auth identifiers, backups and audit logs.

## Verification boundaries

The isolated PostgreSQL suite checks RLS and transactional operations. Live Auth delivery, OAuth, Storage and Realtime transport should be exercised on the staging Supabase project before opening registration. The database policies and immutable histories govern ordinary application users. Restrict direct administrative database access and maintain backups and access logging separately.
