# Browser verification

從專案根目錄執行：

```powershell
npm ci
npx playwright install chromium
npm run verify
npm run verify:calibrate
npm run verify:integration
npm run verify:inventory
npm run verify:integration:calibrate
npm run verify:pdf
npm run verify:properties
npm run verify:differential
```

## 盤點不確定出口的受控 E2E

2026-11-21：盤點受控回應隨正式契約改為relevance／uncertainty。required與irrelevant只能空uncertainty，unresolved保留具體疑點；下游requirement由程式依來源ID取完整原文，模型不得自由撰寫。新生成標記claim-contract-v10；既有真實模型結果仍保留舊版本，不靠改標記升級品質。本輪模型測試返回連結更新為目前「問細節」，並增加返回questions URL斷言；新生成測試尚未重跑，派送額度仍為0。

QA-SOURCE-SELECTION：後端隔離482項、受控inventory桌面／手機2項、固定資料verify 12項與驗證器正常／故障校準PASS。舊真實答案DB的cache續測則FAIL：目前API要求editorial_submissions，唯讀備份副本缺表，尚未進入提問／返回／保存；停止追加續測，未用fixture成功覆蓋此缺口。原始／副本帳本均原4筆、新增0。詳細版本與失敗在 `tmp/qa-source-selection-20261121` 及delivery-trial-v1目前工作包。舊盤點JSONL與v10格式不相容，不能直接把舊重播成功宣稱為新契約成功。

後續使用者授權修復隔離環境：臨時cache服務須在指向新隔離DB後呼叫正式init_editorial_db，與正式服務初始化保持一致；不能只掛router就假定舊表完整。在新SQLite唯讀backup副本初始化後，既有資料全保留、重複初始化不改資料，真實cache桌面／手機保存2項PASS（21.086秒），故意阻擋紀錄導航亦由指定records URL斷言抓到。版本／正常／故障／summary分開保存於 `tmp/qa-source-selection-20261121/initialized-resume`；原缺表FAIL保留。這補足初始化後環境的保存流程，不表示新v10模型生成品質通過；新增派送仍0。

`npm run verify:inventory` 在3038／8038使用真實Chromium、Next代理、FastAPI、隔離SQLite與目前私人回答核心。來源選擇及盤點模型回應由明示受控適配器提供，embedding／reranker不啟動；文字模型實際派送上限0。這不是新模型生成或檢索品質驗收，不使用瀏覽器route.fulfill替換後端回應。

桌面與手機各走：管理登入 → 提供人數情境 → 提問 → 原核心接受unresolved → 停止claims／audit → 顯示既有來源不足狀態，無結論／引用／追問缺漏 → 真實保存診斷紀錄 → reload → 從伺服器歷史開啟原版本，仍不變成確定裁定。被保存的是試問紀錄，不是公開閱讀頁的人工確認參考問答。

測試核對controlled_stages只多一次qa-source-inventory、情境為人數2，以及actual_model_dispatches=0。回應budget.generation_attempts=1代表一個受控階段的計數，不能報成真的呼叫過模型。未確定的來源ID與理由保留在API／儲存資料的inventory_unresolved中；新公開status沒有增加。

證據在 `tmp/verification/inventory` 的version.json、JSON／HTML、截圖與trace，固定工作包副本在 `tmp/qa-inventory-resolution-20261119/browser`。一般verify不會自動跑此入口。服務不重用既有埠，結束時關閉自有程序；外部瀏覽器流量封鎖，沒有雲端呼叫或正式資料寫入。

## 真實本機模型問答 E2E（須明確授權推論）

最新v10實測：使用者全面授權後，同源／同題／同模型4次真實派送，模型E2E 3 PASS／私人手機1 skip；主裁定的公司／階段範圍已改善，但另附加未必要的R009通則，工程內容自查仍未通過本題限定範圍。不能把E2E全綠當語意通過。model_backend.py已依新版逐章發布門檻，對隔離fixture先review_chapters／review_chapter再publish，未繞過限制。原準備422與實際模型原始證據分別保留在 `tmp/qa-source-selection-20261121/real-v10`；累計呼叫17，本輪未擴大題組或自動追加生成。

`npm run verify:qa-model` 是額外 opt-in 入口，不會被 `verify`、`verify:integration` 或校驗命令自動執行。它啟動隔離前端 3028／後端 8028，保留真實 API、SQLite、檢索、Ollama 與 Chromium。需既有 qwen3:8b、離線 MiniLM／reranker 及固定 hash 的本機 Hegemony v1.2 原 PDF；不下載模型、不讀正式資料或回退雲端。

