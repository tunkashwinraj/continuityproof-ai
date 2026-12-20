# Judge walkthrough (5–8 minutes interactive)

## Setup

Use a dedicated Jira project named ContinuityProof Lab or equivalent test/sandbox project, task workflow To Do → Done, and Confluence space with visible policy pages. Install both Jira and Confluence products for the app. Grant normal product access to a test executor; optional distinct owner and executor. Open Jira Apps → ContinuityProof AI. The dashboard initially contains no fabricated data.

### Scenario 1: vendor onboarding

1. Choose the Vendor onboarding template; select CPLAB or your own test project and Task. Set expected final status Done. Enter the numeric vendor policy page ID. Click Inspect to see actual version. Set designated executor. For a single judge self-test, disable role separation and select your own account; this does not establish separate-employee proof.
2. Set required field to `description`, required text `synthetic vendor`, and optional prerequisite key/expected status (a synthetic prerequisite task already at Done). Confirm lab and save draft. Approve current version.
3. Open Test laboratory → Create fixture → Confirm. The app creates a clearly labeled synthetic Jira issue and stores the exact ID. Run read-only preflight, which must remain NOT_TESTED overall even if all preparatory checks pass.
4. Execute and verify → Confirm. Inspect actual permission, Jira transition and observed status. In Evidence, select the execution receipt; verify the record in Jira and export JSON. A VERIFIED status must accompany actual required check passes.
5. On a fresh contract or new revision, set `requiredField=assignee`, with no required text. Create a new fixture and remove its assignee in Jira (if assigned by default). Execute should record required-field FAIL and no transition. Create remediation; assign the synthetic record using Jira; use a new fixture with the appropriate assignee and perform a full retest. Or configure a synthetic prerequisite in To Do while expecting Done, remediate prerequisite and retest. These are deterministic negative cases.
6. Edit the vendor policy in Confluence. Refresh the dashboard. Prior verified evidence must become OUTDATED. Edit a new revision, approve current version, create fresh fixture, and retest.

### Scenario 2: employee onboarding

Repeat with Employee onboarding template, matching policy page and description text `synthetic onboarding`. Demonstrate a separately configured actor or dependency. Change the actual test inputs; do not use hard-coded fixture results. For two-user testing, owner creates and approves contract for second account; second account signs in, opens app, chooses contract and preflights. A process owner who is not the designated executor cannot execute. Test permission denial using a deliberately restricted lab project or explicit Confluence page restriction only for that test user, then restore the intended access and retest. A 403/404 with no explicit permission result is UNKNOWN, not a confirmed denial.

## Optional integrations

- On Processes, query Teamwork Graph for assigned work and Confluence policy contributor relationships. Select a visible contributor as an executor candidate only after owner review. If Graph returns a partial error, show partial status honestly.
- Rovo: find `ContinuityProof Engineer`, ask it to list accessible contracts, inspect a contract ID, then propose readiness checks for a policy. It should explain actual current evidence and distinguish unknown/stale from pass. It cannot approve or execute.
- Use native MCP tool discovery where available; invoke list, inspect, and proposal. It must be read-only and maintain the invoking identity. Actual Rovo/MCP execution must be tested separately from the manifest deployment.

## Independent site setup

Use your own lab project and policy page IDs; the app discovers current project metadata and workflow statuses. Tenant-specific evidence is excluded from public source.

## External MCP client (preview)

The deployed app declares three read-only actions in the native `rovo:mcp` module. For an independent external test, the site administrator must enable the desired tools on the installed Forge app in Atlassian Administration → Apps → Sites → your site → Connected apps → app details. Configure an MCP-compatible client with `https://mcp.atlassian.com/forge/<your-registered-app-uuid>`, then complete Atlassian OAuth consent on the test site. List contracts and inspect the chosen contract using its UUID. A tool result must match the UI receipt and preserve the current actor's scope. External exposure is per installation and disabled by default; this procedure is not a claim that an external invocation has been validated. See [Atlassian Rovo MCP manifest reference](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/).
