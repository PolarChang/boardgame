---
name: agent-handoff-supervision
description: Dual-agent mutual supervision (two-stage pre-spec and post-implementation independent review) and low-token/crash-safe handoff protocol between Antigravity and Codex for D:/Boardgame and D:/BoardGameRules. Activate whenever starting a supervised work package, reviewing the peer agent's spec or implementation, checkpointing above 40% context or low token quota, or taking over an interrupted/handed-off task.
---

# Antigravity ↔ Codex 雙階段互相監督與低額度無損交接協定

目標：讓 **Antigravity** 與 **Codex** 在共用本機工作區（`D:/Boardgame` 與相鄰 `D:/BoardGameRules`）時，能落實**雙階段獨立監督**（開工前審驗收條件、完工後審實作證據），並在任一方 **Context 超過 40% 或 Token／額度吃緊、甚至中途斷線** 時無損交接給另一方接手。

## 1. 專案接入與不可違反原則

- 權威來源：`docs/agent-handoff-supervision/SKILL.md`；工作區同步副本位於 `.agents/skills/agent-handoff-supervision/SKILL.md`（Antigravity）與 `.codex/skills/agent-handoff-supervision/SKILL.md`（Codex）。修改後須執行 `node scripts/handoff/handoff.mjs sync-skills` 與 `npm run handoff:check-skills` 確保三處雜湊一致。
- 嚴格遵循 `AGENTS.md`、`docs/verification-mechanism.md` 與 `docs/knowledge-quality/delivery-work-package-controls.md`：
  1. **不另建平行任務追蹤系統**：`tmp/handoff/`（`state.json`、`history.jsonl`、`LATEST.md`）僅為執行期交接快照與審核雜湊鎖；正式驗收條件與最終交付結果必須寫回既有任務紀錄（如 `docs/verification-mechanism.md` 或 `docs/knowledge-quality/delivery-trial-v1.md`）。
  2. **跨代理換手絕不重置預算與輪次**：預設每包最多 **2 輪策略修改**、**3 輪失敗修正**、**90 分鐘主動工程**、**0 次模型派送**（除非明確授權）。換手時由 `state.json` 強制累加繼承，禁止調降或以 `--force` 洗白額度。
  3. **禁止自查冒充獨立審查**：Stage 1（規格與測試範圍審查）與 Stage 2（實作與驗證證據獨立審查）的 `reviewer` 必須是另一方代理（`antigravity` ↔ `codex`）或維護者（`human`）。
  4. **防止變更替自己降低標準**：只要工作包動到 `AGENTS.md`、`docs/verification-mechanism.md`、`scripts/verification/**`、`scripts/handoff/**`、`vitest.config.*` 或 `package.json`，腳本會自動標記 `humanReviewRequired: true`，代理互審通過後仍須交由維護者最終確認。

---

## 2. 雙階段互相監督標準流程

### Stage 0：發起方固定範圍與可觀察驗收條件（改程式前）
發起方（例如 `antigravity`）盤點需求與 diff 觸發表後，先建立工作包並鎖定基準雜湊：

```powershell
node scripts/handoff/handoff.mjs init `
  --id "WP-EXAMPLE-20261125" `
  --author antigravity `
  --task-record "docs/verification-mechanism.md" `
  --objective "一句話寫清楚使用者完成什麼" `
  --out-of-scope "明確不在本包的項目" `
  --criterion "成功路徑的可觀察結果與資料集合" `
  --criterion "失敗與邊界情況的可觀察行為" `
  --checks "test;lint;build;verify"
```

接著請使用者將 `tmp/handoff/LATEST.md` 最下方的審查提示交給另一方（例如 `codex`）。

### Stage 1：開工前「驗收條件與測試範圍」監督（Peer Spec Review）
監督方執行：
1. 讀取 `tmp/handoff/LATEST.md`、相關原始碼與 `docs/verification-mechanism.md` 的功能地圖／diff 觸發表。
2. 檢查：(a) 驗收條件是否為**可觀察的使用者結果**（而非「build 成功」或從新程式反推答案）；(b) 必驗失敗／邊界是否齊全；(c) `requiredChecks` 是否漏掉受影響的 `verify`、`verify:integration`、`verify:pdf`、`verify:properties` 或 `verify:differential`。
3. 寫入裁定（若漏列檢查可用 `--add-checks` 補齊）：

```powershell
node scripts/handoff/handoff.mjs review-spec `
  --reviewer codex `
  --verdict APPROVED `
  --notes "已核對 F01/F04 邊界與必要檢查清單"
