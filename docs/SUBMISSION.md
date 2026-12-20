# Codegeist submission package

## Product pitch

**ContinuityProof AI — operational workflows deserve tests, not guesses.** A procedure may look complete while its backup cannot actually perform the necessary action. ContinuityProof converts a documented workflow into a revision-bound readiness contract, checks the named user's real permissions and dependencies, executes a synthetic Jira workflow action, independently verifies the state, records evidence, and links corrective work. A later policy edit invalidates the old proof. It is continuous operational verification inside Atlassian, not an AI dashboard or handover generator.

## Why this is differentiated

Existing continuity and handover tools address dependencies, knowledge and exercises. This is not a claim to have invented continuity testing. Its distinction is a deterministic contract with scope, actor, source version, actual allowed synthetic execution, independent observed outcome, evidence TTL, and failed/unknown/outdated states. Evidence receipts and direct Jira remediation create a test–fix–retest loop. Rovo and Teamwork Graph aid discovery/explanation but never determine a pass.

## Five-minute demo outline (record actual running app, no simulated proof)

- 0:00–0:35 — Show a real policy and Jira lab project. Introduce the difference between a documented process and an executable process.
- 0:35–1:10 — Create and approve vendor onboarding contract, select actual named actor and target workflow, inspect policy version, optionally show Graph discovery.
- 1:10–2:05 — Show a real blocking preflight: wrong prerequisite/permission or missing required field. Show precise observed evidence and no mutation.
- 2:05–3:15 — Create remediation, correct only the synthetic lab issue, create fresh fixture, execute the authorized transition, show actual final status and receipt. If using separate actor, show their real login/session; label self-test honestly.
- 3:15–3:55 — Edit the Confluence policy and refresh dashboard to show verification becomes outdated rather than remaining green.
- 3:55–4:35 — Ask native Rovo to explain the evidence and proposed next steps; show native MCP tool only if independently tested. Explain why AI does not decide PASS.
- 4:35–4:55 — Show evidence history and summarize the operational test–fix–retest cycle.

## Devpost draft (paste after live verification)

**Inspiration:** A documented workflow does not guarantee somebody can execute it; hidden permission, dependency, and policy mismatches cause operational fragility.

**What it does:** It defines approved readiness contracts, checks live Jira and Confluence evidence, performs an explicitly authorized synthetic transition, verifies the final state independently, records scoped evidence, and flags outdated results for retest.

**How we built it:** Atlassian Forge Custom UI, Jira and Confluence REST, Forge KVS, deterministic JavaScript checks, Rovo agent and MCP read-only actions, and Teamwork Graph discovery. The app is designed to run inside Atlassian without a custom backend or external model credentials.

**Challenges:** Keeping AI separate from proof; constraining writes to exact synthetic fixtures; preserving actor identity; treating missing evidence as unknown rather than success; invalidating evidence on a policy change.

**What's next:** Extend contracts to multi-step transitions and external systems with explicit permissions, more granular configuration freshness, role coverage reporting and enterprise pilot validation. Do not claim market-leading or world-first results without independent evidence.

## Submission checklist

- [x] Production Forge deployment and installation verified.
- [x] Test app distribution enabled for judges; real independent install link.
- [x] Two configurable live workflows tested.
- [ ] Separate backup account executes denial/recovery under its own session; administrative permission differential and owner guard verified.
- [x] Native Rovo and Teamwork Graph live on fresh-site installation.
- [ ] External MCP OAuth and read-only invocation validated (native module deployed).
- [x] 3:29 narrated video assembled from sequential captured actual app states, explicitly edited for length.
- [x] Public YouTube demo published and watch page checked: https://youtu.be/ZvMlDPz6yPs (3:29).
- [ ] Demo testing steps and app install instructions linked in Devpost.
- [ ] Verify exact current Devpost eligibility, categories, bonuses, deadlines and required fields before submission at https://codegeist2026.devpost.com/.
- [ ] User reviews final materials and submits; never represent missing tests as done.

Judging priorities: implementation clarity and actual live evidence; purposeful UX; concrete operational pain and measurable experiment; innovative scoped proof rather than AI speculation; concise reproducible presentation. No score or prize can be guaranteed.
