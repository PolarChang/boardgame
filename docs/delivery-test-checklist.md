# Stage 1 常駐測試檢查清單與線上回溯紀錄（Living Test Checklist & Escape Analysis）

每次進入 **Stage 1（開發前規格與測試契約）** 時，必須先對照本清單勾選適用的測試項目，寫入凍結的《測試契約（Frozen Test Matrix）》。
**開發與審核只依凍結契約執行，不再中途臨時加碼造成多輪交握。**

> **視覺證據必備規則（UI / 互動類任務強制執行）**：
> - **Stage 1（開發前）**：擷取「修改前現況圖（`before-*.png`）」附上討論並同步至 Plane，對齊預期改動。
> - **Stage 3（測試後 Release Review，必要門檻）**：必須擷取最終修改後的「修改後實機圖（`after-*.png`，含桌面／手機／關鍵互動畫面）」並上傳附加至 Plane 卡片 Attachments；**未附最終效果圖不得送審 Release**。

---

## 一、依改動類型必查項目（Stage 1 預檢模板）

### A. 深色模式／主題與樣式改動
- [ ] 全站掃描 `bg-white`、`bg-gray-*`、`bg-blue-50`、`bg-red-50`、`text-gray-*`（特別是彈窗內層表格、Tab、條件顯示區塊如合作模式、錯誤提示列）。
- [ ] 全站掃描覆蓋在圖片或背景上的反轉色票（如 `bg-ink/60`、`bg-ink/50`、`text-parchment` 在彩色徽章上），確保深色模式不會變成淺底配淺字。
- [ ] 桌面（`1440×900`）與手機（`390×844`）實測深色模式：量測主文對比度、檢查無水平溢位、檢查淺色模式無回歸。

### B. 數字與表單輸入元件改動
- [ ] 清空編輯：選取全刪（Backspace / Delete）保持空白 `""`，不立即回填預設值。
- [ ] 重打與失焦：清空後輸入新數字不殘留舊值；留空失焦才套用 fallback。
- [ ] 邊界值驗證：測試下限以下（例如 `0`、負數）、上限以上（例如 `101`）——確認需報錯的欄位**不會被靜默夾制成其他合法值送出**。
- [ ] 鍵盤無障礙：有 `role="spinbutton"` 時驗證 `ArrowUp` / `ArrowDown` 步進與邊界保護。
- [ ] 送出持久化：驗證儲存／送出的實際 payload 與畫面顯示一致。

### C. 後端 API／權限／發布流程改動
- [ ] 匿名存取與錯誤憑證拒絕（401 / 403）、版本衝突（409）。
- [ ] 寫入後重新讀取（read-after-write）與重整頁面驗證。
- [ ] 跨 repo 契約：同步跑 `D:/BoardGameRules/scripts/ci_gate.py` 與 `D:/Boardgame` `verify:integration`。

---

## 二、結案流程復盤紀錄（Post-Delivery Retro Log）

### 2026-12-11｜深色模式柔化 & 數字輸入框清空重打
- **多輪交握原因**：開發前未先鎖定《測試契約》（未事先列出 `PlayRecordModal` 內層合作模式區塊、`EditorialVisualImport` 的 `0`/`101` 邊界與 `ArrowUp/Down` 鍵盤行為），導致 Stage 2 審核時連續 3 輪才逐步補齊。
- **已沉澱改進**：
  1. 以上所有漏項均已寫入本清單「一、A 與 B」，未來類似需求在 Stage 1 直接一次列入測試範圍。
  2. `npm run review:codex` 新增 `--stage spec`（開發前一次補齊測試清單）、`--stage verify --plan <path>`（開發後嚴格依凍結契約單次核對）、`--stage retro`（結案一次復盤）。

---

## 三、正式上線後問題回溯（Production Escape Analysis Log）

> **規則**：每次正式上線後若發現線上問題，修復前／修復後必須在此新增一筆紀錄，回答：
> 1. **線上現象與根因**
> 2. **為什麼當初 Stage 1《測試契約》沒有涵蓋？**
> 3. **補進上方哪一條常駐檢查清單＋哪一個自動化回歸測試，確保永不再漏？**

### 2026-12-16｜正式站訪客查核逸出問題（Plane #26、#27、#28、#29）
- **線上現象與根因**：
  1. **#26（非法最佳人數）**：`GameCard` 與 `matchesBestPlayers` 未驗證 `bestPlayers` 是否落在 `[minPlayers, maxPlayers]`，導致 3–8 人遊戲顯示 `★1 人`。
  2. **#27（公開頁露出內部工具）**：`/deep-dive` 無條件渲染 `RadarFreeParser` 與內部腳本說明，且 `/api/radar/parse` 未驗證管理員 Session。
  3. **#28（實體碼與難度小數）**：`notion.ts` 未解碼 BGG 寫入的 HTML 實體碼（`&#039;`），且 `/games/[id]` 直接輸出原始浮點數（`3.1688`）。
  4. **#29（手機首屏與管理員入口權重）**：精選輪播排在搜尋框上方使手機 `390×844`／`360×740` 首屏看不到搜尋框，管理員登入與主要入口並列。
- **當初 Stage 1 未涵蓋原因**：
  - 既有資料測試只覆蓋合法 `bestPlayers` 與單一頁卡小數，未涵蓋越界髒資料、HTML 實體碼、訪客模式不露出內部工具、以及手機未捲動首屏元件座標檢查。
- **永久補強**：
  - 新增單元測試 `src/lib/game-display.test.ts`、`src/app/api/radar/parse/route.test.ts` 與 SIT `scripts/verification/plane26-29.e2e.ts`（涵蓋桌面 `1440×900` 與手機 `390×844` / `360×740` 首屏驗證）。
