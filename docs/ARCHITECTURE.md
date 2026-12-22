# Architecture

`src/app.js`, visitor and programme modules render Spanish/English routes. The composition script embeds public destination facts, images, fonts and frontend assets. `src/service.js`, `programme-service.js` and `completion-service.js` implement JSON APIs and serve the application; the database adapter uses D1 prepare/bind/all/first/run/batch operations. Tests use Node SQLite in memory.

Staff identities reside in `staff_members`; role, operator and regional scope are checked server-side. Review personas require an explicitly configured REVIEW_OWNER_ID and expiring owner-bound sessions. The public source has no default owner. The current Worker identity adapter expects an authenticated gateway to strip caller-provided `oai-authenticated-user-id` and inject a verified subject. **Do not expose this Worker directly to untrusted headers.** A new host needs a verified session adapter before real use. The loopback preview supplies only a fictional identity.

Local configuration: PORT optionally changes the loopback port. Real hosting requires a DB binding, trusted identity gateway, independently provisioned staff, approved data retention and infrastructure ownership. None is provisioned by this repository. Isolated referral/retention utilities reject real event records and do not send network requests. No local database, official-statistics intake records or live provider accounts are supplied.

The service worker caches only an explicitly requested public guide, never staff data or private cases. Historical source facts are separate from synthetic test inputs. Offline guide links are relative in this portable source; deployment-specific QR generation is a future configured build step.