公開案例使用已核對的第16頁原句；私人匯入使用原 PDF 第16頁的完整單頁節錄，節錄 PDF 第1頁對應原書第16頁。這是有意限定的開發語料，不是全書驗收；問題含裁定範圍提醒，也不是獨立保留題。公開與私人各走原本不同的問答核心。桌面公開新生成、手機公開使用後端快取；私人只在桌面執行一次真實三階段推論，手機私人案例明確 skip，避免把重複生成誤當裝置驗證。

單輪隔離帳本最多4次文字派送／100000 Token／720秒推論保留上限，瀏覽器總截止15分鐘，retries=0；原核心單次 timeout 保留。桌面公開未取得200且kind=ai時，手機案例直接skip，不為補足快取另發生成。`-- --project=mobile` 單獨執行也會因沒有本輪桌面成功結果而skip；這只能驗證預算守門，不能稱手機問答通過。工作包的跨輪累積預算仍須人工核對，重啟建立新 SQLite 不代表可重置工作包額度。啟動器結束時停止自有服務。raw_calls 中的追蹤只是觀察真實函式返回，不替換生成或檢索。

證據在 `tmp/verification/model`：版本與模型 digest、來源 hash、Playwright JSON／HTML、截圖／trace、真實 API 回應與派送帳本；`version.json` 的 health.raw_calls 指向保存實際模型 payload／回應及檢索結果的 JSONL。分享前應依題目資料性質檢查內容。原書網址是出版社 HTTPS PDF；測試設計將原件的本機渲染供視覺比對，沒有以其他圖冒充遠端 PDF viewer；遠端 PDF 網路可用性不在這個離線入口的驗收範圍。

2026-11-19 實測：私人結構／逐字引文及即時手牌澄清通過；公開桌面／手機均因答案只有「不會跳過生產。」而在內容檢查失敗，後續原頁／保存／reload 步驟因此未執行。私人回答是 partial，內容語意並未完整通過。保留這個紅燈，不改斷言取得通過；不得宣稱端到端完整驗收成功。當前持久證據及限制見 `docs/knowledge-quality/delivery-trial-v1.md` 的 QA-REAL-E2E-20261119。

同日後續修正比較 QA-ANSWER-CONTRACT：公開桌面502、手機再次生成後因缺引文而拒答，私人仍partial；原計畫4次卻實際5次，因而加入上述手機守門與帳本4次硬上限。最終公開程式改由來源ID附精確原文，該最後變更尚未重跑模型，不把前一版本結果算成已驗證。歷史兩輪完整結果分別保留於 `tmp/qa-real-e2e-20261119` 與 `tmp/qa-answer-contract-20261119`，不可混用其版本。

2026-11-21 更新：QA-REAL-CONTRACT使用4次真實本機派送，公開回答已包含規則理由及因該標記的裁定範圍；原模型命令因來源連結舊名稱失敗，私人結構檢查通過但人工語意仍FAIL。已將維護中的模型測試定位改為目前「開啟 PDF 第16頁」連結，保留頁16 URL斷言；另加入私人不得泛稱「不會跳過生產階段」的已知回歸檢查，這不是通用語意評審。

同一份原始隔離DB以模型上限0恢復服務後，公開真實答案快取的桌面／手機流程完成來源核對、保存、紀錄頁URL、問題標題、確認標記及reload。先前只檢查答案／引句的版本可能誤把問答session恢復視為保存讀回，已加強斷言，不能用舊的兩項文字檢查宣稱紀錄頁成功。保存的確認勾選為隔離自動化操作；內容另由工程對照原文，不冒稱真人獨立標註。

恢復驗證沒有手寫模型回應或重送推論，帳本始終4次；遠端出版社PDF網路可用性仍未測，原頁核對使用固定hash原件的實際本機渲染。主模型執行、快取續測及受控導航故障各自保留在 `tmp/qa-real-contract-20261121`，原模型命令的失敗不會被續測結果覆寫。

版本範圍補充：其後最新工作樹續測在來源返回問答時超時（桌面FAIL、手機NOT_RUN），保留於 `cache-resume/latest-tree-failure.json`，不能以早期通過覆蓋。最後固定到原模型執行的前端快照，對原DB以0派送上限續測，桌面／手機2項PASS（18.389秒）；`cache-resume/results.json` 與 `frozen-version-adapter.json` 只證明此原始快照，不代表目前工作樹已通過。私人語意仍FAIL，真實unresolved選用仍未建立。

