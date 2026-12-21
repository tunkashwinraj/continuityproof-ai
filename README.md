# ContinuityProof AI

**Operational workflows deserve tests, not guesses.** ContinuityProof is an Atlassian-native readiness verification platform. It turns a documented process into an owner-approved operational readiness contract, checks the designated actor's real authority and prerequisites, executes a tightly scoped synthetic Jira transition, independently reads the outcome, and records revision-bound evidence. A stale policy, missing source, denied permission, or incomplete execution is never a verified result.

## December 20 hardened production release

**Judges: use the [complete hardened source archive](ContinuityProof_AI_Hardened_Public_Source.zip)**. It contains the exact public-safe implementation of the deployed upgrade (the manifest app ID is a placeholder), the updated judge walkthrough and hardening report. The main working tree is the December 19 baseline; the archive and [reproducible patch](ContinuityProof_AI_Hardening.patch) are the canonical December 20 release source. The [hardened release CI](https://github.com/tunkashwinraj/continuityproof-ai/actions/workflows/hardened-release.yml) verifies archive and patch hashes, applies the patch to base commit ec642e3, compares the resulting source to the archive, then tests and builds it. Extract the archive and run npm install --no-audit --no-fund, npm test, and npm run build. The inherited dependency lock requires npm install rather than npm ci.

December 20 live verification: 54 local automated tests passed, Vite build and Forge lint passed, production deployed, and a separate installed tenant executed nine required checks successfully. A 10/10 live receipt was invalidated when required synthetic issue information changed, without rewriting historical evidence. Three native Rovo tools were exercised on the independent production site. December 21: external MCP OAuth, initialization, discovery of three tools, and a real read-only `list-readiness` call were verified by the owner in MCP Inspector on the independent evaluation site. The response correctly returned STALE for expired current evidence while retaining a historical VERIFIED receipt. Two other external calls and second-identity end-to-end recovery remain unverified. The separate paid Marketplace copy is submitted for review, not approved: [ECOHELP-201214](https://ecosystem.atlassian.net/browse/ECOHELP-201214). The original free judge release is unchanged.

**[Final public Codegeist demo (3:19)](https://youtu.be/SLSp_lsdlTE)** · [Marketing website](https://continuityproof-ai.plumpig512.chatgpt.site/) · [Source verification CI](https://github.com/tunkashwinraj/continuityproof-ai/actions/runs/50641400102).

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
npm install --no-audit --no-fund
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
