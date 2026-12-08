# Sixsmith Games Operations

Private operations control plane for Sixsmith Games. The Stage 2 specification
and supplied mockups are treated as the product contract.

This is a separate Next.js project inside the SixsmithGames repository.
The `sixsmith-operations` Cloudflare Worker builds from `operations` and
also uses the shared `packages/product-activity-contracts` package.

The application currently includes:

- Executive dashboard with critical work, subscriber health, growth, products,
  support, financials, and integration freshness
- Division scorecard showing dated commitments, accountable posts, production
  evidence, and the seven divisional measures
- Searchable normalized customer directory and Customer 360
- Versioned campaign planning, schedule, performance, budget, and approval view
- Stripe → Clerk → product-access entitlement reconciliation with expected and
  actual evidence
- Product-level profitability and contribution-margin analysis
- Reserved, honest setup states for orders, CRM, products, support, approvals,
  and reports
- Interactive Settings workspace with live Clerk, Neon, Stripe, GameMasterCraft,
  and Virtual Combat Simulator capability checks
- Operations-owned first-party web analytics ledger for redacted page views,
  visible active time, allowlisted conversion clicks, itch.io attribution,
  consented session counts, and all-source registration context without IP
  addresses, raw user agents, or anonymous persistent identifiers
- First-class Product Activity workspace backed by a source-authoritative,
  identified operational ledger with DAU/WAU/MAU, explicit active time,
  product-defined sessions and outcomes, entity summaries, Customer 360 cards,
  source freshness, rejected-record quarantine, and support deletion
- Responsive desktop and mobile navigation plus command search

## Runtime safety

There are two explicit runtime modes. The app never silently substitutes one
for the other.

### `preview`

Local review mode uses clearly labeled fictional sample data. Mutating
controls are disabled or produce an explicit “not saved or sent” message.
Preview mode is blocked when `VERCEL_ENV=production`.

### `connected`

Connected mode requires all of the following before the app will start:

- Clerk publishable and secret keys
- `OPERATIONS_ALLOWED_EMAIL=sexsmith2005@gmail.com`
- Neon Postgres connection string

Every operational read enforces authorization at the data boundary. A valid
Clerk session is not enough: the primary email must exactly match the configured
owner email. Unauthorized accounts are redirected to `/access-denied`.

## Local review

Requirements: Node.js 20.9 or newer.

```powershell
npm install
Copy-Item .env.example .env.local
npm run build
npm start
```

Then open `http://localhost:3000`.

The committed `.env.example` contains no secrets and selects preview mode.

## Production configuration

The intended production URL is:

`https://operations.sixsmithgames.com`

Cloudflare Workers Builds uses `operations` as its root. The production
build runs `npm ci`, `npm run test:unit`, and `npm run build:cloudflare`.
The build watches `operations/**` and `packages/product-activity-contracts/**`
from the repository root.
Set `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and
`NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in` in the build environment. Keep
server credentials in the Worker runtime bindings.

Configure the following Worker runtime variables and secrets as appropriate:

```dotenv
OPERATIONS_RUNTIME_MODE=connected
OPERATIONS_ALLOWED_EMAIL=sexsmith2005@gmail.com
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_...
CLERK_SECRET_KEY=sk_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
DATABASE_URL=postgresql://...
STRIPE_SECRET_KEY=sk_...
GMC_BASE_URL=https://gmcraft.sixsmithgames.com
VCS_SERVICE_BASE_URL=https://virtualcombatsimulator-production.up.railway.app
VCS_SERVICE_API_KEY=...
VCS_SERVICE_OWNER_ID=user_...
ANALYTICS_INGEST_SECRET=
PRODUCT_ACTIVITY_LEDGER_ENABLED=false
PRODUCT_ACTIVITY_AUTO_SYNC_ENABLED=false
PRODUCT_ACTIVITY_STALE_AFTER_MINUTES=60
PRODUCT_ACTIVITY_SOURCES_JSON=[]
VCS_PRODUCT_ACTIVITY_READ_TOKEN=
```

`STRIPE_WEBHOOK_SECRET` remains optional until an Operations-specific webhook
route is implemented and verified. Do not reuse the public website's webhook
secret for a different endpoint. Settings performs read-only capability probes;
it does not create customers, change subscriptions, or mutate product data.

`VCS_SERVICE_OWNER_ID` is optional when the Operations login email resolves in
VCS. Set it to the owner's existing VCS Clerk user ID when the product account
uses a legacy or different email mapping.

`ANALYTICS_INGEST_SECRET` authenticates the public website's server-to-server
`POST /api/v1/analytics/events` calls. The public browser never receives this
secret. Events are allowlisted, idempotent, and retained for 120 days. Before
optional consent they contain no visitor or session identifier. After consent,
the browser may include a random session-scoped UUID so Operations can count
sessions and group actions within that browser tab without learning an account
identity. Country and device are reduced to coarse categories; IP addresses and
raw user-agent strings are never stored.

Product Activity is a separate data class. Its source feeds contain identified,
committed operational facts needed for customer support and product operations;
they do not contain optional click or screen telemetry. Leave the ledger flag
off until migration `0001_whole_garia.sql` is applied. Source configuration is
a JSON array of `key`, `label`, `baseUrl`, `environment`, `productSlugs`,
`tokenEnvironmentVariable`, and `enabled`. Credentials remain in the named
server-only variables and never appear in the JSON descriptor. Each source must
provide the following scoped, read-only endpoints:

- `GET /api/service/operations/v1/activity-events`
- `GET /api/service/operations/v1/entities`
- `GET /api/service/operations/v1/health`

Operations uses opaque cursors and at-least-once delivery. A source event ID is
projected once, newer entity revisions replace older summaries, an interrupted
page never advances its cursor, and schema or identity-link failures are stored
as fingerprints rather than unsafe source payloads. Enable auto-sync only after
the pilot source has passed reconciliation; manual synchronization remains
available in the Product Activity workspace.

Production reuses the existing Sixsmith Games Clerk instance rooted at
`sixsmithgames.com`, whose sessions support the `operations` subdomain. The
middleware accepts Clerk sessions only from
`https://operations.sixsmithgames.com`, and the app performs the exact owner
email check again server-side. Other users in the shared Clerk directory cannot
access operations data, so Clerk's paid production identifier allowlist is not
required. Disable end-user email-address changes for the owner account so the
authorization identifier remains stable.

