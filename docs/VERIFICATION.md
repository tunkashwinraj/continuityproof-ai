# Verification record (public, redacted)

This record reports observed results, not an assurance or competition score. Tenant identifiers, account IDs, actual fixture keys and raw receipts are retained only in the owner's private release evidence.

## Automated and platform validation

- 37 deterministic and injected-platform regression tests passed; production UI build and Forge lint passed. Coverage includes missing and duplicate checks, wrong actor, explicit permission denial, source version change, unauthorized viewer, fixture mismatch, write confirmation, uncertain transition, observed outcome mismatch, duplicate mutations, remediation/retest and expiry.
- GitHub Actions passed on the initial public source release (commit c20275a). The later Teamwork Graph compatibility fix must be evaluated against the corresponding release commit; do not imply that prior CI tested the newer source.
- Registered Forge app deployed to development and production. Forge CLI reported eligibility for Runs on Atlassian, not formal certification; app uses Forge storage and Atlassian APIs without a custom external backend.

## Installed-app acceptance

- Development: two configurable contracts, approved against actual Confluence policies, exercised in a dedicated Jira lab. A failed prerequisite prevented a permitted synthetic transition; independently reading Jira confirmed the issue remained in its original status. The app created a real corrective issue; after the prerequisite was corrected, a fresh fixture was transitioned and all ten checks passed. A real Confluence policy version change marked earlier valid verification outdated.
- Production: an actual vendor onboarding execution passed all ten checks, including Jira's acceptance of the transition and a separate post-transition read.
- Independent fresh-site production installation: the official Forge distribution link installed Jira and Confluence. The site initially had no app contracts, demonstrating a fresh isolated installation. Atlassian Administration showed the Runs on Atlassian label and Up to date version 2.2.0. A newly configured contract against local policy and workflow identifiers ran successfully; nine required checks passed and the optional, absent prerequisite was NOT_TESTED. Approximate fixture-creation-to-completion wall time was 12 seconds, including manual interaction; this is not a claim of enterprise-wide time savings.
- Teamwork Graph: live production context query on the independent site returned a successful response with one visible policy contributor and zero assigned Jira work items. The contributor was offered as a candidate, not treated as authorization. Earlier schema/operation-name errors were corrected in the release source.
- Native Rovo: ContinuityProof Engineer listed contracts and inspected real evidence in the independent installation, accurately returning the actual execution ID, fixture, policy revision, workflow transition, independently observed target status and optional NOT_TESTED prerequisite.
- Two-identity negative access: actual Confluence permission endpoint explicitly returned true for the owner and false for a separate invited lab identity on the same restricted synthetic policy. The installed production app disabled preflight/execution for the owner when a different executor was designated. A separate backup-account Forge invocation and access restoration/retest have not yet been independently verified.
- Native MCP manifest references three read-only actions; Forge accepted the module. On the independent installation, Connected Apps Details confirmed external MCP tools Enabled. An unauthenticated protocol initialize to the official app MCP endpoint returned the expected HTTP 401 OAuth challenge. A standalone authorized external tool call has not yet been verified. See judge guide for setup. A Rovo chat test must not be presented as an independent external MCP test.

## Boundaries and remaining gates

An installed-app verified receipt proves only the approved revision, named actor, synthetic fixture, scoped checks and observed state at the recorded time. It does not prove that an entire business can recover from an outage or validate external systems. Public demonstration published at https://youtu.be/ZvMlDPz6yPs; YouTube confirmed Public and Published and the watch page showed the 3:29 video player. No independent enterprise pilot or human feedback study or Devpost submission is represented as completed. No 100/100 or winning claim is made.
