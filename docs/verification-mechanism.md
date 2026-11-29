# 桌遊網站驗證機制 v1

## 2026-11-30 正式版與 Git 對齊

以 GitHub main `c0935d7225feb6d9192f2765f8f33386f1c20577` 和正式部署 `dpl_EXqyXS2RSRZhbv5hpSyZLUvDh19t` 為基準，在隔離副本保留正式站來源，另修正篩選條件還原前可過早操作的競態；不含環境檔或憑證。原工作區保留原狀。驗收：Git 與部署的產品來源一致；桌面／手機可篩選、開遊戲、比較、閱讀規則與返回；既有管理與 PDF 流程維持可用。

Windows／Node 24。隔離副本單元測試 388/388、lint、build、fixture 瀏覽器 40/40、真實 Next/FastAPI/SQLite 整合 4/4、PDF 4/4、性質 4/4、差異 2,000 組（基底同上、seed 20261119）通過；一般驗證器與 F05 故障校準摘要均 PASS。隔離瀏覽器啟動使用測試用解析根目錄，不改提交的判定規則。首次 PDF 測試因首頁入口已移至規則庫而失敗，更新操作路徑後原斷言通過；篩選初始化曾重現條件被覆寫，修正後重跑通過。`check:knowledge-quality` FAIL：題庫 80 題尚待人工核對且來源稿版本不一致；未呼叫模型，不能宣稱答案品質已驗證。測試證據位於 `tmp/git-live-align-20261129/tmp/verification/`；測試 fixture、隔離整合與正式站觀察須分開解讀。

日期：2026-11-18；2026-11-19 使用者確認採用。更新：2026-11-21，完整 fixture／真實隔離前後端／PDF／性質／差異／故障校驗已進入 main 並實際通過；正式 build 相容修正已合併到 bf38bfc，合併後 core 與 browser 雲端驗證全通過。可信任 observer 維持 observe，commit／CI enforce 未啟用；模型答案品質與正式外部服務不包含在此通過聲明。

## 依據與範圍

