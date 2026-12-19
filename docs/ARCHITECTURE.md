# Architecture & Operational Readiness Contracts

## Trust boundary

```mermaid
flowchart LR
  UI[Jira global page] -->|Forge bridge| Resolver[Identity-bound resolver]
  Rovo[Rovo agent / MCP read-only actions] --> Resolver2[Action identity guard]
  Resolver --> Service[Contract and verification service]
  Resolver2 --> Service
  Service --> Domain[Deterministic rules and SHA-256]
  Service -->|asUser| Jira[Jira records, permissions, transitions]
  Service -->|asUser| Conf[Confluence policy and access]
  Service -->|asUser| Graph[Teamwork Graph discovery]
  Service --> KVS[Forge tenant-isolated KVS]
  Events[Jira and Confluence change events] --> KVS
```

The AI is an explanatory and proposal layer. Deterministic results are based on platform responses. No model is permitted to stamp a PASS. The frontend receives structured resolver data; errors are surfaced as errors or UNKNOWN, not invented measurements.

## Contract and storage

An Operational Readiness Contract has an ID, revision, title, owner and designated executor, explicit separation rule, dedicated Jira project, non-subtask issue type, policy ID and approved version, optional dependency issue and exact expected status, required field and optional literal text, target status, expiry hours, approval time and digest. Only its owner may edit or approve. Editing produces a new draft revision; the service reads Confluence's current version on approval. Participant-only access is enforced before contract operations. An executor must use their own session.

KVS namespaces: `contract:<id>`, `revision:<id>:<revision>`, `fixture:<id>`, `fixtureop:<contract>:<request>`, `execution:<fixture>`, `run:<contract>:<run>`, `remediation:<contract>:<digest>`, `change:page:<id>`, `change:issue:<key>`. Storage is scoped to an installation; list and history currently cap at 200 records, with paginated KVS reads. Evidence is a snapshot, not a cryptographic external attestation. Digests reveal payload modifications, but an administrator with storage write access is not excluded by a digest alone.

## Ten checks

| Check | Source and success criterion |
|---|---|
| SOURCE_ACCESS | Confluence explicit permission check for invoking executor |
| SOURCE_VERSION | Current Confluence version equals owner-approved version |
| JIRA_PERMISSION | Jira reports both Browse Projects and Transition Issues for fixture |
| DEPENDENCY_STATUS | Optional prerequisite issue exact status ID |
| REQUIRED_FIELDS | Read fixture field, assert presence and optional literal text |
| TRANSITION_AVAILABLE | Exactly one eligible transition to target, no unprovided required transition fields |
| SEPARATION_OF_DUTIES | Logged-in executor equals designated account, distinct if required |
| EXECUTE_TRANSITION | Explicitly confirmed mutation accepted by Jira under user's session |
| OUTCOME_ASSERTION | Independent read finds expected status on exact registered record |
| FRESHNESS | Recheck contract version, current policy, prerequisite after execution; later reads and events mark evidence stale |

All required rows must PASS, with actual execution and independent outcome. An optional dependency may be untested. A preflight can find blockers but never verifies the entire process. Failure takes precedence, stale/unknown remain nonverified, and absent rows remain NOT_TESTED. A user may see only the contracts for which they are owner or designated executor.

## Lifecycle

Draft > owner approval (freeze policy version) > register fixture > designated actor preflight > explicit confirmation > second preflight > atomic execution claim > transition > independent final read > post-execution policy/prerequisite read > persist receipt > monitor source changes > remediate > fresh fixture/retest. The `execution` claim prevents blind replays after timeout. A new fixture is required for retesting a completed/uncertain write. Remediation has its own idempotency claim. A closed remediation does not create evidence.

## Integration reference

- Jira REST: https://developer.atlassian.com/cloud/jira/platform/rest/v3/
- Confluence v2: https://developer.atlassian.com/cloud/confluence/rest/v2/
- Forge KVS: https://developer.atlassian.com/platform/forge/runtime-reference/storage-api/
- Rovo: https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent/
- Teamwork Graph: https://developer.atlassian.com/platform/forge/teamwork-graph/

Use actual Graph response if available; partial/empty/unavailable results are not permission evidence. The native Rovo agent uses scoped evidence and read-only proposals; the MCP module exposes the same read-only tools. The policy rule generator supplies typed suggested checks, not automatically trusted requirements. The app cannot test arbitrary external business systems or custom transitions that require extra field inputs in this release.