Do not deploy until connected mode and all secrets are present. A production
preview deployment is intentionally rejected.

After deployment, `GET /api/v1/health` verifies the connected runtime contract,
Clerk configuration, and a live Neon query without exposing credentials.

### Division scorecard

The dashboard shows the next dated work. The **Division Scorecard** page shows
each division's result, next action, source references and current reporting period.
Weeks are Monday to Sunday in Tampa. Paid-customer churn uses the last closed
calendar month. Billing evidence reads the live Stripe subscription history,
payments available in Stripe balance for the last closed week, and payouts created
in that week. The division cards use reviewed evidence to measure the studio-wide
results.

In connected mode, the signed-in Operations owner can import the reviewed executive
report's scorecard JSON. Preview mode is read-only. The first successful import
creates its own Neon table. Imports preserve prior report revisions, and an exact
retry does not add a row. Keep private report packets out of the repository.

Use **Import reviewed financial evidence** to publish one period at a time.
Each version 1 packet identifies `sixsmith-games`, the Tampa period, and the
review timestamp. See the [financial evidence schema](src/lib/scorecard/finance-model.ts).

| Packet | Evidence to prepare |
| --- | --- |
| `paid-access` | Paid access at both boundaries from Stripe, Patreon, and any other recurring channel in use. Use the same reviewed pseudonymous customer key across channels. |
| `purchases` | Settled payment history from inception through period end for Stripe, Patreon, Fourthwall and itch.io, plus any other active channel. Include full reversals against the original payments and use studio-wide pseudonymous customer keys. |
| `statement-close` | Statement and ledger references, the agreed close deadline, and each statement transaction due during the week with its confirmed ledger match and verification timestamp or an empty match. |

Mark partial coverage explicitly and keep the original exports in private storage.
The scorecard stores only the resulting measure and source references in Neon.

## Database choice

The schema targets Neon Postgres through Drizzle ORM. Postgres is preferable to
MongoDB here because approvals, proposal versions, source identities,
entitlements, reconciliation results, and immutable audit events have strong
relational and consistency requirements.

The schema is in [`src/db/schema.ts`](./src/db/schema.ts). It models:

- normalized customers and external source identities
- products, subscriptions, and entitlements
- campaigns and immutable proposal versions
- approval decisions and exception work
- normalized economic events
- integration freshness and immutable audit events
- privacy-minimized first-party website events with bounded retention
- product accounts, immutable activity events, current entity summaries, daily
  rollups, opaque ingestion cursors, and payload-free rejection records

Generate and apply migrations only after a real Neon development database is
linked:

```powershell
npm run db:generate
npm run db:migrate
```

## Cost guardrail

No paid service has been provisioned by this project.

- Clerk Hobby and Neon Free can support the initial owner-only application.
- Email, accounting, social, and product connectors without approved read
  contracts remain deferred until credentials and permissions are intentionally
  supplied.

## Quality checks

```powershell
npm run typecheck
npm run lint
npm run build
npm run test:unit
npm run test:e2e
```

The browser verification pass covers desktop and mobile rendering, navigation,
command search, Customer 360 navigation, the guarded reconciliation proposal
interaction, and the clickable integration configuration workspace.