`verify` 啟動專用 3026 通訊埠，拒絕重用已有服務；使用 Chromium 在 1440×900 與 390×844 執行已加入的 `*.e2e.ts`。第一批是 F01／F04；目前工作區另有 F06 問答固定回放與保存案例。每個案例有獨立瀏覽器工作階段，重試次數為零。不須正式服務憑證，不會啟動模型或寫入正式資料。需要可啟動瀏覽器及連接 localhost 的執行環境。

範圍是 **固定資料的瀏覽器 E2E**：真實 Next 頁面、元件、搜尋、篩選與導航，搭配隔離資料入口。不是 Notion／BGG／FastAPI 的真實整合，也不驗證模型答案品質。

`server.mjs` 複製目前 `src` 到 `tmp/verification/app-*`，不複製 API handlers、環境檔及測試。保留 Home 邏輯，只替換其 Notion import；用本機固定資料 API 替換服務；除固定問答回放外拒絕 POST，沒有正式 API 寫入。另移除副本的 Google font 載入，避免字型下載；不作字型或像素精準的視覺回歸驗證。正式工作區不會被故障修改。副本及報告保留供追查，不自動刪除。

## 預先定義的結果

- F01：四人、六十分鐘內必須恰為「驗證港灣」「驗證草原」；港灣是時間與最大人數端點，草原是最低人數端點且沒有評分。對決因人數排除，長局因時間排除。網格、卡片、清單結果相同。搜尋無結果後清除，可恢復同一集合。
- F04：規則庫搜尋港灣 → 開啟規則 → 搜尋並選擇 R1 → 開啟來源第 2 頁 → 新分頁看到「測試版一」及 `Move exactly two spaces each turn.` → 返回原規則。過期版本不可顯示來源開啟連結，未發布遊戲有明確提示。
- 來源是合成的 HTML 原書，以錨點表示頁次；驗證的是實際開啟位置與文字。真實 PDF 檔、PDF viewer 與其頁碼定位仍未覆蓋，不能用此結果宣稱 PDF 驗證成功。

## 證據

- `tmp/verification/report/index.html`：報告、步驟、成功案例的附加截圖，以及失敗截圖／trace。
- `tmp/verification/results.json`：機器可讀結果。
- `tmp/verification/version.json`：HEAD、受測來源與驗證器檔案 SHA-256、隔離適配清單、fixture 雜湊及故障模式；每個案例也附上此紀錄。
- `tmp/verification/calibration/summary.json`：正常對照與故障校驗結果；各輪 HTML 報告及版本紀錄保留於同目錄。

可用 `npx playwright show-report tmp/verification/report` 開啟報告。一般報告會被下一輪覆寫；需要長期保留時複製整個報告及版本紀錄。不要提交 `tmp` 的產物。

## 驗證器校驗

`verify:calibrate` 依序執行桌面正常對照（3 個案例），再在兩份新的隔離副本植入故障：

1. `ignore-time`：移除時間條件，F01 必須因多出「驗證長局」而失敗。
2. `wrong-source`：來源從第 2 頁改連第 1 頁，F04 必須因錯誤定位而失敗。

只有預期的案例數、失敗數及具體錯誤訊息都符合，校驗才成功。啟動錯誤或瀏覽器無法開啟不能算抓到故障。這是受控故障校驗，不是真實事故評估集。

目前是本機驗證入口，沒有 commit hook、CI 阻擋、可信任 base 規則載入、性質測試產生器或差異測試執行器。新測試與新判定需接受維護者審查；不能宣稱它們已獨立於本次變更受到技術保護。

## 真實本機前後端 E2E

`npm run verify:integration` 使用 Chromium 的桌面與手機專案，啟動專用前端 3027、後端 8027；任一埠被占用即停止，不重用或終止其他服務。需要相鄰的 BoardGameRules 及已安裝依賴的 Python 環境；可用 `KNOWLEDGE_BACKEND_DIR`、`KNOWLEDGE_PYTHON` 指定，預設與 docs/knowledge-integration.md 相同。

這個入口複製當前前端，保留實際 API handlers、session、代理及頁面；僅在副本停用 Google fonts，不改正式工作區或 .env。後端沿用 `tests/rule_knowledge/integration_server.py`，每次建立新暫存 SQLite 與本機儲存，確認 health 的隔離模式及模型關閉狀態。前後端子程序不繼承正式服務憑證；瀏覽器外部流量封鎖，不用 route.fulfill 替換回應。

目前兩種案例各跑桌面及手機：

- 真實 session：匿名寫入／私人來源拒絕；錯誤密碼拒絕；畫面登入成功；真實私有原頁 PNG 的格式、快取策略、digest 衝突與跨遊戲隔離；畫面登出後，原 cookie 重放也遭拒。
- 真實發布：畫面從正式版建立校對稿 → 編修規則標題（不改規則裁定）→ 預覽 → 伺服器保存；公開版本此時仍未變；勾選確認後發布 → 無管理 cookie 的全新讀者可看到並重新載入 → 直接 FastAPI 重讀版本與標題一致；缺 Origin 的 cookie 寫入回 403，正確 Origin 配過期 expected_version 回 409。

