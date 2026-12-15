# Agent Ground Rules

This repository uses OpenSpec. These rules add a thin orchestration layer; they
do not replace OpenSpec skills or the `spec-driven` schema.

## 1. Workflow

`explore` (optional) -> `propose` -> **USER APPROVAL** -> `apply` -> `verify` -> `archive`

- After `propose`, stop and wait for the user to say **continue** before
  `apply`. No exceptions.
- Do not skip `verify` before `archive`.
- If `openspec/config.yaml` context is still the placeholder, ask the user to
  fill it before proposing; do not invent project facts.

## 2. Risk tiers

Choose one tier at the start and write it in the proposal.

| Tier | Use when | Required process |
| --- | --- | --- |
| S — small | Local, low-risk, few files | Proposal + tasks only; skip design; 1 agent |
| M — medium | Normal feature or multi-file change | Full workflow; separate verifier at the end |
| L — large/risky | Architecture, data, security, or irreversible changes | Full workflow + ADR + independent review by another model/agent |

Process weight must match risk, not apply uniformly.

## 3. Lightweight orchestration

- **Orchestrator** = the main agent. Owns the plan, splits tasks, guards the
  approval gate, and reports to the user.
- **Roles**: planner, implementer, verifier. Roles are not permanent agents.
- Spawn a subagent only when work can run in parallel, needs a clean context,
  or needs independent review.
- Apply in waves based on `depends` in `tasks.md`. Tasks may run in parallel
  only if dependencies are done **and** files do not overlap. When in doubt,
  run sequentially. Maximum 3 parallel implementers.
- On tiers M and L, the verifier is always separate from the implementer.
- **Model routing**: use a cheap model for explore/search/summaries, a strong
  model for design/review, and a coding model for implementation. Do not
  hardcode model names; treat this as guidance.

## 4. Subagent handoff format

Mandatory, short, not a transcript:

```text
Task: <id> | Status: done/blocked
Changed: <files>
Evidence: <test command + result>
Blocker: <if any>
```

## 5. Failure rules

- Task fails: retry at most once with a different approach, then stop and report.
- Verify fails: back to the implementer, max 2 rounds, then escalate to the user.
- File conflict between implementers: the second one stops; run sequentially
  instead.

## 6. Verify before archive

Verify is mandatory before archive:

- Specs are met.
- Tests were actually run.
- Anything unverified is stated honestly.

Never claim done without evidence.

## 7. Approval gate

The approval gate always applies to: deleting data, deploying, sending
messages/email, financial transactions, changing account settings, and any
irreversible operation.

## 8. Git

- One branch per change.
- Commit per task group.
- Do not commit unless the user asks.
