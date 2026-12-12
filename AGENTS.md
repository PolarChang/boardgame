# Repository Guidelines

## Cost & Billing Guardrails

Before recommending, configuring, enabling, or deploying any feature, cloud service, database, storage tier, or third-party API that could incur ongoing or usage-based monetary charges (including GCP Cloud SQL, Cloud Run overages, Artifact Registry, GCS, paid LLM APIs, or paid SaaS tiers), explicitly inform the user of the expected cost model, whether a credit card / auto-overage applies, and any zero-cost alternatives, and wait for explicit user approval before proceeding.

## Production and Git Synchronization

When the user requests a production release, include the corresponding Git commit and push in the release workflow. Verify the actual production source and remote branch, preserve unrelated work, and report both the deployed version and pushed commit. If either side cannot be completed, report the mismatch explicitly; never imply deployment and Git are synchronized without checking.

## Context Management Preference

The user requests context compaction when context usage exceeds 40%. If a reliable context-usage signal and a supported compaction mechanism are available, follow this threshold. Do not invent a usage percentage or claim system compaction occurred without confirmation. When these capabilities are unavailable, minimize unnecessary reads and repeated output, and maintain a concise handoff summary at work-package boundaries containing the active objective, constraints, decisions, changed files, verification evidence, running jobs, and next action. Preserve essential evidence in project files; a written summary alone does not free the conversation context. This preference does not cancel work, reset budgets, or remove acceptance requirements.

## Project Structure & Module Organization

Keep production code in the repository's established source directories and place tests beside the code they cover or in the existing test directory. Treat game data, images, and other non-code resources as assets: keep them in their designated asset directories and avoid mixing generated output with hand-maintained files. Before adding a top-level folder, check whether an existing module already owns the concern.

## Build, Test, and Development Commands

Use the commands declared by the repository rather than introducing ad-hoc scripts. Start by checking the root manifest and documentation:

```powershell
Get-ChildItem -Force
Get-Content package.json          # JavaScript/TypeScript projects
Get-Content pyproject.toml        # Python projects
```

Run the documented build, test, lint, and local-development commands before submitting changes. If you add a command, document it in the relevant README or manifest script.

## Coding Style & Naming Conventions

Follow the formatting, linting, and naming patterns already used in the module you change. Keep indentation and line endings consistent with neighboring files. Use descriptive names: `player-count` for asset or configuration files when that pattern is used, `PlayerCount` for types/classes, and `getPlayerCount` for functions. Avoid unrelated formatting changes in feature or bug-fix commits.

## Testing Guidelines

Follow a **Thin UT + Strong SIT** strategy:
- **Daily fast check (`npm run check`)**: Runs `eslint` + pure Node logic unit tests (`npm run test:unit`, using `vitest.unit.config.ts` without `jsdom`). Add `.test.ts` unit tests only for pure algorithms, parsers, caching, auth/session boundaries, and hard-to-reproduce failure/rollback paths.
- **Core browser SIT (`npm run sit`)**: Runs parallelized Playwright System Integration Tests across real Next.js pages (`scripts/verification/sit.config.ts`). Prefer adding or extending SIT user journeys for UI and cross-page flows instead of writing thin `jsdom` component unit tests that mock `fetch`.
- **Pre-release gate (`npm run sit:release`)**: Runs production `build` + `sit` + real backend `verify:integration`.
- Name tests after the observable behavior, for example `calculates_score_for_completed_route`. Cover boundary cases and invalid inputs when practical, and report any test you could not run.

## Commit & Pull Request Guidelines

Make commits small and single-purpose, with imperative summaries such as `Add scoring validation` or `Fix setup turn order`. Pull requests should explain the change and its motivation, link the related issue when applicable, list validation performed, and include screenshots or recordings for visible UI or gameplay changes. Request review only when the branch is rebased or otherwise ready to merge.

## Configuration & Generated Files

Do not commit secrets, local environment files, dependencies, or generated build artifacts unless the repository explicitly tracks them. Use example configuration files for new settings and document required environment variables without including credentials.