每個案例使用新瀏覽器工作階段；桌面與手機共用本輪後端，因此修改前讀取當前版本，不依賴上一案例的固定版本值。此為合成規則資料上的真實本機服務整合，不是正式 Notion／BGG／GCS／PostgreSQL 驗收，也不是模型新生成答案品質或 PDF viewer 驗證。原頁 PNG 的 HTTP 檢查與瀏覽器發布流程分開解讀。

證據獨立保存在 `tmp/verification/integration/report/index.html`、`results.json` 及 `version.json`；版本紀錄含前後端 HEAD、來源雜湊、fixture、隔離資料庫路徑及適配清單，每個案例亦附上該紀錄。失敗保存截圖／trace；成功保存登出及新讀者畫面、直接後端讀回結果。一般結果會被下一輪覆寫。

程序由 Playwright webServer 管理，結束時停止本次啟動的前後端，資料保留。入口有 5 分鐘總截止；服務 readiness 最多 45 秒，單操作最多 10 秒。改這個入口也要跑既有 `verify:calibrate` 與新的 F05 校驗；尚未提供可信任基底分支判定。

### F05 發布／權限驗證器的校驗

`npm run verify:integration:calibrate` 先執行桌面／手機四個正常對照，再分別在全新的前端副本植入兩種錯誤，後端仍是真實隔離 FastAPI／SQLite：

1. `anonymous-source`：僅私人來源 locations 的 GET 錯用測試管理金鑰，讓匿名請求拿到 200。原 session 案例必須在 `F05_ANONYMOUS_SOURCE` 的 401 斷言失敗。
2. `false-publication`：發布代理回報成功，卻不向後端送出發布。原發布案例必須在 `F05_PUBLISHED_READER` 斷言失敗，因為全新讀者仍讀到舊版。

這不是把測試改成預期故障會通過；執行的是原本的 E2E 斷言，再由獨立的校驗判定函式核對案例名稱、viewport、唯一執行、失敗狀態與指定錯誤。漏跑、重試、全域錯誤、啟動失敗、錯誤案例失敗或一般 timeout 都不計為成功捕捉。

每次校驗建立 `tmp/verification/integration/calibration/run-*`，保存 summary、每輪 HTML／JSON／版本、帶雜湊的修改清單與實際 mutated-route.ts。`calibration/latest.json` 指向該次結果（RUNNING／PASS／FAIL）。正常對照報告位於該 run 的 `none/report/index.html`；最後一輪的一般 integration 報告會顯示預期故障，須與校驗摘要一起閱讀。

校驗前清除上一輪的結果及版本檔，並確認各輪來源雜湊一致、正式代理檔未變。未識別的故障、重複／消失的注入位置或模型模式都拒絕啟動。所有注入只寫入 disposable snapshot，不修改產品／後端；也不啟動模型。這僅是兩個受控缺陷的捕捉證據，不是權限完整性證明或真實事故召回率。

## 真實 PDF 閱讀器

`npm run verify:pdf` 沿用隔離真實前後端（3027／8027），使用完整 Chromium 的原生 PDF extension，不以 HTML 原書取代 PDF。桌面 1440×900、窄版 390×844 都走網站來源頁 → 選第 2 頁 → 原圖放大 150% → 實際「開啟來源 PDF」連結 → 原生第 2 頁 → 第 3 頁 → 關閉並返回閱讀。

桌面透過可見原生工具列驗證第 3 頁、150% 縮放，再於該縮放定位第 3 頁，並檢查 active thumbnail。Chrome 縮放保留視窗位置，頁碼是依當下可見頁而變；不能假設先前輸入的頁碼永遠鎖住。窄版的原生編輯工具列會隱藏，改走網站的下一頁與 target=_blank 來源連結；已載入 PDF 的 hash-only 導覽會被 Chrome 忽略，不把網址變化誤當成換頁。沒有強制操作隱藏欄位或設定閱讀器內部狀態。

報告與成功截圖在 `tmp/verification/pdf/report/index.html`，包含受測版本與隔離資料庫資訊；失敗保留 trace。2026-11-19 額外核准的一輪結果為 2/2 PASS（18.3 秒），桌面／窄版成功截圖已人工查看。這是桌面 Chromium 的兩種 viewport，不等於實體手機或所有 PDF 軟體皆驗收。使用合成測試 PDF，不宣稱任何實際桌遊內容已核對。