```
- 裁定為 `APPROVED` 後，實作方才可開始修改產品程式；若事後修改驗收條件，`specHash` 改變會自動使 Stage 1 失效。

### 實作期間：預寫式檢查點（Write-Ahead Checkpoints）
**不要等到 Token 快用完才存檔**。實作方在以下時間點必須執行 `checkpoint`：
1. 完成一組邏輯修改、準備跑測試前；
2. 跑完驗證或發生第 N 輪失敗修正時（務必加 `--add-fix-round 1` 或 `--add-strategy-round 1`）；
3. 對話 Context 超過 **40%** 或感覺回應變長／額度吃緊時。

```powershell
node scripts/handoff/handoff.mjs checkpoint `
  --actor antigravity `
  --reason "after-edit-before-verify" `
  --add-minutes 15 `
  --completed "已完成篩選端點修正與單元測試" `
  --next "執行 npm run verify 檢查桌面與窄版集合" `
  --risks "尚未跑真實瀏覽器 E2E"
```

### Stage 2：完工送審與「獨立驗收審查」（Independent Verification Review）
實作方跑完所有必要檢查且確認無遺漏後，執行送審鎖定工作樹內容雜湊（含未追蹤檔案）：

```powershell
node scripts/handoff/handoff.mjs submit-for-review `
  --author antigravity `
  --checks "test=PASS,lint=PASS,build=PASS,verify=PASS" `
  --evidence "tmp/verification/results.json;tmp/verification/version.json" `
  --gaps "未涉後端寫入，verify:integration 不適用" `
  --completed "所有受影響檢查通過，等待獨立審查"
```

**獨立監督方（另一邊代理）接手審查時，必須做真正的獨立查核**：
1. 執行 `npm run handoff:status` 確認 `STALE_SUBMISSION_EVIDENCE` 未出現（工作區未被事後偷改）。
2. 檢查實際 `git diff` 與測試修改：**確認沒有刪除舊案例、放寬斷言、加固定 sleep 或擴大忽略範圍**。
3. 打開 `tmp/verification/...` 證據檔核對受測 SHA／結果，必要時親自重跑關鍵檢查。
4. 寫入最終獨立裁定：

```powershell
node scripts/handoff/handoff.mjs review-impl `
  --reviewer codex `
  --verdict APPROVED `
  --notes "已核對 diff 無放寬斷言，tmp/verification/results.json 10/10 PASS 與當前樹雜湊一致"
```
- 若發現缺陷，下 `--verdict CHANGES_REQUESTED`；連續修正達上限（3 輪修正或 2 輪策略）仍失敗時，下 `--verdict ESCALATE_TO_HUMAN` 交由使用者裁決。
- 審查通過後，將精簡驗收紀錄寫入正式任務文件（如 `docs/verification-mechanism.md`）。

---

## 3. Token 不夠用／中途斷線時的交接做法

### 情境 A：主動預警交接（Token 吃緊或 Context > 40%）
即將耗盡額度的一方立即執行：

```powershell
node scripts/handoff/handoff.mjs handoff `
  --from antigravity `
  --to codex `
  --reason "token-quota-low" `
  --add-minutes 20 `
  --completed "已完成 API route 修改與單元測試 PASS" `
  --next "請繼續執行 npm run verify:integration 並完成送審" `
  --risks "F05 過期 expected_version 409 尚未實跑瀏覽器" `
  --jobs "None"
```
使用者只需對另一邊說：**「接手 handoff」**（或貼上 `tmp/handoff/LATEST.md` 底部提示）。

### 情境 B：無預警斷線／100% 額度耗盡（Crash Recovery）
若前一方在改檔途中直接因額度見底斷線、來不及執行 `handoff`：
1. 接手方直接執行：
   ```powershell
   node scripts/handoff/handoff.mjs recover --to codex
   ```
   （或反向 `--to antigravity`；唯讀檢視可跑 `npm run handoff:brief`）。
2. 腳本會自動比對最後一次 `checkpoint` 與目前磁碟工作區，列出 **`Uncheckpointed Live Drift`**（斷線前改到一半的檔案）以及 `tmp/verification/` 上已存在的最新測試產物與對應 SHA。
3. 接手方**必須先 `git diff` 檢查所有 Drifted Files**，不可假設斷線前最後一輪修改已通過測試，確認無誤後先補做一次 `checkpoint` 再繼續推進。