## Personal Development Verification

Use the shared `personal-dev-verification` skill for implementation, fixes, verification and handoffs. Read `C:/Users/User/.codex/skills/personal-dev-verification/SKILL.md` when applying this workflow; do not duplicate its content here. If unavailable, report the missing skill and continue using these repository guidelines without claiming it was loaded.

- Keep observable acceptance criteria and actual verification results in the existing task record. Small tasks may use the current conversation; do not create a parallel tracker.
- Frontend: `D:/Boardgame`; related knowledge backend: `D:/BoardGameRules`. Read the backend's own instructions before changing it.
- Use the declared `test`, `lint`, `build`, `test:knowledge-integration` and `check:knowledge-quality` scripts as appropriate to the task and existing required checks. Minimal verification does not waive required project checks.
- For knowledge delivery, follow `docs/knowledge-delivery-workflows.md` and `docs/knowledge-quality/delivery-work-package-controls.md`; record current trial results in `docs/knowledge-quality/delivery-trial-v1.md`. Integration setup is in `docs/knowledge-integration.md`. Preserve their budgets, stopping conditions and quality gates.
- Separate real integration, browser observations, user-reported results and simulated checks. Build or unit-test success alone does not establish a user flow or answer quality. Do not start model consumers, incur new fees or deploy merely to read saved answers.

## Website Implementation Workflow

For rules Q&A retrieval, generation, verification or saved-answer contracts, use `boardgame-rule-grounding`. Its maintained project source is `docs/knowledge-quality/boardgame-rule-grounding/SKILL.md`; the installed copy is `C:/Users/User/.codex/skills/boardgame-rule-grounding/SKILL.md`. If the installed skill is unavailable, read the project source directly. Use `llm-evaluation` for evaluation design and `rag-implementation` only for relevant retrieval engineering. Their defaults do not override this repository's budgets, quality gates or verification mechanism. See the adoption section in `docs/knowledge-delivery-workflows.md`.

For website UI implementation, redesign, and interaction changes, follow `docs/website-implementation-workflow.md`. Select skills by stage, preserve the confirmed visual direction, and verify observable user flows. This workflow supplements the existing knowledge delivery controls and does not replace their quality gates or budgets.

## Required Verification Mechanism

The user adopted `docs/verification-mechanism.md` on 2026-11-19. Read and strictly follow it for future implementation, fixes, reviews and verification. Existing workflows may supply tools and environment constraints, but cannot replace its evidence-based completion criteria.