## 性質與差異測試

`verify:properties` 使用 fast-check，每項生成 1,000 組輸入，覆蓋有效規則欄位序列化往返、頁碼去重排序／越界拒絕、PDF 連結版次及實體頁保留、推薦人數分區不重複。只對已定義的有效欄位契約做往返，不聲稱所有任意 Markdown 均可無損。輸出 seed；失敗顯示縮減後的反例與 path。

`verify:differential` 將 `VERIFICATION_BASE`（預設 HEAD）解析為不可變 commit，從該 commit 讀取 `src/lib/picks.ts`，以相同 2,000 組輸入比較目前推薦轉換。保留順序與所有欄位，不正規化、不忽略差異；已核准變更列表目前為空，契約變更須交由人裁定。另故意丟掉一個推薦分區作負面對照，確認差異確實被抓到。報告、舊版原始碼、seed、shrunk counterexample 及原始兩邊結果保存在 `tmp/verification/differential/run-*` 與 latest.json。

可用 PowerShell 設定 `$env:VERIFICATION_SEED='20261119'` 重現；差異比較可設定 `$env:VERIFICATION_BASE='<commit SHA>'`。它是推薦轉換的第一個差異執行器，不是全站 API／模型輸出的逐字比較。

## Observe CI 與可信任規則

新增兩個 GitHub Actions workflow，需提交至儲存庫後才能在 GitHub 執行；本機測試不代表已在 GitHub 啟動。

- `verification-candidate.yml`：一般 pull_request，唯讀權限、無秘密、checkout 不保留憑證；執行 test／lint／build、性質、差異、fixture E2E 與故障校驗，保留「不受信任候選證據」。不啟動模型；相鄰私有後端不在一般 runner 中，因此真實整合與 PDF 項目不假裝已跑。
- `verification-observe.yml`：pull_request_target 與候選 workflow 完成後，僅 checkout PR 的 base SHA；透過 GitHub API 讀變更檔名與候選 SHA。絕不 checkout、安裝或執行候選程式。`observe.mjs` 再以 `git show <base SHA>:scripts/verification/observe-rules.json` 讀規則，沒有退回工作區規則的路徑。規則、測試、manifest 或 workflow 變動明確要求人工審查。

可信任 observer 輸出需要哪些檢查、缺少的證據及 `wouldBlock`，exit code 不因 wouldBlock 改為失敗。PR 自產證據不是獨立背書，目前不會因候選 job 綠燈就把缺口改成 PASS。它不下載或執行 PR artifact，避免受信任 job 執行候選內容。

`npm run verify:observe` 需要 `VERIFICATION_OBSERVE_INPUT` 指向可信任事件準備的 JSON（base、candidate 必須完整 40 字元 SHA、files、可選 evidence）。規則須已存在於 base commit；初次導入前，拿 HEAD 執行會因尚未提交規則而安全失敗。`observe.test.ts` 在暫存 Git 儲存庫建立 base，再讓候選刪光規則，驗證基底要求仍有效；也驗證過期／不受信任證據不會通過。

Observe 尚不等於 enforce：沒有改 branch protection，也沒有自動阻擋提交／合併。外部 CI 的首次執行、誤報觀察及是否升級強制，仍須在合併這些設定後依實際記錄判斷。

2026-11-19 啟用更新：PR #2 已將獨立 main-bootstrap profile 合併到 main（b18121c），候選 run 44543637655 與實際 observer run 44548385302 均通過。後者的 artifact 證明規則來自 b18121c，觸發 verifier 人工審查及 wouldBlock=true 而不 enforcement。完整本機 browser／backend／PDF 仍未隨網站修改上 main，不能稱雲端已覆蓋；臨時啟用 PR #3 已關閉且未合併。詳見 docs/verification-mechanism.md 的雲端導入紀錄。
`npm run sit` 與 `npm run verify` 共用 Playwright 的伺服器設定。兩者都會拒絕使用已在 3026 監聽的服務。不同工作區請依序執行，避免連到其他版本。
瀏覽器校準由 calibrate.mjs 為每個對照案例分配獨立的 127.0.0.1 連接埠，透過內部 VERIFICATION_CALIBRATION_PORT 同步啟動器和測試。校準摘要記錄各案例實際連接埠，仍禁止重用其他服務。
若其他工作區正在使用 3027/8027，可在該次 PowerShell 工作階段設定 `$env:VERIFICATION_INTEGRATION_PORT_OFFSET="10000"`，此時 verify:integration、verify:pdf 和 verify:integration:calibrate 共用 13027/18027，僅限本機。完成後移除該環境變數。
