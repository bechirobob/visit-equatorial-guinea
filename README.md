# Visit Equatorial Guinea

A BeCoreOps tourism product in development: bilingual destination discovery, a personal trip planner, travel guidance, provider referrals and staff content/visitor-support workflows. Public source visibility is not government authorization, a national launch or an open-source licence.

## Run locally

Requires Node.js 24 (built-in SQLite), Python 3 and Bash. No npm packages or credentials are needed for the local rehearsal.

```sh
npm run build
npm run validate
npm test
npm start
```

Open http://127.0.0.1:3000. The local server binds to loopback and uses a fictional owner, a fresh `.local/preview.sqlite` database and the checked-in additive migrations. `/review` selects fictional staff roles. Use synthetic records only. Do not expose this development server to a network or use it for real accounts. Delete `.local/preview.sqlite` to reset your own rehearsal after stopping the server.

## Product boundaries

Discovery, referrals and enquiries only: no reservations, payments, visa applications, passport collection or permit issuance. Existing official licensing and eVisa services remain separate. Travel advisories are source-dated facts that require ongoing review, not guarantees of access. Historical photographs are credited; missing island imagery is not replaced with invented scenery. The interactive map is disabled; no tile provider or availability is promised.

## Architecture and verification

See [architecture](docs/ARCHITECTURE.md), [verification](docs/VERIFICATION.md) and [third-party notices](THIRD_PARTY_NOTICES.md). The build bundles plain JavaScript, CSS, fonts and photographs into a Worker with a D1-compatible database binding. `drizzle/` contains ordered additive migrations; do not edit applied migrations.

This public source snapshot has no private deployment manifest, hosting IDs, owner account identifiers, database files or private release history. Guide links are relative and QR artwork is deliberately omitted until a deployment-specific origin is configured. No deployment is triggered by CI.

## Rights and collaboration

No open-source licence has been granted for BeCoreOps-authored software or original copy. Rights are reserved; public visibility does not grant additional reuse rights. Third-party components and photographs retain their separate licences, including share-alike conditions for image adaptations. Do not submit credentials, personal records or confidential information in issues or pull requests. A public issue is not a private visitor support channel.