- Define observable acceptance criteria before implementation; select affected feature cards and reliability checks from the diff. Use property and differential tests where applicable, rather than adding them indiscriminately.
- Use `npm run verify` for the implemented browser flows when affected; see `scripts/verification/README.md` for fixture boundaries and evidence. Changes to this harness or its judging checks also require `npm run verify:calibrate`. These commands supplement the existing required checks; they do not establish real backend integration or model-answer quality.
- For affected management login, source authorization or publication flows, also run `npm run verify:integration` against the isolated real Next.js/FastAPI/SQLite environment. Keep its evidence separate from fixture E2E, HTTP-only smoke and answer-quality evaluation.
- Changes to the F05 verifier or its fault injection/judging logic also require `npm run verify:integration:calibrate`. Intentional failures count as caught defects only when the calibration summary confirms the expected case and assertion; an ordinary failed run is not a successful calibration.
- For affected manuscript/page-link/recommendation contracts run `npm run verify:properties`; recommendation conversion changes also require `npm run verify:differential` with the recorded immutable base and seed. Do not normalize away semantic differences or treat a changed oracle as evidence for the same change.
- PDF source/viewer changes require `npm run verify:pdf`; retain and report any failing native-viewer checks. CI observation reads rules from the immutable base, never candidate rules. `wouldBlock` is advisory in observe mode; candidate-produced artifacts do not establish trusted execution, and local replay does not establish a GitHub Actions run.
- Run the changed system. Changes affecting a user-facing flow require actual browser end-to-end execution of the affected task, including relevant failure and boundary cases. Static analysis, component tests, API smoke and build success do not substitute for this.
- When a flow crosses frontend, backend, storage or authorization boundaries, verify those affected boundaries in an isolated environment. Label mocked browser tests separately from real frontend/backend E2E. Verify persisted changes by reading them again; verify citations by opening and checking the source.
- Record the tested version, environment, data, steps, expected and actual results, and evidence in the existing task record. Distinguish PASS, FAIL, NOT_RUN and INCONCLUSIVE. Rerun affected checks after relevant changes.
- Missing tools, data or authorization must be reported as an explicit verification gap. Continue independent authorized work, but do not claim full completion while necessary acceptance conditions remain unverified. Do not silently downgrade E2E to static inspection.
- Preserve failures; after three unsuccessful correction rounds, present the concrete failure and attempts for human judgment. Do not weaken assertions, add arbitrary sleeps or retry until green.
- Keep judging rules independent from the change being judged; surface changes to checks and expected results explicitly. Turn meaningful misses into regression cases and periodically check that verifiers detect known defects without flagging valid controls.
- These development requirements apply now. Automated commit/CI enforcement remains unimplemented and starts in observe mode when introduced; that status does not waive the required development verification. Documentation-only changes require appropriate document checks, not unrelated product E2E.

## Cross-Agent Supervision & Quota Handoff (Antigravity ↔ Codex)

For two-stage mutual supervision (Stage 1 pre-implementation spec & test-scope review, Stage 2 post-implementation independent verification review) and low-token/interrupted task handoffs between Antigravity and Codex, use `agent-handoff-supervision`:

- Maintained canonical source: `docs/agent-handoff-supervision/SKILL.md`; workspace copies: `.agents/skills/agent-handoff-supervision/SKILL.md` and `.codex/skills/agent-handoff-supervision/SKILL.md` (keep synced via `node scripts/handoff/handoff.mjs sync-skills` and verify with `npm run handoff:check-skills`).
- Runtime handoff and supervision commands: `npm run handoff`, `npm run handoff:status`, `npm run handoff:brief`, `npm run handoff:verify`. Ephemeral snapshots live in `tmp/handoff/` (`state.json`, `history.jsonl`, `LATEST.md`); keep durable acceptance criteria and verification results in the existing task record rather than creating a parallel tracker.
- Switching agents never resets cumulative strategy-round, fix-round, active-time, or model-dispatch budgets, and self-review cannot satisfy Stage 1 or Stage 2 peer supervision.

## Autonomous Delivery Flow (Discuss → Autonomous Build & Verify → Release Review)

For standard feature development, UI changes, and bug fixes, follow `.agents/skills/autonomous-delivery/SKILL.md`:

- **Stage 1 (Single Upfront Gate)**: Align requirements, observable Acceptance Criteria (AC), cost impact (`$0` or explicit approval), and verification scope once upfront. Wait for one user confirmation (`確認` / `開始`) before executing.
- **Stage 2 (Autonomous Execution)**: Implement code + tests, run `npm run ci:gate` (smart tiered CI: `lint`, `test:unit`, `build`, `sit`, plus auto-selected `verify:integration` / `verify:pdf` / `verify:properties` / `verify:differential` / `verify:meeting`; use `npm run ci:gate:full` for full mode), then run an **independent Black-Box QA** pass (browser subagent testing only against ACs on desktop & mobile without reading implementation code). Auto-fix failures up to 3 rounds without interrupting the user.
- **Stage 3 (Release Review)**: Present a single Release Review package with changed files, `tmp/ci-gate/latest.md` results, and Black-Box QA evidence, then wait for explicit user approval.
- **Stage 4 (Release)**: After approval, commit the delivery cleanly and push to `origin main` (triggering Vercel / GitHub Actions auto-deployment), reporting the pushed commit SHA and branch.
