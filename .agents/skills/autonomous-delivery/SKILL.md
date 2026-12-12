---
name: autonomous-delivery
description: Spec-locked, single-pass autonomous development, smart CI/SIT verification, black-box QA, single-handoff Codex review, post-delivery retro, and production escape analysis for D:/Boardgame.
---

# Autonomous Delivery Flow (`D:/Boardgame`)

**Core Principle**: Eliminate multi-round ping-pong between the user and agents by **locking the complete Test Matrix BEFORE coding starts**, executing strictly against that frozen plan, handing off a single complete report for peer review, and improving the checklist via post-delivery retro & production escape analysis.

---

## Stage 1: Upfront Spec & Frozen Test Matrix (Lock Before Coding)

1. Read `docs/delivery-test-checklist.md` to pull in all permanent regression checks relevant to this change (e.g., dark-mode inner modals/overlays, numeric boundaries/keyboard, auth/API contracts).
2. Clarify genuine ambiguities in **at most one consolidated round** of questions.
3. **Capture "Before" Visual Baseline (for UI/UX tasks)**: Whenever the request involves visible UI, styling, or interaction changes, capture current-state screenshots (`before-*.png`) and attach them during Stage 1 discussion and to the Plane card (`npm run plane -- attach --file <png> --optional`) so before/after comparison is crystal clear.
4. Write the **Frozen Delivery & Test Contract** (save to `tmp/plane/task-desc.md` if Plane is enabled):
   - **Scope**: Exact areas/files to change and explicit non-goals.
   - **Frozen Test Matrix (TC-1, TC-2, ...)**: Exact pages, components, states, boundary values, viewports (`1440×900` & `390×844`), and assertions to verify.
   - **Automated CI Tier**: `npm run ci:gate` (smart tier) or `npm run ci:gate:full`.
   - **Cost Impact**: Confirm `$0` or request explicit approval per `AGENTS.md`.
   - **Release Target**: Post-approval `git commit` + `git push`.
4. *(Optional, for dual-agent tasks)* Run **one-shot Stage 1 Spec Review** via Codex BEFORE coding:
   - `npm run review:codex -- --stage spec --plan tmp/plane/task-desc.md`
   - Fold any valid missing test cases directly into the Frozen Test Matrix NOW so they are never raised as surprises after coding.
5. Wait **once** for user confirmation (`確認` / `開始`). Once confirmed, the **Test Matrix is frozen** — create the Plane card (`Todo` → `In Progress`) and enter Stage 2 without interrupting the user.

---

## Stage 2: Execute Strictly Against Frozen Test Matrix & Build Complete Report

1. **Implement & Add Tests**: Implement the feature/fix and write unit tests + SIT tests covering every TC in the Frozen Test Matrix.
2. **Run Unified Smart CI Gate**: Run `npm run ci:gate` (and `D:/BoardGameRules/.venv/Scripts/python.exe scripts/ci_gate.py --backend-only` if backend also changed). Auto-fix any CI failure cleanly (max 3 rounds).
3. **Run Black-Box QA**: Against the live isolated server (`http://127.0.0.1:3026`), verify every TC in the Frozen Test Matrix on desktop (`1440×900`) and mobile (`390×844`), capture evidence screenshots, and verify zero uncaught page errors. Stop temporary servers cleanly afterward.
4. **Compile One Complete Delivery Report**: Map every TC-1..TC-N to `PASS`/`FAIL`, attach `tmp/ci-gate/latest.md`, changed files, and screenshot paths.

---

## Stage 3: Single-Pass Peer Verification & Release Review (No Ping-Pong)

1. *(When Codex CLI is enabled)* Run **one-shot Stage 2 Contract Verification** strictly against the Frozen Test Matrix:
   - `npm run review:codex -- --stage verify --plan tmp/plane/task-desc.md --files <scoped-files>`
   - Codex judges **only** against the Frozen Test Matrix, regressions, and security. Out-of-scope ideas go into `Non-Blocking / Follow-up` (new Plane backlog card) and **never** trigger extra handoff rounds.
   - Only if a genuine Frozen-Matrix violation is found: fix once, re-verify, and update the single report.
2. **MANDATORY — Submit Release Review + Final "After" Screenshots to Plane (Primary Review Surface)**:
   - Uploading final post-test UI screenshots (`after-*.png`, covering desktop, mobile, and key interactive states) to the Plane card via `npm run plane -- attach --file <png>` is a **hard mandatory gate** for any UI/UX task — **do NOT ask for Release approval without attaching the final visual evidence**.
   - Post the complete final Release Review report (`npm run plane -- stage --stage in_review --file <report.md> --optional`).
3. In chat, keep the message concise and always include the direct Plane card link (`https://app.plane.so/<workspace>/projects/<projectId>/issues/<workItemId>`) so the user can review everything directly on Plane and reply **Release**.

---

## Stage 4: Release Execution (Post-Approval Only)

1. Verify target branch (`main` or user-specified branch), preserve unrelated dirty files, commit cleanly, and push.
2. Sync Plane card to `Done` with the pushed commit SHA (`npm run plane -- stage --stage done --comment "Released: <SHA>" --optional`).

---

## Stage 5: Post-Delivery Retro & Production Escape Analysis

1. **One-Shot Post-Delivery Retro**: After delivery completes, run a single concise retro (`npm run review:codex -- --stage retro --context "..."`) and record 1-3 concrete process improvements in `docs/delivery-test-checklist.md` so the next task runs even smoother with fewer handoffs.
2. **Production Escape Analysis (Whenever a Post-Release Bug Appears)**:
   - Do **not** just patch the bug.
   - First document in `docs/delivery-test-checklist.md` (Section III):
     1. Root cause of the escaped bug.
     2. **Why Stage 1's Frozen Test Matrix failed to cover it.**
     3. The permanent checklist item + automated regression test added so the same class of bug is caught upfront in Stage 1 forever.