唯一的設計來源是 [How the Claude Code team thinks about verification](https://claude.dev/blog/how-the-claude-code-team-thinks-about-verification/)（2026-11-16）。本文將文章的原則套用到本網站；以下的案例、識別碼、門檻及導入順序是本專案的設計建議，不是文章原文的要求。

採用的原則：實際運行變更；優先驗證完整使用者流程；以性質測試探索邊界；以差異測試檢查相容性；依 diff 觸發可靠性檢查；保護判定規則；先觀察新門檻；以真實缺陷評估驗證器；將漏網問題轉成精簡規則。

本機制不以現有工作包、里程碑或測試數量定義完成。既有工具只作為可使用的執行入口。2026-11-19 已將遵循要求加入根目錄 AGENTS.md；未變更 npm 指令、發布權限或 CI，沒有啟動模型、外部寫入或部署。

開發時必須遵循下列流程；observe 僅描述未來自動化門檻的導入方式，不代表現在可以省略驗證。必要的工具、環境或授權不足時，須標示驗證缺口，不能宣稱完整完成。純文件變更執行適當的文件檢查，不要求無關的產品 E2E。

## 完成的定義

對一個指定版本的變更，必須回答：

1. 使用者原本要完成什麼？成功、失敗及邊界情況各會看到什麼？
2. 實際執行了哪條路徑？在哪個版本、環境與資料上執行？
3. 判定依據來自哪裡？是否獨立於新實作？
4. 失敗停在哪一步？有什麼可重現的證據？
5. 哪些部分未驗證，會影響哪個完成條件？

只有必要條件都有當前版本的通過證據，才可宣稱該變更已驗證。`build` 成功、畫面截圖漂亮、HTTP 200、代理說「看起來正確」，都不能替代使用者任務的結果。

## 每次變更的執行迴圈

1. **固定對象**：記下 base SHA、目標 SHA；有未提交內容時另存受測檔案 diff 與雜湊。前後端分別記錄版本。測完後再修改相關內容，受影響的證據失效。
2. **先定結果**：從下方功能地圖選必要案例，寫下預期集合、狀態或來源；再開始改程式。新功能以明確需求定義答案，不能從新程式輸出反推答案。
3. **選檢查**：閱讀 diff，匹配可靠性觸發表；只增加受影響的流程及相關回歸。便宜的靜態與局部檢查先跑。
4. **運行系統**：在隔離資料上，透過瀏覽器跑完整任務。涉及代理、儲存或權限時，另驗證真正跨過該邊界的結果。
5. **處理失敗**：保留第一次失敗，找原因、修正並重跑。最多三輪修正仍失敗，就交出失敗步驟、嘗試及待決問題，請人判斷；不能用重跑到綠取代修正。
6. **核對證據**：同一位檢查者沿用前輪發現，檢查修正及新影響；不能將自查稱為獨立審查。
7. **留下結果**：使用下面的精簡紀錄。缺口明列，不用整體綠燈掩蓋。

## 功能地圖：先驗證使用者做成了什麼

以下是驗證契約草案，並非宣稱現在全都符合。首次執行前，須用目前介面確認按鈕名稱與路徑；不可依過時 README 推定功能存在。

| ID／任務 | 操作與可觀察的完成條件 | 必驗的失敗／邊界 | 判定依據與證據 |
|---|---|---|---|
| F01 找到適合的遊戲 `/` | 在固定遊戲庫搜尋名稱、組合人數與時間條件；比對完整結果 ID 集合；切換檢視後集合一致 | 無結果、清除條件、缺少評分、範圍端點；行動版篩選可操作 | 手工可算的小型遊戲庫與預期集合；操作紀錄及最終畫面 |
| F02 查看戰績 `/dashboard` | 打開固定場次、展開玩家與分數；摘要、勝者與明細一致 | 零場次、平手、不同勝利方式；載入失敗可辨識 | 固定場次及事先算好的統計；畫面與回應。平手／勝率算法先明訂，不能猜 |
| F03 找精選 `/picks` | 選人數後只顯示符合契約的推薦；資料欄位正確 | 上游不可用、空清單、不完整資料 | 固定推薦資料與分區預期；瀏覽器證據 |
| F04 閱讀規則 `/knowledge` → 遊戲閱讀頁 | 找到遊戲、開啟公開內容、找到指定規則、開啟對應來源頁 | 未發布、來源缺失、來源過期／版本不符；窄螢幕能讀與返回 | 預先選定的規則、文件版次及頁面內容；閱讀畫面與來源畫面，不能只檢查連結存在 |
| F05 編修並發布 Knowledge 管理區 | 登入、修改測試草稿、預覽、發布；新讀者工作階段看見該版本，未發布內容仍不可見 | 未登入直接呼叫、登入過期、並行修改衝突、發布失敗 | 隔離遊戲與明確版本；瀏覽器、API 狀態及重新讀取結果；不能寫正式遊戲 |
| F06 查詢與追溯 閱讀頁問答入口 | 在固定遊戲／版次提出題目；回答的結論、適用條件與引用支持一致 | 不可回答的題、相似遊戲、擴充與基本版衝突、依賴不可用 | 人先標定的答案要點及原文依據；只讀已存答案可驗顯示與追溯，不能證明新生成品質 |
| F07 維護資料 管理操作 | 在隔離資料新增／修改，重新載入後仍正確 | 無權限、重複送出、寫入失敗 | 儲存後再次讀取；涉及 Notion／BGG 的真實整合須分別標示，不以 stub 冒充 |

每張功能卡執行時補上：資料 ID、準備方式、介面定位方式、步驟、預期、清理方式。優先用角色與可見名稱定位，避免依 CSS 結構定位。截圖要搭配資料或狀態斷言；截圖本身不能證明儲存成功或答案正確。

首個可重複的瀏覽器 smoke 建議採 F01 與 F04，另在 F05 具備隔離資料時加入完整寫入流程。這是導入順序，不代表可省略其他受影響功能。

## 性質測試：嘗試推翻不能違反的約束

只對已確認的產品約束建立測試。輸入由生成器產生，失敗保留 seed 與縮減後的最小案例；不只跑幾組手選範例並稱為性質測試。

| 範圍 | 候選性質 | 需要先固定的契約 |
|---|---|---|
| 遊戲篩選 | 對純 AND 條件，再加限制後結果不會增加；切換純展示模式不改 ID 集合 | 智慧標籤若會重設條件，不套用此性質；缺值及「5+」含義先確認 |
| 排序 | 輸出 ID 多重集合與輸入相同；相同輸入重跑可重現；已定義的分數順序不逆序 | 缺值、相同分數的排序策略 |
| 規則文件 | 對有效文件，序列化後再解析保留語意內容 | 可丟棄欄位、正規化與 schema 版本 |
| 發布與隔離 | 任意未授權／跨遊戲請求，都不能取得私有內容或改寫其他遊戲 | 真實服務邊界執行；只測前端函式不夠 |
| 重複請求 | 對承諾冪等的操作，重送不新增第二筆或重複副作用 | 不能假設所有 POST 都承諾冪等 |
| 來源定位 | 有效引用指向同一文件版次及合法頁碼 | 頁碼是 PDF 實體頁還是印刷頁；兩者不可混用 |

JS／TS 可評估文章提到的 fast-check，但目前 manifest 未宣告此依賴；這份文件不宣稱已安裝或已執行。先選一項有實際價值的約束，再導入生成器。

## 差異測試：適用於承諾維持行為的改寫

對 BGG 解析、篩選、統計、API 格式或文件轉換的改寫，在隔離環境把相同輸入送入固定的舊版與新版，比對結果。

- 使用固定 seed 的產生資料及去識別化實例；包含空資料、缺值、重複項、Unicode、舊版文件。
- 只正規化事先列明的非語意差異，例如已確認不重要的物件鍵順序。遊戲 ID、來源、狀態碼與有產品意義的順序不可被洗掉。
- 預期改變逐項列出輸入、舊結果、新結果及需求依據；不能把整個欄位都排除。
- 舊版是相容性基準，不是永遠正確的答案。修 bug 時以需求或原始資料裁定，並保留舊版會失敗的回歸例。
- 生成式答案不逐字比較。比對結論、條件及引用支持；回放舊答案只能證明回放路徑。

## 依 diff 觸發的可靠性檢查

這是起始候選表，沒有證據的項目不能包裝成歷史事故規則。真正的事故規則須補事故／PR 連結，並能指出具體觸發位置。

| diff 觸發 | 必查內容 | 最小證據 |
|---|---|---|
| 篩選／排序／Gallery／行動篩選 | F01；集合一致性與端點 | 桌面與窄螢幕結果集合 |
| 戰績 schema／儲存／Dashboard | F02；舊資料載入、平手與缺欄位 | 舊版 fixture + 新版讀取 |
| Notion／BGG 解析與同步 | F07；映射差異、缺值、重複送出 | 固定輸入差異報告；真實整合另列 |
| session／代理／快取／私有路由 | F05；未登入、跨遊戲、登出、私有回應快取 | 真實路由的狀態、內容及 headers |
| 文件 schema／編修／發布 | F04、F05；舊文件與並行更新 | 舊版載入、衝突拒絕及新工作階段讀取 |
| 引用／圖片／PDF 連結 | F04；錯誤版次、錯誤頁碼與找不到來源 | 實際開啟頁面並比對原文 |
| 查詢／檢索／模型／答案呈現 | F06；可答、不可答及跨遊戲案例 | 固定題庫逐題裁定；標示生成或回放 |
| 共用版型／導航／全域 CSS | 受影響的主要入口及窄螢幕操作 | 可見結果、可操作、返回路徑 |
| 驗證腳本／規則／fixture／CI | 驗證器校驗及獨立規則變更審查 | 已知缺陷會紅、正常對照會綠 |

## 驗證器也必須被驗證

維護一小組已知缺陷及正常對照，不以測試數量衡量價值。初期可用隔離的受控故障；累積事故後，以真實事故重播取代。受控故障與真實事故分開統計。

首批可設計的故障：篩選故意漏一條限制、來源頁偏移一頁、私有 API 移除權限檢查、發布後仍讀舊版本。每個案例事先寫一句答案鍵，指出具體錯誤與使用者影響。驗證器只有指出這個錯誤才算抓到，泛稱「有風險」不計分。故障只存在隔離副本，不能混入產品工作區。

同時使用大小相近的正確變更當正常對照；調整規則的案例與固定評估集分開。分別記錄：原始發現是否命中、驗證後是否留下、最終報告是否留下，避免真正缺陷在整理時被刪掉。

報告包含：已知缺陷捕捉率、正常對照誤報率、耗時、flaky 次數、實際漏網／回退案例，以及重要性是否判斷正確。樣本少時列出分子分母，不報空泛的可靠度百分比。既存問題另列，不能當作本次新引入缺陷。

檢查不穩定時查明根因，不靠固定 sleep、跳過斷言或無限 retry。無法修好的檢查先撤出阻擋集合，記錄失去的覆蓋及替代驗證，不能靜默刪除。

## 防止變更替自己降低標準

正式使用時，判定規則從可信任的 base／預設分支載入；PR 內的新規則只能列為待審，不立即判定同一 PR。評估 fixture、答案鍵、比較忽略清單及 runner 同樣受到保護，不能只保護文字規則。

產品測試可隨變更新增，但不能用刪除舊案例、更新全部預期或擴大忽略範圍來取得通過。必要的契約變更單獨呈現給維護者判斷。

紀錄綁定受測版本。審查期間有新提交，受影響檢查須重新執行。CI 的可信任驗證器不能讓不受信任 PR 取得正式資料或寫入憑證。

目前已有本機驗證執行器，但上述可信任規則保護尚未建立，因此仍須依紀錄人工核對，不能宣稱技術上已防止繞過。

## 門檻的導入

| 模式 | 行為 | 轉換依據 |
|---|---|---|
| off | 不要求新機制紀錄 | 僅供尚未導入的區域 |
| observe（初始） | 記錄本來會被擋下的原因，不改寫現有提交政策 | 累積成功、真失敗及誤報案例；量測成本 |
| enforce（待建置） | 必要檢查缺證據、失敗或版本不符時阻擋 | 維護者確認 smoke 可重複、故障可檢出、正常對照不被誤擋，並接受執行成本 |

例外必須記錄原因、受影響條件與責任人；有例外不等於驗證成功。文章提到連續阻擋後放行的做法，本網站先不自動採用；是否容許及適用範圍需明定，不能默默放行權限或資料完整性問題。

## 可立即使用的執行入口

以下是現有 manifest 的入口，不代表本次已執行或通過：

```powershell
npm test
npm run lint
npm run build
```

Knowledge 另有 `npm run dev:knowledge`、`npm run test:knowledge-integration`、`npm run check:knowledge-quality`。啟動前須讀取其環境說明；API smoke 與題庫準備度分別只證明各自範圍，不能稱為完整瀏覽器驗收或答案正確率。外部來源故障、模型執行與正式資料操作，要在執行紀錄中明確區分。

初次設計時沒有瀏覽器 E2E 入口。2026-11-19 已加入 `npm run verify` 與 `npm run verify:calibrate`，範圍、資料、判定及證據見 [執行說明](../scripts/verification/README.md)。它使用隔離副本、實際 Next 頁面與 Chromium，但資料／API 是 fixture，來源為合成 HTML 原書；不能宣稱真實後端整合或真實 PDF 驗證成功。性質測試、差異執行器與可信任 base／CI 門檻仍待建置。

## 每次變更的最小紀錄

放在當前任務紀錄；小變更可留在對話，不新增另一套追蹤系統。

```text
任務／使用者預期：
base SHA／target SHA／未提交 diff 識別：
前端版本／後端版本／環境與測試資料 ID：
規則來源版本：
受影響功能卡／觸發規則：
判定依據（需求、手算資料、原文或固定舊版）：
命令／瀏覽器步驟：
結果：PASS / FAIL / NOT_RUN / INCONCLUSIVE
失敗步驟／預期／實際／重現方式：
證據位置（截圖、trace、回應、seed；勿含秘密或私人資料）：
修正輪次與前輪發現：
未驗證條件／例外理由／使用者影響：
本次驗證範圍的結論：
```

## 初次設計交付紀錄（2026-11-18）

- 目標：根據指定文章建立桌遊網站驗證機制，不由既有框架決定設計。
- 完成：原則、功能地圖、執行迴圈、性質／差異案例、diff 觸發、驗證器校驗、規則保護及分階段門檻的設計。
- 變更：僅新增本文件；保留既有大量進行中修改。
- 證據：讀取指定文章、manifest、現有路由與部分實作、整合腳本入口，並檢查本文件 diff。
- 未執行：產品測試、瀏覽器流程、模型生成、外部服務寫入、CI 門檻及部署。本次為文件設計，不能宣稱網站功能已驗證。
- 下一步：實作並校驗 F01／F04 的隔離瀏覽器 smoke；執行前先固定其資料與預期。

## 首批執行入口交付紀錄（2026-11-19）

- 驗收：有可重複的隔離啟動；真實瀏覽器完成 F01／F04；失敗留下截圖與 trace；明確區分 fixture 與真實整合；正常對照通過且兩種受控錯誤在預期斷言失敗。
- 實作：新增 Playwright 依賴、`npm run verify`、`npm run verify:calibrate`、`scripts/verification` 的固定資料、隔離啟動、桌面／手機案例及校驗器；Vitest 排除 E2E 與隔離副本；README 與 AGENTS.md 接入指令。工作區期間另有 F06 問答回放相關變更，予以保留，最終完整入口包含該組案例。
- 受測版本：HEAD `1a7bdf7816b8d1f79eb2c9ea671d8ce5d51fc050` 加未提交工作區；精確來源、驗證器與 fixture 雜湊見 `tmp/verification/version.json` 及每個瀏覽器案例附件。測試運行的是該次建立的隔離副本。
- `npm run verify`：PASS，桌面 1440×900、手機 390×844，共 10 案例，48.7 秒，零重試。包含 F01／F04 及現有 F06 固定回放；只證明這些隔離資料流程。
- `npm run verify:calibrate`：PASS。正常對照 3/3 通過；忽略時間限制與錯誤來源頁各有 1 個預期失敗，且錯誤訊息分別指出多出的「驗證長局」及 `#page-1`。2/2 受控故障捕捉，不是真實事故召回率。
- `npm test`：PASS，50 個檔案、210 個測試。`npm run lint`：PASS，零錯誤；picks 的 img 與 PlayRecordModal hook dependency 各一項既有警告。`npm run build`：PASS。三個 mjs 入口的語法與本次已追蹤設定檔 whitespace 檢查亦通過。
- 第一輪失敗：清除搜尋按鈕有兩個同名定位；改用明確 title 定位，未削弱結果斷言。首輪失敗報告保存於 `tmp/verification/first-failure-report`；沙箱 localhost 存取被拒後，透過核准權限執行實際瀏覽器測試。
- 證據：`tmp/verification/report/index.html`、`tmp/verification/results.json`；校驗的各輪報告、版本與摘要在 `tmp/verification/calibration/`。一般報告下次執行會更新，需保留時複製整個報告。
- 未覆蓋：Notion／BGG／FastAPI 真實後端整合、模型新生成答案品質、真實 PDF viewer、F02／F03／F05／F07 的完整 E2E、性質／差異測試執行器、可信任 base 規則及 commit／CI 門檻。不得以本次結果宣稱這些已通過。
- 沒有模型消費、正式資料寫入或部署；本輪啟動的測試工作均已結束。下一個建置單位為隔離的真實前後端 E2E 與發布／權限流程，再依 observe 資料導入 CI 門檻。

## 第二批工作包 VERIFY-INTEGRATION-20261119

- 範圍：F05 編修發布與管理存取的真實本機瀏覽器 E2E；不修改後端、不部署、不測模型答案品質。
- 基線／假設：現有 Python integration_server 可建立新 SQLite 及來源圖片；在保留真實 Next API 的副本啟動前端，可用實際登入、編修、發布與新讀者讀取否證完整流程。第一批 fixture E2E 不作本批整合通過證據。
- 完成條件：未登入／錯誤密碼拒絕、瀏覽器登入成功；未發布修改不影響公開讀者；保存、發布後全新讀者及直接後端重讀一致；過期版本拒絕；登出後原 session 失效。桌面及手機執行並保存版本、資料庫位置、截圖及失敗 trace。
- 成本／停止：最多兩輪策略、90 分鐘主動工程；0 模型派送、0 Token／下載模型／新增費用。每輪瀏覽器入口有 5 分鐘總截止，服務 readiness 有限等待；異常停止本次子程序，資料保留。連續兩輪無改善或必要環境缺失則標缺口，不降低斷言。
- 紀錄：沿用本節與 delivery-trial-v1.md；結果位於 tmp/verification/integration，不建立另一套任務追蹤。結束填實際結果；本段不是預填通過。

### 實際交付

- 新增 `npm run verify:integration`、`integration-server.mjs`、`integration.config.ts`、`integration.e2e.ts`；原 fixture 設定排除真實整合檔案，兩種結果獨立保存。README、knowledge-integration.md 與 AGENTS.md 已接入。沒有修改後端程式及產品頁面。
- 版本：前端 HEAD `1a7bdf7816b8d1f79eb2c9ea671d8ce5d51fc050`、後端 HEAD `c797fbb235071eeffde68363a6ab003d73e5cc22` 加當時工作區；前後端來源及驗證器 SHA-256、fixture、適配、資料庫實際路徑見 `tmp/verification/integration/version.json`。前端副本保留真實 API，僅停用字型下載；後端沒有替身回應。
- 真實瀏覽器：4/4 PASS，23.8 秒，1440×900／390×844，零重試。兩種案例完整判定及證據範圍見 scripts/verification/README.md；全新讀者重新載入後的版本與規則標題，與直接 FastAPI 讀回一致。
- 失敗與修正：初次建立入口後，有內容 textarea 的標籤定位失敗；修正為 textbox role。下一次已完成發布讀回，但直接 cookie 請求缺 Origin 先遭 CSRF 403；保留這項拒絕斷言，再帶正確 Origin 驗證過期 expected_version 的 409。兩次修正沒有更改產品或放寬結果。失敗 trace／報告保存於 integration 的 first-failure-results／second-failure-report。
- 其他檢查：原 fixture 瀏覽器 10/10 PASS；既有 test:knowledge-integration 真實 HTTP PASS；npm test 50 檔／210 項 PASS；lint 零錯誤、兩項既有警告；最後 build PASS。verify:calibrate 的正常對照及兩種受控故障校驗 PASS，僅覆蓋原 F01／F04 判定，不冒充 F05 故障植入評估。
- 品質準備：check:knowledge-quality 執行成功，仍為 80 題待核對、人工完成 0；沒有取得模型答案品質通過資格。模型派送 0，未下載模型、未新增費用、未寫正式資料、未部署。測試子程序均已結束。
- 尚未覆蓋：真實 PDF viewer、正式外部服務、F05 故障植入／可信任 base 規則、commit／CI gate、性質與差異執行器。下一個建置單位可先補 F05 驗證器故障校驗，再將已穩定的入口放入 observe CI；目前沒有自動阻擋提交。

## 第三批工作包 VERIFY-F05-CALIBRATION-20261119

- 範圍：補第 2 個剩餘項目，F05 發布／權限驗證器的受控故障校驗。不啟動模型、不修改後端或正式產品；PDF、性質／差異與 CI 留在其他工作包。
- 基線／假設：目前四個真實本機 E2E 能通過；在前端隔離副本讓私人來源錯誤授權，或讓發布只回成功而沒有儲存，現有斷言應分別發現匿名資料外洩與新讀者讀到舊版。
- 完成條件：桌面／手機正常對照通過；兩種隔離故障分別在指定案例、指定斷言失敗；啟動失敗、錯誤數量、漏跑或舊報告不能算捕捉成功；保存報告、trace、故障 diff／雜湊與受測版本；未知故障或模型模式不得啟動校驗。
- 上限／停止：兩輪策略、90 分鐘主動工程，0 模型派送／費用；每輪 Playwright 5 分鐘總截止；單案例不重試。連續兩輪無改善或資料隔離無法成立即停止。保留原正常驗證及既有校驗入口。

### 第三批實際交付

- 已新增 `verify:integration:calibrate`，使用原 F05 E2E 與真實隔離後端；故障只修改前端副本的代理。新增 integration-faults／integration-verdict／integration-calibrate，以及 4 項針對錯誤判定與注入邊界的單元測試。README 與 AGENTS.md 接入。
- 結果：PASS；桌面／手機正常對照 4/4，匿名來源與假發布受控故障 2/2 在指定案例、指定斷言被捕捉，零重試。這不是模型品質或真實事故召回率。
- 證據：`tmp/verification/integration/calibration/run-st3DVn/summary.json`；每種模式各有 report／results.json／version.json；故障另存 mutated-route.ts 與前後 SHA-256。`calibration/latest.json` 指向最近一輪及 RUNNING／PASS／FAIL 狀態。正常對照報告為 run 下 `none/report/index.html`，故障報告預期顯示失敗。
- 校驗器拒絕漏跑、重試、錯誤案例、全域錯誤、一般 timeout、錯誤故障模式及模型模式；啟動前清除舊結果／版本，對比各輪來源雜湊、正式檔案雜湊及隔離後端模式。程式檢查不取代真正植入故障的瀏覽器執行。
- 檢查：焦點單元 4/4、完整 51 檔／214 項 PASS；lint 零錯誤／兩項既有警告；build PASS；mjs 語法檢查 PASS。既有 verify:calibrate 的結果另核對後記錄。
- 本輪未改產品／後端、未啟動模型、未新增費用、未部署。已完成第 2 個剩餘項目；PDF viewer、性質／差異測試、可信任規則及 CI 仍未完成。沒有將未完成項目標為整體通過。

## 剩餘項目工作包 VERIFY-COMPLETE-20261119

- 使用者已澄清「2」是誤字，授權完成全部剩餘建置。本包承接 PDF viewer、性質／差異測試、可信任規則與 observe CI，不重置既有模型預算。
- 假設／完成條件：以 Chromium 實際開啟隔離真實 PDF 並檢查頁次／渲染；生成式性質測試有 seed 與縮減反例；差異入口能固定舊 commit、相同生成輸入、留下差異；CI 從 base 讀規則，PR 不能靠修改自身規則降低判定，且先 observe 不阻擋。
- 上限：每項最多兩輪策略、每項 90 分鐘；0 模型派送／下載模型／新增付費／部署。測試總截止、隔離資料與既有停止條件保持有效。外部 CI 未實際跑過須明列，不以本機測試冒稱雲端通過。

### 工作邊界紀錄

- 已建置並驗證：F05 故障校驗；fast-check 4 項性質、每項 1,000 次；推薦轉換與固定 HEAD 的 2,000 次差異比較，另有能縮減為最小案例的負面對照；可信任 base 規則讀取與候選刪除規則的暫存 Git 回放。
- 新增 observe／candidate workflows，YAML 解析通過；前者只執行 base 程式並讀檔名，不執行候選或 artifact。候選 job 自產證據不當作受信任通過依據。尚未提交／合併及執行 GitHub，不聲稱雲端驗收。
- PDF 已從網站原圖控制開啟真實來源，Chromium 截圖可見指定第 2 頁；網站 150% 放大已走到。原生工具列換頁／縮放與窄版同文件 hash 跳頁尚未全過，三輪修正後保留 trace 並請使用者判斷；不刪斷言或宣稱整體 PASS。
- 目前測試 53 檔／220 項 PASS；lint 無錯誤、兩項既有警告。build 因沙箱 Google Fonts 連線失敗後，已核准重跑並 PASS。最終 F05 正常對照 4/4 與兩種故障 2/2、原有正常對照與兩種故障校驗均 PASS；新 F05 證據在 integration/calibration/run-YMfBGv。一般 10 個瀏覽器回歸 PASS（32.3 秒）。所有本輪測試服務均已結束。
- 變更位置：scripts/verification 的 PDF／property／differential／observe 入口及測試、兩份 .github/workflows、package.json／lock、相關 README／AGENTS／紀錄；沒有產品或後端規則行為變更。
- 下一步：等待 PDF 人工判斷。使用者允許再定位時才續做相關原生控制；其他既有預算不重置。待判斷報告保存於 tmp/verification/pdf/review-needed-report。尚無模型呼叫、正式資料操作、部署或 GitHub 發布。CI workflow 需提交／合併後才有雲端實測，尚無 branch protection 或 enforce。

### PDF 額外一輪（使用者選擇 1）

使用者已允許再定位一輪，保留完整校驗。先以既有 trace／唯讀即時觀察確認 native viewer 的載入、換頁與縮放狀態，再作一組修正與正式 PDF 驗證；仍失敗即保存結果、停止相依修改。其他預算不重置，模型派送仍為 0。不以直接設定閱讀器內部狀態、強制點隱藏欄位或刪除斷言取得通過。

#### 額外一輪結果

- PASS：`npm run verify:pdf` 桌面／窄版 2/2，18.3 秒，零重試。網站第 2 頁、150% 原圖、實際 PDF 來源連結、原生閱讀器頁次／渲染、第 3 頁及關閉返回均保留；桌面另檢查原生 150% 縮放及該倍率的第 3 頁。
- 原因：唯讀觀察顯示 desktop 在第 3 頁後縮放，Chrome 保留 viewport，因此頁碼顯示可能變第 2 頁；以可見工具列重新定位後，第 3 頁／150% 均成立。窄版已載入 PDF 的 hash-only 變更仍停第 2 頁，新開文件則正確是第 3 頁；改走網站下一頁後的實際新分頁連結，不操作隱藏欄位。相關斷言沒有移除，並新增換頁完成與 active thumbnail 判定。
- 證據：`tmp/verification/pdf/report/index.html`、`results.json`、`final-desktop.png`、`final-mobile.png`，成功畫面已實際查看，均可見原件第 3 頁文字；前者另可見工具列 3/3、150%。唯讀觀察在 diagnostic-states.json／diagnostic-mobile.json，舊失敗保留 review-needed-report。
- 本輪 full test 220/220、lint 零錯誤／兩項既有警告、build PASS；既有正常對照與兩種受控故障校驗 PASS。其他未受影響的性質／差異、F05 校驗與一般 E2E 證據沿用前輪，不重複消費模型。診斷及測試子程序均已結束。
- 此前待人工判斷的 PDF 缺口已解決。驗證機制各本機入口與 observe CI 設定已建置；GitHub workflow 尚未提交／合併及雲端執行，尚無 enforce／branch protection。不得把本機回放當成 GitHub 實跑，或把合成 PDF 當實際桌遊品質驗收。

## GitHub CI 導入工作包 VERIFY-CI-BOOTSTRAP-20261119

- 範圍：使用者要求繼續下一步，先取得可審查的獨立 CI 分支與首次雲端候選執行，不混入大量未提交的網站／模型變更，不更改 branch protection、不直接合併 main。
- 基底：遠端 main 已前進到 f014cf04a0707a61c648c2ff1c526261962e1e5b；原工作區仍在 codex/rules-page、HEAD 1a7bdf7。建立獨立 worktree tmp/verification-ci-bootstrap，分支 codex/verification-ci-bootstrap；原 index／工作區保持原狀。
- 假設：main 尚無完整閱讀與驗證依賴，完整本機 browser 套件不能單獨發布。導入 main-bootstrap profile，僅啟用 main 現有程式、推薦性質／差異與可信任規則；其餘明列 NOT_RUN，不能稱雲端 E2E 通過。
- 完成條件：獨立 diff 無秘密／其他未完成修改；乾淨安裝及相關 test／lint／build／property／differential 通過；建立 draft PR、取得 candidate run 的實際結果與 artifacts。可信任 observer 需先進 base/default branch，首次未啟動須明示，不偽造。
- 上限／停止：兩輪策略、90 分鐘主動工程、0 模型派送／正式資料寫入／部署。GitHub 帳號、CI 執行錯誤或必要 merge 決策缺失時保留具體證據。若需要合併，先完成 PR、diff 與 CI 結果，再交付維護者判斷。

### 首次雲端候選結果

- 獨立提交 da75427f241eb2c19a808a3258e543107e0772a6，15 檔、357 行新增／3 行移除；沒有帶入本機未提交的閱讀器、模型、資產或產品修改。PR： https://github.com/PolarChang/boardgame/pull/2 （draft，main base，無衝突）。
- 本機 bootstrap 分支：乾淨 npm ci、11 檔／31 個測試、lint（零錯誤／兩項既有警告）、build、1,000 組推薦性質與 2,000 組差異／負面對照均通過。Lint 曾繼承外層重複 plugin 設定，新增 root:true 將設定限制在本專案；沒有停用 lint 規則。
- 雲端 run 44543637655：SUCCESS，https://github.com/PolarChang/boardgame/actions/runs/44543637655 。各步乾淨安裝／test／lint／build／property／differential／commit-bound report／artifact 均成功，sha 與 testedSha 都是 da75427。artifact 已下載至 tmp/verification/github-run-44543637655，只讀檢查、不執行下載程式。
- 覆蓋界線：這是當前 main-bootstrap 的雲端候選驗證，不是本機完整 220 項或 browser E2E 的雲端證據。browser／隔離後端／PDF 在報告明列 NOT_RUN。候選 artifact 不作可信任獨立背書。
- 儲存庫既有 Vercel 整合自動建立 PR preview 並通過；本輪沒有手動部署或更新正式站，沒有改 BGG 排程／憑證／branch protection，沒有模型呼叫或正式資料寫入。
- 原工作區仍在 codex/rules-page、HEAD 1a7bdf7，原 index 及進行中變更保留。新提交只在獨立 worktree／分支。尚未合併 main；可信任 observer 因 base 尚無檔案而未啟動。下一步為維護者確認合併這份已具體可審查且 CI 通過的 PR，再取得 observer 的首次雲端證據；不將未啟動標成 PASS。

### 使用者同意合併及 observer 啟用

- 使用者明確指示「合併」。再次核對 PR #2 的 head 仍為 da75427、CI／既有 preview 檢查全通過且無衝突後，squash 合併。main 現為 b18121c45ad929ae435bc06cc064f8dcc9179a14；PR #2 狀態 MERGED，時間 2026-11-19 22:50:15（Asia/Taipei）。
- 啟用證據：以新 main 建立只改驗證說明文字的臨時 draft PR #3，head d44f2e854cb1632b4bd6b36a44d2125ca1ddce61。雲端 observer run 44548385302 SUCCESS：https://github.com/PolarChang/boardgame/actions/runs/44548385302 。完整工作步驟均成功，非 skip-only。
- 已下載並核對 tmp/verification/github-observer-44548385302/result.json：base 與 rulesSource 都指向 b18121c 的規則；candidate 為 d44f2e8；觸發 code／verifiers；wouldBlock=true，理由包含驗證器變更需人工審查與沒有獨立證據的 NOT_RUN。觀察模式維持 job success，沒有把候選輸出當可信任通過。
- 臨時 PR #3 已 CLOSED 且 mergedAt=null，沒有合併其說明變更。其 candidate run 44548385013 在取消請求前已自行 SUCCESS，已唯讀確認；沒有將取消請求冒稱成功取消。首次原 PR 重跑所引發的 workflow_run observer 無可關聯 PR，屬 skip，沒有拿該 run 冒稱啟用成功。
- 候選 CI 正式 PASS 與可信任 observer 的首次雲端 PASS 都已取得。仍是 main-bootstrap 覆蓋；完整本機 browser／backend／PDF 尚未隨網站變更進入 main，雲端不得宣稱已跑。observe 不等於 enforce，未修改 branch protection，也沒有因 wouldBlock 阻擋提交／合併。
- 原開發工作區及 index 保留；沒有手動部署、模型呼叫或正式資料寫入。合併後既有 Vercel 整合可能依原設定運行，未另行調整其設定。下一步是依真實 PR 累積 observe 誤報／漏報資料，網站相關變更獨立審查後再接完整 browser／backend CI；不自動升級強制門檻。

## Browser／backend／PDF 雲端切片 VERIFY-CLOUD-FLOWS-20261119

- 使用者要求繼續下一步，目標為讓真實流程進入雲端候選 CI。前後端主工作區都有大量未提交變更，不能把整份工作區當成 CI 依賴發布。
- 範圍／基線：前端從 b18121c 建立 tmp/verification-browser-ci（codex/verification-browser-ci）；後端從 c797fbb 建立 tmp/verification-backend-ci（codex/isolated-verification-backend）。用靜態 import closure 整理閱讀／管理與隔離 fixture 所需程式；既有共用元件若無需更新則維持 main，不連帶帶入戰績或全站改版。沒有複製資料庫、環境、規則書、模型或快取。
- 完成條件：乾淨依賴環境；前後端焦點／完整相關單元與 build／lint；分別跑 6 個 fixture browser、4 個真實整合、2 個原生 PDF 及兩類故障校驗；公開後端固定不可變 commit；草稿 PR 雲端輸出每項真實結果與 SHA，不聲稱模型品質通過。
- 覆蓋界線：此切片為 F01／F04／F05 與實際 PDF；Hegemony 真實原頁回放、模型／inventory 實驗與其他工作中的功能不隨本切片發布或派送。現有模型預算維持 0。
- 上限／停止：兩輪策略、90 分鐘主動工程；每批測試有既有有限截止；無法建立乾淨依賴或兩輪無改善時保留缺口。先建立可審查且經 CI 驗證的前後端 PR，不直接合併兩個 repository 的產品變更，不改 branch protection／部署設定。
- 初步證據：原後端沒有 AGENTS.md；只改獨立切片。最小 HTTP／PDF 套件安裝成功，fixture 在核准執行環境可獨立啟動；76 個後端相關測試通過。額外 fixture 自身的 boot／私有 PDF 測試及前端驗證仍待取回結果。主工作區仍保留。

### 雲端切片本機驗證與公開授權缺口（2026-11-20）

- 後端獨立提交 `26a893862e29150f95a57ffae951f94bcf691630`，草稿 PR https://github.com/PolarChang/BoardGameRules/pull/1 。乾淨最小 Python 環境 77 項 PASS；GitHub run https://github.com/PolarChang/BoardGameRules/actions/runs/44554298442 實際 SUCCESS。沒有合併後端 main，不宣稱正式模型服務相容性已驗證。
- 前端 `tmp/verification-browser-ci` 以 b18121c 為基底，125 檔已暫存、未提交。包含閱讀／管理／匯入依賴、兩份作者稿件作 parser regression、模板及完整流程 CI；不含原書 PDF／圖片、資料庫、環境、模型、快取或戰績／全站改版。完整待審 PR 說明：`tmp/verification-browser-ci-pr.md`。
- 前端本機 PASS：50 檔／210 項測試；lint 零錯誤／兩項既有警告；build；5 項性質；固定 b18121c、seed 20261119 的 2,000 組差異與負面對照。先前相同產品來源的 fixture 6 個及真實整合 4 個 PASS；最終真實校準再次跑正常桌面／窄版 4 個 PASS。原生 PDF 2 個 PASS（23.4 秒），不是實際桌遊答案品質。
- 兩類校準均 PASS：fixture 的正常 3 個及時間／來源兩個指定故障；F05 的正常 4 個及匿名來源／假發布兩個指定故障。F05 最終摘要 `tmp/verification-browser-ci/tmp/verification/integration/calibration/run-4mKM56/summary.json`，指定斷言分別為 F05_ANONYMOUS_SOURCE 與 F05_PUBLISHED_READER。故障 run 顯示 failed 是預期，只有摘要確認才計為捕捉成功。
- 報告器另增加必要項目完整性檢查與回歸：版本符合但缺少全部結果仍必須拒絕。CI 固定後端 SHA，將核心／瀏覽器候選結果分開，未把候選產物當可信任獨立證據。原生 PDF 報告位於該 worktree 的 tmp/verification/pdf；模型品質／inventory／Hegemony 原頁回放維持 NOT_RUN。
- 檢查限制：163 個清單來源檔的秘密形狀掃描 0 命中（不是全面機密審核）；diff whitespace 保留 ImportReader.tsx 一處複製來源的 EOF 空行，未聲稱全過。所有測試子程序已結束，0 模型呼叫，沒有正式資料寫入或手動部署。
- 自動核准審查拒絕 `git commit` 加 `git push`：125 檔及兩份稿件將外傳到公開 GitHub，缺少具體內容公開授權；當時校準尚在執行且輸出故障失敗。其後已取回校準 PASS，但公開範圍仍須使用者明確確認。沒有繞過拒絕，也沒有前端提交／推送／PR。前端雲端 core／browser／observer 在此版本均 NOT_RUN；本工作包尚未完成雲端驗收。

### 使用者授權公開（2026-11-21）

- 使用者回覆「同意」，明確授權公開已說明的 125 檔與兩份稿件。再次核對暫存差異一致後，提交並推送 `b462aef3305cbe74b9d5339af10f160879d2710e`，草稿 PR https://github.com/PolarChang/boardgame/pull/4 。沒有混入原工作區後續變更或測試產物，未合併前後端 PR。
- 首次執行：core 44893085378、browser 44893085426、base observer 44893085415。已實際啟動，結果仍待取得；不能以啟動當作通過。

### 首次完整雲端結果

- 固定版本：前端 b462aef3305cbe74b9d5339af10f160879d2710e，後端 26a893862e29150f95a57ffae951f94bcf691630；browser-ci/result.json 的 testedSha／backendExpected 相符，revisionsMatch=true。core run https://github.com/PolarChang/boardgame/actions/runs/44893085378 與 browser run https://github.com/PolarChang/boardgame/actions/runs/44893085426 均 SUCCESS。
- Core：50 檔／210 項、lint、build、5 項性質、固定 b18121c／seed 20261119 的 2,000 組差異及負面對照均 PASS。Browser job：77 個後端單元、6 個 fixture E2E、4 個真實 Next→FastAPI→SQLite E2E、2 個原生 PDF 及兩類故障校準全 PASS，無模型派送。PDF 15.9 秒。沒有將合成來源或流程成功當作真實桌遊答案品質。
- 已下載唯讀核對：tmp/verification/github-core-44893085378 與 github-browser-44893085426。F05 校準摘要位於 browser artifact 的 tmp/verification/integration/calibration/run-cH6WoV/summary.json，正常 none 及 anonymous-source／false-publication 全部 result=PASS；故障 exitCode=1 是被正確捕捉。Fixture summary 的 none／ignore-time／wrong-source 也全 PASS。一般 results.json 會被校準最後故障覆寫，應從步驟日誌及 calibration/none 的獨立報告查看正常案例，不能將故障報告當產品回歸失敗或正常報告。
- Trusted observer run https://github.com/PolarChang/boardgame/actions/runs/44893085415 SUCCESS，rulesSource 是 b18121c 的固定規則；wouldBlock=true，明列驗證器需人工審查與未取得獨立執行證據。候選 core／browser artifact 仍是 untrusted，不改成 trusted PASS；observe 無強制門檻。
- 前端 PR #4 及後端 PR #1 保持 draft／未合併。既有 Vercel 自動 preview SUCCESS，沒有另行手動部署、改 branch protection 或正式資料寫入。模型品質、inventory 及 Hegemony 真實原頁回放仍 NOT_RUN。本工作包的候選雲端執行條件已滿足；是否合併與未實作的強制門檻須另外處理。

### 使用者授權合併（2026-11-21）

- 使用者明確指示「可以合併」。再次確認兩份 head 未變、檢查全通過且無衝突後，依序取消 draft 並 squash merge：後端 PR #1 → bd1a4b02e137f363644f50d81d23f7ef105fb70a，前端 PR #4 → 4342984256a998831eab9fcc254132cc3ccb2bc1。兩者 GitHub state=MERGED。原開發工作區及 index 未切換／重設。
- main 重驗：後端 44894216129 SUCCESS；前端 core 44894218662 及 browser 44894221512 已啟動，結果待核對。Frontend browser 仍依鎖定的原後端 26a8938 執行，後端 squash main 另以其單元工作重驗；不冒稱前端已針對不同 backend SHA 執行。

- main 實際結果：後端 run https://github.com/PolarChang/BoardGameRules/actions/runs/44894216129 PASS；前端完整 browser run https://github.com/PolarChang/boardgame/actions/runs/44894221512 PASS（fixture、真實整合、兩類校準及 PDF 各步成功）。Core run https://github.com/PolarChang/boardgame/actions/runs/44894218662 FAIL：單元、lint、性質與差異 PASS，但 build FAIL。雖 continue-on-error 讓 build step conclusion 顯示 success，report 依 outcome 正確記為 FAIL 並由最後檢查拒絕；不能以 step conclusion 誤報通過。
- 已下載失敗報告於 tmp/verification/github-main-core-44894218662，sha/testedSha 都是 4342984。根因尚待定位：Google Fonts 產生的 CSS `Module not found: Can't resolve '@vercel/turbopack-next/internal/font/google/font'`，涉及 noto_sans_tc；沒有證據確認只是網路問題。未重試直到綠燈、未降低建置判定、未變更產品或字型；合併完成不代表 main 全部通過，這是明確待修 build 缺口。原工作區／index 保留，未改強制門檻，0 模型呼叫或正式資料寫入。

### VERIFY-FONT-BUILD-20261121

- 使用者要求繼續修復 main 建置缺口。從 4342984 建立 tmp/verification-build-fix／codex/fix-production-font-build，原開發工作區保持原狀。
- 假設：目前失敗來自 Turbopack 字型管線；採官方支援的 Webpack production build 可保留真實 Google Fonts 與現有畫面。這是相容措施，不宣稱已證明底層編譯器 bug 根因或完全消除網路依賴。
- 驗收：只改 build 指令及必要說明；乾淨安裝、完整 unit／lint／build 通過；實際啟動 build 產物，以桌面／窄版瀏覽器驗證中文、四種字型實際載入、導覽與無 client error；既有 CI core／browser 各必要檢查仍成立。保留失敗日誌，不停用字型下載／測試／判定，不直接改 main。
- 預算：兩輪策略、90 分鐘工程、0 模型呼叫／費用／正式資料寫入／手動部署。建立可審查 PR，是否合併另依使用者授權；不更改 branch protection。

- 修正版本：c3b73b2（完整 SHA 見 PR #5），https://github.com/PolarChang/boardgame/pull/5 。5 檔、9 行增加／9 行移除：build 改 `next build --webpack`；GET Request 改為必要參數、既有測試提供真實 Request；picks searchParams 僅保留既有 await 對應的 Promise 型別；README 記錄相容措施。未更動套件鎖／字型／畫面或驗證器判定。
- 本機乾淨安裝完成後 210 項 PASS，lint 零錯誤／兩項既有警告；4 個真實 Next/FastAPI/SQLite E2E PASS（36.7 秒）；正式 Webpack build PASS。修復過程的兩次 build 分別曝露 Next 16 產生型別要求 Request 與 Promise searchParams，保留終端／tmp/webpack-build.log；未停用型別檢查。首次 unit 過早與 npm ci 重疊，React 解析外層套件而失敗，該結果不採用；安裝完成後依序重跑通過。
- 實際啟動正式產物（不是 fixture/dev），Chromium 1440×900 與 390×844 確認四個字型 face loaded、Noto Sans TC 中文、保存答案空狀態、導覽及返回、零 pageerror。證據 tmp/verification-build-fix/tmp/production-font-evidence/result.json、1440.png／390.png（窄版已實際查看）；正式伺服器／瀏覽器已停止。規則庫目的頁無後端而出現預期連線錯誤，僅為字型／導覽證據，不算後端功能通過。提交後再次執行以綁定 SHA。
- 官方依據 https://nextjs.org/docs/app/guides/upgrading/version-16#opting-out-of-turbopack 支援明確使用 Webpack production build；上游 https://github.com/vercel/next.js/issues/97344 有類似 CJK 症狀但不同版本，不作已證明根因。本措施仍需真實 Google Fonts 網路，不宣稱離線或完全排除瞬斷。PR 雲端結果待取回，未合併。

- 最終雲端：固定 c3b73b24cae052abc41ebdec56db1d96853c7425，core https://github.com/PolarChang/boardgame/actions/runs/44903917815 SUCCESS，210 測試／lint／Webpack build／5 性質／固定 4342984 的 2,000 組差異 PASS；結果 artifact 已下載 tmp/verification/github-font-core-44903917815，sha=testedSha 符合。
- Browser https://github.com/PolarChang/boardgame/actions/runs/44903917816 SUCCESS：77 後端單元、6 fixture、4 真實整合、2 PDF（14.3 秒）及兩類校準 PASS。F05 calibration run-SvQuxC 指定正常 4 個與兩種故障皆確認，非普通 failed run 冒稱抓到缺陷。完整 artifact 下載至 tmp/verification/github-font-browser-44903917816。Observer 44903917852 成功但仍僅 observe／base 規則，候選產物不作 trusted evidence。既有自動 preview SUCCESS；沒有手動部署。
- PR #5 為 5 檔修復，所有 PR checks SUCCESS、MERGEABLE，保持 draft／未合併。原 main 建置失敗紀錄仍保留；不能在修復合併前宣稱 main 已修好。模型品質／原書語意／inventory 未納入此次範圍。原開發工作區／index 保留。

### verify-change 明確驗收（2026-11-21）

使用者明確調用 verify-change，要求先列流程／完成條件，再執行並逐項報告。本次為自查驗收，非獨立審核；未修改 PR 產品、既有斷言或 CI。基底 4342984256a998831eab9fcc254132cc3ccb2bc1，受測 c3b73b24cae052abc41ebdec56db1d96853c7425；PR #5 為 OPEN draft，五檔 diff 與前輪一致，tracked worktree clean，只有 tmp 證據未追蹤。後端固定 26a893862e29150f95a57ffae951f94bcf691630（FastAPI 0.128.0、Python 隔離 venv、全新 SQLite，health 確認 model_calls_enabled=false）。

驗收前在對話列出：正式 build 成功且不關字型／型別檢查；桌面／窄版四字型、中文、導覽返回、零 pageerror；GET 真實 Request 正常／公開篩選／失敗契約；推薦參數合法／缺值／非法與既有行為一致；權限／發布的新 session 及 SQLite 讀回。預期來自原功能卡 F03／F04／F05、不可變基底的 API／推薦契約及既有斷言。

| 條件／步驟 | 實際結果 | 證據（前端 worktree 為 tmp/verification-build-fix） |
|---|---|---|
| 完整 unit、焦點 API、lint | PASS：210 個、焦點 4 個；lint 0 error／2 既有 warning | tmp/acceptance-unit.log、acceptance-targeted.log、acceptance-lint.log |
| npm run build 真實正式建置 | PASS：Webpack compile、TypeScript、頁面產出全成功；未停用字型下載 | tmp/acceptance-build.log |
| 正式 next start，桌面 1440×900／窄版 390×844，4 font face、中文、空保存清單、導覽與返回 | PASS：四字型 load 結果非空且 face loaded，零 pageerror；截圖與 DOM 斷言 | tmp/acceptance-production/result.json、fonts-1440.png、fonts-390.png |
| 正式 Next API + 可控 HTTP 上游：預設清單、public=1 不含 draft、403 拒絕、斷線 502 | PASS：資料集合與狀態／錯誤文字符合基底契約；匿名公開請求 admin header 為空 | acceptance-production/result.json 的 catalog cases；這是上游 fixture，不是真實 FastAPI 證據 |
| F03 正式瀏覽器：缺值、count=2／6／3（空清單）、7、nope、重複 count=2&count=6、選單套用 | PASS：兩種 viewport 各驗完整 h2／h3 集合；非法回全區段，重複取第一個；選 6 並套用後網址和結果相符 | acceptance-production/result.json 的 picks cases；picks-1440.png／picks-390.png（窄版已查看）；資料為兩個合成推薦遊戲，非外部服務驗收 |
| F05 真實 browser→Next→FastAPI→新 SQLite，登入／私有來源／發布／新讀者重讀／衝突／登出 | PASS：4/4，35.2 秒，正常與拒絕情境都跑 | tmp/acceptance-integration.log、tmp/verification/integration/version.json、report/index.html |
| 5 項性質與相容差異 | PASS：每項 1,000 inputs；2,000 相同 inputs 對固定基底，seed 20261119、normalization=none，負面對照被捕捉 | acceptance-properties.log、tmp/verification/differential/run-dTFoAx/result.json |
| Fixture 瀏覽器 6 個、本輪另跑 npm run verify | 本輪 NOT_RUN：自動核准審查未能完成，命令未執行；同一 SHA 的既有雲端 PASS，未冒稱本輪跑過 | run 44903917816 的 verify step 與下載 browser-ci/result.json |
| 兩類故障校準、PDF、77 backend tests | 沿用同 SHA 雲端 PASS：校準 none 正常與指定兩 fault 的 summary 均 PASS；PDF 2 個 | tmp/verification/github-font-browser-44903917816；F05 calibration/run-SvQuxC/summary.json 及 calibration/summary.json |

正式版補充腳本 tmp/acceptance-production.mjs 的 19 個案例 PASS。結果記錄 head/base、四個主要檔案 SHA-256 與 probeHash；腳本／資料是本輪自查用未提交輸入，沒有把候選腳本稱為可信任獨立判定。既有驗證器／workflow diff 為空，route.test 只從 GET() 改為提供 Request，斷言未放寬。CI judging base 使用 4342984；candidate artifacts 保持 untrusted。

首個補充驗收 FAIL 已保留：我誤將缺人數資料的推薦區段預期為隱藏；實際有 3／5 人空區段。查 `git show 4342984:src/lib/picks.ts` 確認原契約一律顯示 2–6，於是更正新 probe 的預期並補 count=3 空清單，沒有修改產品或既有測試。原檔 tmp/acceptance-production-first-probe.mjs、acceptance-production-first-failure.log、acceptance-production/failure.txt 保留；第二輪 PASS。不是抓到產品缺陷或校準成功。

明確缺口：自動核准審查因使用額度限制未能完成，拒絕執行本輪 fixture 重跑；不是判定動作不安全，也不是 fixture FAIL。未以其他入口繞過；用同 SHA 既有雲端證據補足版本覆蓋，但保留本輪 NOT_RUN。模型答案品質、正式站部署／真實外部服務、未來多次建置穩定性及合併後 main 皆不在此次通過聲明。Webpack 為相容措施，未證明底層 compiler bug 已消失，仍依賴 Google Fonts 網路。原 main 的 FAIL 未改寫；PR 未合併。

結論：PR c3b73b2 這五檔修正的必要完成條件有當前版本 PASS 證據，額外 fixture 本輪重跑受阻如上；不能擴大為 main／正式站／模型品質全通過。所有已啟動測試與正式 server／瀏覽器子程序均結束，0 模型派送、費用、正式資料寫入或手動部署。下一步若要交付 main，需使用者授權合併 PR #5，再針對合併 SHA 重驗。

### 完全授權後完成合併與 main 驗收（2026-11-21）

- 使用者表示「我完全授權你執行完我們的需求跟任務」。合併前唯讀確認 PR #5 head 仍為 c3b73b24cae052abc41ebdec56db1d96853c7425、base 4342984、所有檢查 SUCCESS／MERGEABLE 後，取消 draft 並 squash merge；GitHub state=MERGED，main `bf38bfc99b35d261c7e2872d181fbd017ee3cbea`，2026-11-21 23:36:32 Asia/Taipei。沒有切換／重設原開發工作區或 index。
- main 核心 run https://github.com/PolarChang/boardgame/actions/runs/44920110599 SUCCESS。實際 Webpack build、210 unit、lint、5 性質與 2,000 差異都 PASS；報告 sha=testedSha=bf38bfc。此 dispatch 的差異 base 為同一 main SHA，只證明當次回放；真正跨版本相容證據仍採 PR 與本機對固定 4342984 的比較，不混為新舊差異。
- main 完整 browser run https://github.com/PolarChang/boardgame/actions/runs/44920113726 SUCCESS：77 後端單元、fixture 6 個（17.0 秒）、真實整合 4 個（19.0 秒）、PDF 2 個（12.5 秒）、fixture 正常／兩故障校準及 F05 正常 4 個／兩故障校準均 PASS。version-bound report 確認 frontend bf38bfc、backend 26a8938、revisionsMatch=true。後端仍為已審查的不可變鎖，不冒稱這是不同 backend SHA 的整合結果。
- 下載並唯讀核對 tmp/verification/github-main-core-44920110599 與 github-main-browser-44920113726；後者 F05 calibration/run-bvkWTk/summary.json status=PASS，none／anonymous-source／false-publication 各 result=PASS；fixture calibration/summary.json 的 none／ignore-time／wrong-source 也全 PASS。指定故障的失敗屬校準預期，未以一般 failed run 冒充捕捉成功。
- 前輪額度限制後，本輪核准審查正常完成且實際跑完 main fixture，先前「此輪無法重新執行」的覆蓋缺口已由這次新 SHA 的雲端執行補上；歷史 NOT_RUN 與 FAIL 不改寫。沒有繞過審查或額外重試到綠。原 main build 失敗已由修正後合併 SHA 的正式 build PASS 解除。
- 既有 Vercel commit status SUCCESS（唯讀查詢），沒有另行手動部署或聲稱正式站全流程驗收。PR #1／#4／#5 均已依授權合併；本次建置與驗證機制交付已完成。自動強制門檻仍未啟用，可信任正向執行與 enforce 需遵循既有 observe／誤報漏報試行條件；不得因完全授權跳過這些前置證據。模型答案品質、inventory、真實原書回放和正式外部服務繼續 NOT_RUN／範圍外，0 模型派送與正式資料寫入。沒有測試服務仍在執行。

## AI 委派試跑（2026-11-21）

使用既有 [正式建置修正 PR #5](https://github.com/PolarChang/boardgame/pull/5)。GitHub 確認仍是草稿，基底為 `4342984256a998831eab9fcc254132cc3ccb2bc1`，候選為 `c3b73b24cae052abc41ebdec56db1d96853c7425`。沿用上一節同版本的正式瀏覽器及隔離整合證據。本輪驗收合併判定與交接。

第一批委派限於已確認範圍、可回退、已有明確驗收的低風險修正。AI 可實作、驗證及依授權送草稿 PR，交接須包含使用者結果、對應版本、證據缺口及回退方法。涉及授權、資料遷移、正式發布、模型成本、驗證規則或測試入口時，由維護者決定是否繼續。觀察階段由維護者決定合併。

| 案例 | 預期與實際 |
|---|---|
| 一般程式變更與模擬可信任的同版本證據 | PASS，`wouldBlock=false` |
| 證據缺失、版本過期、只有候選報告 | PASS，三例均 `wouldBlock=true`，理由逐項相符 |
| 判定規則變更 | PASS，即使模擬檢查通過，仍要求人工審查 |
| PR #5 真實 diff | PASS，未提供證據時列出七個必要檢查。加入同版本候選報告後仍要求人工審查，並指出證據來源。這個 PR 的 package.json 觸發人工審查 |
| GitHub observer | PASS，固定基底 checkout 成功，日誌記錄 would block; no enforcement。[執行 44903917852](https://github.com/PolarChang/boardgame/actions/runs/44903917852) |

本機 Windows／Node 24 使用 `node tmp/replay-delegation-pilot.mjs` 執行基底版 observer 與規則，七例見 `tmp/delegation-pilot/summary.json`。首輪探針將三項理由誤寫成完整清單，實際有七個必要檢查加人工審查。保留 `first-run-pr-observation.json`，依基底規則補齊精確預期後全數重跑。產品、observer 與判定規則皆未更動。

可信任 CI 執行者產生的正向證據、實際拒絕合併、新任務從零走到 PR，仍為 NOT_RUN。在實際 CI 驗收同版本正向通過、缺件及過期拒絕與規則變更轉審前，維持 observe。PR #5 如需回退，合併前可放棄草稿；合併後可用獨立 revert PR 撤回並重驗。

## 雙代理互相監督與低額度交接機制 AGENT-HANDOFF-SUPERVISION-20261125

- 任務／使用者預期：建立 Antigravity 與 Codex 在共用本機工作區下的「雙階段互相監督（開工前驗收條件與測試範圍審查、完工後獨立驗收審查）」與「低 Token 額度主動交接／中途斷線現場重建」機制，包含確定性雜湊鎖定、防證據過期與跨代理輪次／預算繼承。
- 基底與工作區版本：分支 `codex/rules-page`，HEAD `1a7bdf7816b8d1f79eb2c9ea671d8ce5d51fc050` 加既有未提交工作區（既有無關變更完整保留，新增／修改僅限 `scripts/handoff/`、`docs/agent-handoff-supervision/SKILL.md`、`.agents/skills/agent-handoff-supervision/SKILL.md`、`.codex/skills/agent-handoff-supervision/SKILL.md`、`package.json`、`AGENTS.md`、`README.md` 與本節紀錄）。沙箱外 `C:/Users/User/.codex/skills/personal-dev-verification/SKILL.md` 無法直接讀取，依 `AGENTS.md` 明列缺口並遵循儲存庫既有驗證與工作包規範。
- 判定依據：實作前固定的 5 項可觀察驗收條件（雙階段異質代理分離與拒絕自審、1-byte 內容雜湊防過期與受保護規則觸發 `humanReviewRequired`、跨代理預算與輪次不減繼承、無預警斷線未檢查點漂移偵測、三處雙邊技能雜湊一致）。
- 執行命令與實際結果：
  - `npx vitest run scripts/handoff/handoff.test.ts`：**PASS**（5/5，3.54 秒，涵蓋雙階段互審完整流程、自審阻擋、1-byte 事後修改失效、預算倒退拒絕、超額升級人工、斷線漂移重建、技能同步失配偵測）。
  - `npm test`：**PASS**（67 檔／311 項全過，36.02 秒）。
  - `npm run lint`：**PASS**（零錯誤）。
  - `npm run build`：**PASS**（`next build --webpack` 正式建置與 TypeScript 檢查通過）。
  - `npm run handoff:check-skills`：**PASS**（`docs/`、`.agents/skills/`、`.codex/skills/` 三處 `SKILL.md` SHA-256 皆為 `8852c0c6478097a81b5e408b877c45fceee227b37f77fe31e1fb0c9d9d4c3cc0`）。
  - CLI 端到端獨立狀態鏈（`init` → 未審先跑 `verify` 非零阻擋 → `review-spec` → `handoff` → `submit-for-review` → `review-impl` → `verify` 零退出碼）：**PASS**，證據保留於 `tmp/handoff-cli-smoke/`（`state.json`、`history.jsonl`、`LATEST.md`），正式 `tmp/handoff/` 維持乾淨供下一個真實工作包使用。
- 首輪失敗與根因修正：首輪單跑 `handoff.test.ts` 5/5 通過，但全量 67 檔並行 `npm test` 時有 2 例因每次操作重複啟動多個 Windows `git` 子程序而超過預設 5 秒 timeout。查明根因後將 `captureRepoSnapshot` 合併為單次 `git status --porcelain=v2 --branch -z --untracked-files=all`，並在 `persistAndAudit` 重用當輪快照，單檔耗時由 7.54 秒降至 3.54 秒，未刪減任何斷言。
- 未執行與邊界聲明：未修改 `src/` 網站頁面、API 或 `scripts/verification/` 既有驗證器，故未重跑產品瀏覽器 E2E（`verify`／`verify:integration`／`verify:pdf` 標示 `NOT_RUN`）；模型派送 0、外部寫入 0、部署 0。因本次更新包含 `AGENTS.md`、`package.json` 與本文件，依規則屬自查交付而非獨立背書（`humanReviewRequired=true`），可立即交由 Codex 執行首次獨立審查與維護者確認。

## WP-2 同步收斂規格（Stage 1 草案）

範圍為同一台主機的本機／共用目錄，多個 Node 程序可指向同一個本機資料庫。保留現有瀏覽器輸入及成功後移除本機副本的行為。跨主機、部署及正式 Notion 寫入不在本輪。此規格等待 Antigravity 審查。既有輪次與失敗證據延續，暫停在 JSON 租約上逐案補丁。

### 架構與接受的取捨

採用一個所有寫入程序共用的本機 SQLite 交易紀錄。以 clientRecordId 為唯一鍵，記錄輸入摘要、持有權、各項遠端操作的意圖、已知頁面 ID、狀態及清理進度。預約、驗證持有權和修改狀態以資料庫交易完成。寫入 Notion 前先落盤意圖。每場場次、每筆分數、完成標記及清理均依相同原則處理。

未派送的預約可以交接。可能已派送的操作如果遇到超時、斷線、回應遺失或程序崩潰，就進入「待確認」，保留本機紀錄。重送先對帳，查不到頁面只能表示尚未確認。只有正面證據或明確的人工處置可使此筆重新開始遠端建立。允許較長時間的待確認，以避免不確定時重複建檔。清理也須等待已派送的寫入結算，並保留未完成步驟跨程序續查。

所有權與本機交易可做到原子性。Notion 跨請求寫入仍需處理回應不確定的情境。未確認部署 Node 版本及儲存位置前，先驗收 Windows 本機環境。Node v24.16.0 記憶體 SQLite 啟動已通過，檔案持久性及多程序為待驗收。

### 共用驗收矩陣

| 邊界 | 必須觀察到的結果 |
| --- | --- |
| 同一 ID 兩個獨立程序、同一資料庫 | 只建立一次場次與完整分數。忙碌或待確認時在畫面保留本機副本。 |
| 同 ID 不同資料、舊 API 呼叫、跨重啟 | 不同資料有明確衝突回應。舊呼叫保有既有契約。重啟可讀回狀態與全部已知 ID。 |
| 暫停舊寫入者及交接 | 舊持有者不能改寫交易狀態。已派送的工作在結果不確定前不重新派送。 |
| 任一步寫入前後中止，含遠端已寫入但未收到回應 | 待確認及清理資訊跨重啟仍在。可對帳時核對場次和完整分數。無法確認時不回成功。 |
| 部分分數失敗、清理失敗或延遲完成 | 確認寫入結算後才補償。下一程序能讀回需清理的項目。清理期間本機紀錄保留。 |
| 完成後重送與封存 | 只有查到仍有效且符合預期的完整場次及分數才回成功。封存及遠端不明狀態須按事先約定的結果回應。 |
| 本機瀏覽器 | 模擬忙碌、待確認及成功，分別讀回本機保留與移除的結果。 |

保留 review8 至 review20 的證據。將已知競態映射到上述資料不變量，以獨立程序、可控停點、殺程序後重啟及可控制回應的 Notion 替身驗證。模擬與真實整合分別記錄。Stage 1 先議定待確認的使用者行為及測試答案鍵，再改產品碼。Stage 2 由另一方對同一份內容雜湊執行測試並核照持久資料。所有必要檢查通過前不宣稱合併通過。

首次獨立規格複查（Codex 團隊）補充：玩家批次建立若可因重送再次執行，也適用相同寫入意圖契約。確認完整提交須能辨認同 ID 候選的唯一性並驗證分數集合，不能只取第一筆查詢結果。待確認回應必須維持現有介面可理解的提示；客戶端只有收到匹配本機紀錄的明確完成狀態才刪除副本。封存後以終態處理，若要重建須由使用者另行明確發起，避免背景重試復活已封存紀錄。

交接給 Antigravity：請回覆這份 Stage 1 草案的 APPROVED 或 CHANGES_REQUESTED，若有異議請指出哪一項使用者行為、儲存前提或驗證答案鍵需變更。請先確認是否接受「寫入結果不明時保留本機並等待對帳」的取捨，以及目前階段只支援同主機多程序。既有送審狀態尚未初始化，此段是規格草案，沒有記入雙方簽核，也沒有重置原工作包次數。

### Stage 1 核准與實作分工

2026-11-26 維護者轉交 Antigravity 的 Stage 1 裁定為 APPROVED。核准範圍包括同主機多 Node 程序共用本機 SQLite、寫入結果不明時保留本機副本並等待對帳，以及本節七項驗收邊界與補充契約。

由 Antigravity 實作 SQLite 交易狀態機並補齊驗收矩陣。由 Codex 擔任 Stage 2 獨立審查方。實作涵蓋玩家建立、場次、所有分數、完成核對與清理的持久意圖及恢復，並保留舊 API 呼叫契約。先固定測試答案鍵，保留歷次反例與失敗證據。使用兩個實際程序與可控制的 Notion 替身，驗證回應遺失、延遲可見、程序中止與重啟。正式資料寫入與部署留待另行授權。

送審時交付同一版本的內容雜湊（含未追蹤實作及測試檔）、執行命令、結果與尚未驗證的邊界。Codex 對該快照獨立重跑，並核對持久狀態、Notion 替身的寫入次數及瀏覽器本機副本。此次核准記錄來自維護者轉述，沒有代填 Antigravity 的 CLI 簽核，也沒有重置既有輪次或額度。

### WP-2 遠端寫入結果判定修正與 Stage 2 交接

維護者授權 Codex 接手實作。此次將隔離候選版的結果判定套用到場次、分數及玩家批次路由，並將首次分數的 fetch failed 反例加入常設測試。明確 validation_error 的測試仍檢查回滾順序及清理重試。送審版本為 1a7bdf7 加工作區差異，11 個相關檔案的 SHA-256 見 tmp/wp2-applied-hashes.json（清單 SHA-256 為 0f159e174cbf6748e274a253dc508f4a56f4e65ae813d685ec5dd21008ef0690）。

Windows、Node 24、本機 SQLite 與 Notion 替身。首次分數逾時及 TypeError 斷線均回 409、零場次封存，SQLite 重開後重試仍只派送一次分數。兩個舊獨立反例與新反例各自 PASS。WP-2 四檔 64/64、全套 370/370、lint、build、四項性質、2,000 組差異輸入（基底同上，seed 20261119）及 git diff --check 通過。Chromium 替身 API 的七個場景依預期保留或移除本機副本，另執行桌面與手機 dashboard 驗證四例。證據見 tmp/wp2-applied-*.log。首輪同時執行專項與全套，兩個程序共用固定測試 ID，兩組各有兩例失敗；改依序執行兩組後通過。首次瀏覽器啟動找不到沙箱預設快取，指定已安裝 Chromium 的位置後通過。

Stage 2 保留 CHANGES_REQUESTED，等待 Antigravity 或維護者核對同一快照、重跑並獨立簽核。未對正式 Notion 寫入或部署。

### 2026-11-26 正式發布（WP-1、3、4、5、6、7、8）

維護者授權發布七包並排除 WP-2。以承接正式網域的 Vercel 部署 dpl_JCdNsa5rvVvt2RYHCWHyf5Tu5X4Y 逐檔核對本機快照後組版。先發布推薦兩檔，再將正式網域切至 dpl_CFeZKCRugGXcjTsLtktd2n5d6YPk。Vercel 來源清單與發布前比較為新增／修改 16 個檔案、刪除 0 個。保留原正式聚會、dashboard、場次及玩家批次路由。共用 notion.ts 僅取玩家快取與失效、共用分頁查詢及 getGamePlays 讀取邏輯，閱讀器只接入位置恢復與待審選擇。WP-1 建置設定與 lint 修正在正式版生效。Git 屬性、忽略規則、README 與開發測試屬儲存庫交付，本次沒有推送 Git。

Cloud Run 從原正式映像 9aa2d0630b41f9c282592111643c86e818edfd3d9e1f9cb089982e676786f33b 建立候選，先核對映像內三個來源檔的基底雜湊，再更新 api.py、game_catalog_api.py 及 local_grounded_answer.py。Cloud Build 602b8eb0-a88b-4937-a95c-70633a93da3f 通過。候選健康檢查 200 後，將正式流量 100% 切至 boardgame-rules-api-wp-ex-sync-1126（映像 82f219623e7a6530b699820ab789a48f8cfc0f605153f7f01695c29adc7c9c93）。原正式版為 boardgame-rules-api-public-release-r2-20261123。確認私有橋接服務無執行中推論後，用原環境重載程序；正式前端至私有服務的管理驗證成功。模型派送 0。

Windows、Chromium、Node 24。候選副本單元測試 57/57（含 Notion 替身的批次查詢及玩家讀取）、隔離 Next/FastAPI/SQLite 桌面與手機 4/4、替身瀏覽器 6/6、性質 4/4、差異 2,000 組及 lint 通過。後端 pytest 74/74 通過，含簽章跨資料庫及本機問答模擬輸出。正式站 Chromium 驗證推薦 24 個連結、聚會入口 200、公開規則閱讀器及遊玩紀錄 API、彈窗和 Escape。正式上傳路由匿名 401、跨來源 403、有效管理驗證搭配非 PDF 檔名回 400，沒有上傳或建立資料。未在正式 Notion 新增場次、分數或遊戲。證據見 tmp/wp-prod-live.log、tmp/wp-prod-candidate-units.log、tmp/wp-prod-backend.log、tmp/wp-prod-candidate-integration2.log、tmp/wp-prod-flows.log 及 tmp/wp-deployed-check-*.log。首次工作區整合指令 teardown 逾時，首次候選整合因 Turbopack 不接受工作目錄外依賴而中止，修正驗證副本的依賴解析根目錄後，同一候選版四例完成並正常退出。
