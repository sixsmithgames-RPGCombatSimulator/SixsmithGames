# Owner review · 15 December 2026

This document records the Dec 15 local checks before the Dec 16 release. For the current feature switch and initialization procedure see README.md.

Local candidate on codex/growth-engine from 6bb45a1. No deployment, remote write, live migration or provider integration. See [the operating guide](README.md) for workflow, resource limits, release and rollback.

## Reproduction and findings

| Check | Result |
| --- | --- |
| Dependency restoration | Default npm 10 could not resolve the pinned lock. Used temporary Node 22.23.0 and npm 11.6.2 with npm ci --ignore-scripts --no-audit --no-fund. No lockfile changes. |
| npm run db:generate -- --name growth_pilot | Generated one additive table and snapshot offline with an unused local URL. No production schema operations. |
| npm run test:unit | 27 passed, including existing finance and growth cases. |
| node tests/growth-access.mjs | Passed. Real server guards with isolated auth and storage doubles denied anonymous and non-owner requests. Disabled, preview, oversized and unavailable storage cases passed. |
| node_modules/.bin/tsx tests/growth-storage.mts PATH_TO_TEST_HARNESS | Passed against in-memory PGlite. The harness directory contains node_modules/@electric-sql/pglite, installed outside the repo. All four SQL migrations applied. Verified approval, proof, one campaign, issue retest, review, separate tagged traffic, stale revision replay and purge. |
| npm run build | Optimized Next preview succeeded with OPERATIONS_RUNTIME_MODE=preview and a fictional allowed email. |
| npm run build:cloudflare | Local Worker build passed. Vinext reported unclassified dynamic routes. No publish or live routing test. |
| next typegen then npm run typecheck and npm run lint | Passed. Run local node_modules/.bin/next typegen after Vinext because both tools write route declarations to .next. Replaced two internal page links and disabled prefetch. Excluded generated .cloudflare and .vinext bundles from ESLint after an initial lint of build output. |
| npm run test:e2e -- --workers=1 --timeout=60000 | 19 passed. One desktop skip for a mobile-only test that passed on mobile. A prior parallel run timed out on mobile reconciliation. Serial run passed. Growth checked all four tabs, read-only controls, no POST and no horizontal overflow on both widths. |
| Storefront regression | Production build succeeded using a synthetic Clerk configuration. Three focused Jest suites passed 18 tests with an explicit testMatch glob to handle the dotted Windows worktree path. Jest reported a generated standalone package name collision. Built sitemap contained 130 distinct URLs. Home metadata, canonical, heading, primary modules, pricing and secondary navigation were present. No owner-only title was found in the home HTML or sitemap. |
| Storefront Playwright | Production-mode loopback startup timed out. Local development mode with synthetic auth passed product-html and studio-entry on desktop and mobile, 12 tests. Server logs included two fetch timeouts. No claim of live authentication, signup or network health. |

## Evidence classification and remaining gates

- Fixture verification covers the demand-to-review path. Every provider can be absent. The Growth code has no outbound crawler, publishing operation, image upload, paid model request, KV operation or sync call. The builds downloaded ordinary dependencies and the existing storefront has its own fetch behavior. No external service purchase, ad spend or charge. Included-plan capacity, local electricity, hosted database CPU and production traffic remain unmeasured.
- The compact pilot uses one offer, one owner, a capped in-memory list after a keyed database read, owner-confirmed proof, exact-format CSV and manual source removal. Full native file parsers, granular per-provider permissions, a multi-product catalog, scheduled retention, automated discovery, live listing audits, renderer, model runner, native posting and provider confirmation are outside this candidate. The jobs can prepare local evidence and suggestions but do not send them to Operations. No current verified inputs means unknown coverage.
- No authenticated live dashboard, current payment packet, real source quota report, live Worker revision or branch build-trigger evidence was obtained. The two ChatGPT Library-only references were unavailable as local files. Use current scorecard code for closed periods. Local storefront lib/blog.ts still uses next.revalidate of 60 for its configured gist. This is a cache lifetime, not a measured polling rate. Reconcile the requested on-demand behavior with the actual deployed source before changing blog delivery.
- Mike, D3/D6, Dec 21 Eastern, 30 min. Reconcile inception coverage for the week ending Dec 13. A supported first-purchase count or a specific gap is the decision criterion. Hold expansion when identity, payment or eligibility is uncertain.
- Mike, D5/D4, before connected release, estimate 60–90 min. Verify isolated Clerk/Neon save, audit, copy, rejection and denial. Validate source policy, deletion, current CLM-001 and zero-cost headroom. Record actual release revision and trigger settings before any remote action. No public action is part of this test.
- Mike, D1, after each first scheduled slot, estimate 5 min. Check local attempt and success receipts and model availability. No schedule is certified unattended until a real run succeeds. Separate task failures from missing marketing evidence.
