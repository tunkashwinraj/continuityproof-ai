# ContinuityProof AI

**Operational workflows deserve tests, not guesses.** ContinuityProof is an Atlassian-native readiness verification platform. It turns a documented process into an owner-approved operational readiness contract, checks the designated actor's real authority and prerequisites, executes a tightly scoped synthetic Jira transition, independently reads the outcome, and records revision-bound evidence. A stale policy, missing source, denied permission, or incomplete execution is never a verified result.

## Start in Jira

Install the Forge app in Jira and Confluence on a dedicated test site. Open **Apps → ContinuityProof AI**. Create a non-production Jira project with a simple Task workflow and a Confluence policy. Configure both sources in a contract, approve the actual policy version, create a synthetic fixture, and have the named executor run preflight and full verification. See [judge walkthrough](docs/JUDGES.md).

## What is implemented

- Six responsive Jira-native screens: overview, processes, test laboratory, failures, remediation, evidence.
- Versioned Operational Readiness Contracts, two configurable templates, and ten deterministic checks.
- Live Jira and Confluence adapters under `asUser`, controlled fixture creation and verified transition, independent postcondition, idempotency locks, and source-freshness rechecks.
- Forge KVS, SHA-256 evidence receipts, participant authorization, and event-triggered change markers.
- Rovo agent and MCP actions for read-only evidence, check proposals, and scoped Teamwork Graph discovery. Graph relationships never establish permission.
- Local deterministic and injected-platform regression tests. See [verification record](docs/VERIFICATION.md) for observed live versus local evidence; this is not a production readiness certification.

## Local development

```bash
npm ci
npm test
npm run build
# Authenticate with Forge; do not commit tokens or .env files.
npx forge register
npx forge lint
npx forge deploy -e development
npx forge install --site YOUR_TEST_SITE.atlassian.net --product jira -e development
npx forge install --site YOUR_TEST_SITE.atlassian.net --product confluence -e development
```

The public source manifest deliberately uses a placeholder app ID. Register your own app with `npx forge register` or restore your existing registered app ID from your private developer console before deploying. Use a separate lab. The standalone UI intentionally shows no fabricated data and needs the Forge bridge inside Jira.

## Documentation

- [Architecture and contracts](docs/ARCHITECTURE.md)
- [Judge and live-test walkthrough](docs/JUDGES.md)
- [Security and limitations](docs/SECURITY.md)
- [Verification and release evidence](docs/VERIFICATION.md)
- [Competition demo and submission](docs/SUBMISSION.md)

Never place secrets or non-synthetic user data in this public repository. The app uses Forge identity, not an administrator token. The administrator token used for initial provisioning is not a runtime dependency.
