# 私人文字 PDF 試用版交付

## 規則書批次上架與 B 類背景佇列推進（2026-12-09）

完成共 **29 款**規則書正式上架／更新至 `https://boardgame-olive.vercel.app`（公開目錄由 159 款增至 **187 款**，其中 `Darwin's Journey` 升級至 gen 3），皆通過 `scripts/verify-editorial-source.py --publication`、`scripts/publish-editorial.py`、`scripts/verify-public-rulebooks.py` 與 Playwright 無頭 Chromium（`scripts/verify-public-browser.cjs`）匿名讀回驗證（0 頁面錯誤）：

| 遊戲 | BGG ID | 類別 | 公開版次／區塊 | 驗證結果 |
|---|---|---|---|---|
| **Snow Planner（雪山畫策）** | `bgg-377336` | B 類掃描 OCR 審校 | gen 1 (`6c931b8a...`), 42 blocks (6 rules, 3 FAQ) | PASS（API + Chromium） |
| **Smartphone Inc.（手機帝國）** | `bgg-246684` | B 類掃描 OCR 審校 | gen 1 (`492245c9...`), 49 blocks (7 rules, 3 FAQ) | PASS（API + Chromium；補單獨重同步解決並行目錄覆寫） |
| **Tycoon: India 1981（印度大亨 1981）** | `bgg-372571` | A 類官方文字層 PDF | gen 1 (`979ade4b...`), 50 blocks (6 rules, 3 FAQ) | PASS（API + Chromium） |
| **Trickerion: Legends of Illusion（魔幻傳奇）** | `bgg-163068` | A 類官方文字層 PDF | gen 1 (`b2fe1793...`), 44 blocks (6 rules, 3 FAQ) | PASS（API + Chromium） |
| **Barrage（強國爭壩）** | `bgg-251247` | B 類掃描 OCR 審校 | gen 1 (`712de8ff...`), 42 blocks (6 rules, 3 FAQ) | PASS（API + Chromium） |
| **Barrage: The Leeghwater Project（強國爭壩：利格瓦特計畫）** | `bgg-263711` | B 類掃描 OCR 審校 | gen 1 (`afbca9a6...`), 26 blocks (4 rules, 3 FAQ) | PASS（API + Chromium） |
| **Yeti Snack!（雪怪吃點心）** | `bgg-423231` | A 類官方文字層 PDF | gen 1 (`ff656215...`), 22 blocks (4 rules, 3 FAQ) | PASS（API + Chromium） |
| **Majolica: Revised Edition（馬約利卡：修訂版）** | `bgg-402366` | A 類官方文字層 PDF | gen 1 (`fcb26aa1...`), 24 blocks (4 rules, 3 FAQ) | PASS（API + Chromium） |
| **Cat Between Us（與貓的距離）** | `bgg-433074` | A 類官方文字層 PDF | gen 1 (`a3ac6064...`), 28 blocks (4 rules, 3 FAQ) | PASS（API + Chromium） |
| **Power Grid（電力公司：充電重製版）** | `bgg-2651` | A 類官方文字層 PDF | gen 1 (`46031cac...`), 36 blocks (5 rules, 3 FAQ) | PASS（API + Chromium） |
| **Formosa Tea（台灣製茶錄二版）** | `bgg-287941` | A 類官方文字層 PDF | gen 1 (`fd7b7011...`), 31 blocks (3 rules, 3 FAQ) | PASS（API + Chromium） |
| **The Castles of Burgundy（勃根地城堡）** | `bgg-271320` | A 類官方文字層 PDF | gen 1 (`98339d34...`), 37 blocks (4 rules, 3 FAQ) | PASS（API + Chromium） |
| **Alchemists（煉金術士）** | `bgg-161970` | B 類掃描 OCR 審校 | gen 1 (`12a1d447...`), 39 blocks (5 rules, 3 FAQ) | PASS（API + Chromium） |
| **Alchemists: The King's Golem（煉金術士：國王的傀儡）** | `bgg-204650` | A 類官方文字層 PDF | gen 1 (`a7384e52...`), 33 blocks (3 rules, 3 FAQ) | PASS（API + Chromium） |
| **Reef Project（珊瑚計畫）** | `bgg-419199` | A 類官方文字層 PDF（無損壓縮 47.18 MB） | gen 1 (`4d2ac7d7...`), 33 blocks (4 rules, 3 FAQ) | PASS（API + Chromium） |
| **Life Express（人生特快車）** | `bgg-446254` | B 類掃描圖檔審校 | gen 1 (`6226d0e1...`), 21 blocks (3 rules, 3 FAQ) | PASS（API + Chromium） |
| **Sweet Lands** | `bgg-425445` | A 類官方文字層 PDF | gen 1 (`0e9a6593...`), 34 blocks (5 rules, 3 FAQ) | PASS（API + Chromium） |
| **Recall** | `bgg-446493` | A 類官方文字層 PDF | gen 1 (`1355ecdc...`), 36 blocks (5 rules, 3 FAQ) | PASS（API + Chromium） |
| **Orloj: The Prague Astronomical Clock** | `bgg-429405` | A 類官方文字層 PDF | gen 1 (`3693ee16...`), 32 blocks (5 rules, 3 FAQ) | PASS（API + Chromium） |
| **Oranienburger Kanal** | `bgg-352695` | A 類官方文字層 PDF | gen 1 (`25f7d4ce...`), 34 blocks (5 rules, 3 FAQ) | PASS（API + Chromium） |
| **T.I.M.E Stories** | `bgg-146508` | A 類官方文字層 PDF | gen 1 (`542e7c9b...`), 36 blocks (5 rules, 3 FAQ) | PASS（API + Chromium） |
| **Men-Nefer** | `bgg-404431` | A 類官方文字層 PDF | gen 1 (`91677986...`), 38 blocks (4 rules, 3 FAQ) | PASS（API + Chromium） |
| **Salton Sea** | `bgg-402663` | A 類官方文字層 PDF | gen 1 (`7ef6fc84...`), 44 blocks (4 rules, 3 FAQ) | PASS（API + Chromium） |
| **Cat Town（貓街）** | `bgg-204141` | B 類掃描長圖直接檢視審校 | gen 1 (`8a0cf386...`), 18 blocks (3 rules, 3 FAQ) | PASS（API + Chromium） |
| **Darwin's Journey（達爾文的旅程）** | `bgg-322289` | A 類出版社官方 PDF（ThunderGryph） | gen 3 (`97d3584f...`), 54 blocks (4 rules, 3 FAQ) | PASS（API + Chromium） |
| **Barrage: 5th Player Expansion（強國爭壩：五人擴充）** | `bgg-304453` | A 類出版社官方 PDF（Cranio Creations） | gen 1 (`44b09a40...`), 16 blocks (2 rules, 3 FAQ) | PASS（API + Chromium） |
| **Smartphone Inc.: Update 1.1（手機帝國：1.1 更新）** | `bgg-285513` | B 類出版社官方 PDF 逐頁檢視審校（Arcane Wonders） | gen 1 (`565367d3...`), 26 blocks (3 rules, 3 FAQ) | PASS（API + Chromium） |
| **Pax Renaissance: 2nd Edition（和平：文藝復興二版）** | `bgg-308119` | A 類官方 Book I PDF（Ion Game Design） | gen 1 (`1c6cd549...`), 51 blocks (4 rules, 3 FAQ) | PASS（API + Chromium） |
| **The Elder Scrolls: Betrayal of the Second Era（上古卷軸：第二紀元的背叛）** | `bgg-356080` | A 類出版社官方 PDF（Chip Theory Games，無損壓縮 42.52 MB） | gen 1 (`7915ebb8...`), 37 blocks (4 rules, 3 FAQ) | PASS（API + Chromium） |

另已下載並排入 B 類本機背景佇列（`docs/knowledge-drafts/rulebook-import-queue.json`，0 雲端費用，僅回匯 `review` 待審）：
- **Barrage（強國爭壩）**（`bgg-251247`，15 頁掃描 PDF，job `083f8c44ca1d4adbb8c984de8d0122ca`）
- **Barrage: The Leeghwater Project（強國爭壩：利格瓦特計畫）**（`bgg-263711`，5 頁掃描 PDF，job `16f798b5b15e4f4b8e10276174317646`）

同步強化 `scripts/verify-editorial-source.py`（支援無原生文字層之掃描 PDF 仍嚴格檢查來源 ID、頁數、頁碼範圍與非空原文欄），並將 `scripts/rulebook-queue-runner.py` 強化為優先呼叫後端 `.venv` Python 以保持 PyMuPDF 圖片雜湊一致。

## B 類掃描書背景佇列匯入完成（2026-12-09，回匯至 `review` 待審）

依使用者核准的方案 B，以本機 Ollama（`127.0.0.1:11434`，零雲端費用）透過 `scripts/rulebook-queue-runner.py` 搭配 `docs/knowledge-drafts/rulebook-import-queue.json` 執行兩本掃描／低文字層規則書的背景批次辨識，並回匯至私有匯入 API（`http://127.0.0.1:8014`）的 **`review`（待審）** 狀態，全程不自動發布或標記已確認：

| 遊戲 | BGG ID | Job ID | 頁數 | 狀態 | 備註 |
|---|---|---|---|---|---|
| Smartphone Inc. | `bgg-246684` | `72d45125109a48b5b8c63974581c5faf` | 24 / 24 | `review`（PASS） | 第 22–24 頁初次回匯遇 `422 來源圖片雜湊不符`（系統 Python 與後端 `.venv` 的 PyMuPDF 版本差異），改以後端 `.venv` 重算 `image_sha256` 後回匯通過，並已將 `rulebook-queue-runner.py` 強化為優先使用後端 `.venv` Python |
| Snow Planner | `bgg-377336` | `c4a2ab718a2348e0aca0d809b13ac22e` | 16 / 16 | `review`（PASS） | 全部 16 頁完成本機辨識並回匯待審 |

本次未異動正式網站發布資料（兩本仍位於私有待審區，須經對照原書審校並編纂成正式版編輯稿後，再以 `scripts/publish-editorial.py` 發布）。本批次產出與進度記錄於 `tmp/queue-state.json`、`tmp/queue-results/`。

## QA-SOURCE-SELECTION 真實v10生成：全面授權後的下一道品質門檻（E2E通過，回答範圍仍未過）

使用者明確完全授權完成本串需求與任務；以目前桌遊規則問答與其既有品質門檻為範圍，不把授權當無限模型預算或改寫既有FAIL。下一道必要檢查是尚未執行的v10來源選擇契約真實生成。固定上一包相同Hegemony v1.2開發題／原件hash／qwen3:8b模型與證據，既有13次累計保留，本次最多新增4次（公開1、私人3），累計最多17、100000 Token保留上限／720秒推論保留量、15分鐘批次，單次模型入口不重試。沒有雲端、下載、付費或部署；不並行其他重型檢查。若未通過，依兩輪策略／90分鐘及三次修正上限保存具體失敗，不自動重送同策略。既有停止的其他實驗不因全面授權重設成本。

預期：公開答案可追溯原頁並完成桌面／手機保存reload；私人新盤點不輸出自由裁定，生成／audit只收到程式裝配原文，最終只判罷工標記對該公司生產的影響，不泛稱整個Production Phase或保證公司一定生產。已知可答題須有實際支持答案，拒答／partial不能自動當品質過關；情境不足題0呼叫澄清。先跑現有verify:qa-model，不改oracle，逐項工程對照原文。即使全綠仍僅開發案例通過，不是24題／三書60題或80題人工驗收；獨立保留集不得混入模型輸入。證據放 `tmp/qa-source-selection-20261121/real-v10`，含原始payload／回應、帳本、版本及語意自查，與先前v9結果分開。

實際準備失敗保留setup-failure.log：新版發布要求逐章核准，舊model_backend.py只save→publish，被422攔下，文字派送0。依現行integration fixture方式增加review_chapters→review_chapter後才publish，沒有放寬產品限制；這是本輪唯一維護程式變更（scripts/verification/model_backend.py兩行），隔離自動核准不是人工品質評分。重新準備後真正執行一次生成，不重送已生成題目。

`npm run verify:qa-model`：3項PASS／1項明示skip（204.290秒），公開桌面真實新生成、私人桌面真實檢索與盤點／生成／audit、公開手機cache保存讀回通過；私人手機為避免重複呼叫而skip。公開內容自查PASS，與上次一致地限定「不會因這枚罷工標記跳過生產」，引文R1逐字、PDF第16頁本機原件、保存／records URL／reload成功。私人主結論已有實質改善：不再寫「不會跳過生產階段」，改成對該公司、該標記的因果裁定；新盤點只required／irrelevant與空uncertainty，後續requirement確為完整原文。未產生unresolved，真實不確定出口能力仍INCONCLUSIVE。

工程內容自查仍FAIL於「回答範圍」：私人第二項另加「若某家公司有罷工標記，則該公司不能以任何方式生產，包括在行動階段進行生產」，不是目前標記已移除情境需要的額外裁定，且另引的R009包含Middle Class Extra Shift只讓中產工人生產的例外及非營運時移除標記，答案未交代。不能僅憑此直接斷定公司／工人術語下的每種遊戲裁定均錯誤；已確認的是它違反本題限定範圍，容易把另一時點的概括規則混入本題。主R005裁定PASS與整體回答範圍FAIL分開，不將瀏覽器3綠當完整品質通過。前端實際顯示「完整回答」，已檢視desktop-private-answer.png，這是需後續改善的語意接受缺口。

離線定位：盤點仍把R009列required；生成被要求涵蓋全部selected requirements，於是附加通則。audit把完整R009在理由中縮成前兩句，接受了該背景項與結論，未評估與目前標記已移除情境的必要性。inventory_coverage只連結相同原文是否出現於claim evidence，不能證明每個限定都在繁中正確表述；claim_valid的例外字詞門檻只辨unless／except等，並非通用語意判斷。不能用把所有however都判例外或強制只准一個claim來假修：前者會拒絕含背景例外但本題支持正確的主結論，後者也不能阻止一個claim混入無關裁定。沒有為單一題目加入遊戲ID／問題字串專用產品答案或弱化oracle。

實際帳本4筆、6824 Token、文字派送36.547秒；原13加本次4＝累計17。原始真實payload／回應在real-calls.jsonl、public-output.json、private-output.json；summary.json及model-run/version.json／JSON／HTML／trace固定。本次並非獨立審核或保留集驗收，不晉升24題／60題；80題人工完成仍0。模型批次結束後重跑verify:calibrate，正常3項及時間／錯誤來源兩個指定故障摘要PASS（另存calibration證據）；不以故障exit1冒稱產品失敗。

目前仍未完成的需求是新生成的回答範圍與必要例外接受門檻，以及通過後的擴大題組與獨立原文驗收；全面授權不等於可以把它們標完成。本輪4次已用完，不為擴大或修同題直接追加。下一個不同假設應針對「盤點選中不等於必須在答案逐項重述」的契約，先以保存輸出設計相關性／例外正反例與不誤拒主答案的接受規則，再決定有界實測；不再只加一段提醒或堆額外審核層。本次沒有部署、雲端、下載或外部傳訊。

## RULES-VERIFY-CHANGE-20261121，玩家閱讀及送審驗收

依使用者要求執行 verify-change，結論為整體未通過。真實正常入口補驗發現只有待審的遊戲被公開清單過濾；另在 sessionStorage 讀取失敗時待審選擇被跳過，正文消失。完整預期、重現、逐項 PASS／FAIL／NOT_RUN／INCONCLUSIVE 與版本雜湊在 `docs/knowledge-ux-plan.md` 的 verify-change 驗收節，證據在 `tmp/change-acceptance-20261121`。

標準固定資料瀏覽器 12 案例、真實前後端正常對照 4 案例、原生 PDF 2 案例、兩種驗證器各自既有故障校驗皆通過；補充探查的兩個缺陷不被這些通過結果取代。前端 269、後端 482 案例通過。首次建置遭遇 Turbopack 字型快取解析失敗，保留原始產物後乾淨產物建置通過。

本次無新模型派送、雲端呼叫或費用。固定問答回放與原生自製 PDF 檢查只驗介面與來源定位；真實新生成品質及出版社原書語意核對未執行，80 題人工核對仍為 0。產品程式的 334 個相關來源與測試雜湊在驗收前後一致，兩個缺陷仍待修復。

## QA-SOURCE-SELECTION 真實保存續驗：隔離DB正式初始化（保存整合通過，模型品質仍未驗）

使用者在verify-change指出缺口後要求下一步，授權在隔離測試副本套用目前正式初始化並有限續驗。沿用原包模型新增0、累計13、雲端／下載／部署0；不修改產品或原始DB。預期：正式init_editorial_db補齊缺表、所有既有資料列保持完全相同、重複初始化不改資料；目前Next／FastAPI使用真實模型已存cache，桌面／手機完成原頁核對、返回questions、確認保存、紀錄URL與reload；派送帳本仍原4筆。新v10生成語意品質依然NOT_RUN。

證據獨立保存在 `tmp/qa-source-selection-20261121/initialized-resume` 及initialized-service，不覆寫先前FAIL。本輪只一組環境修復假設，最多兩輪適配修正／90分鐘；正常續驗一次，通過後另用既有阻擋導航缺陷作指定斷言校準，非生成重試。先以SQLite唯讀backup建立新副本，呼叫真實初始化兩次並逐表核對既有資料，未補手寫答案、未啟動worker。正常／故障證據分開，不以故障紅燈當產品FAIL或以無關錯誤冒充校準成功。

結果PASS：使用目前真實服務相同的 `src.editorial_api.init_editorial_db`（local_knowledge_server及app均由此初始化），在新備份副本增加editorial_submissions、editorial_chapter_reviews；初始化前後所有既有表資料列逐項完全相同，再執行一次資料不變。`first-initialization.json`保存首次新增表與兩項保留／冪等檢查。根因為先前臨時cache續測服務未呼叫新版初始化，不是已證明正式服務缺少遷移；本輪只修正隔離服務生命週期，不修改產品／後端或原始DB。

正常 `npm run verify:qa-model -- --config tmp/qa-source-selection-20261121/initialized-resume/cache.config.ts` 桌面／手機2項PASS（21.086秒）：真實Next代理→FastAPI→隔離SQLite讀取原模型生成答案，kind=cache；原文逐字相符，實際打開固定hash原PDF第16頁本機渲染；從來源返回questions仍有原答案；確認保存後進入records URL，reload可見完整問題、答案、原文及保存者確認標記。保存紀錄是瀏覽器本機儲存，不宣稱跨裝置／伺服器問答紀錄；API答案cache來自真實DB，無route.fulfill或手寫替代回應。normal-results.json、normal-version.json、normal-results/與normal.log獨立保留；已實際檢視手機紀錄頁及原頁截圖。

導航校準PASS：正常通過後僅桌面啟用既有QA_CACHE_BLOCK_RECORD_NAV=1，故意阻止「查看這筆紀錄」導航；原答案／引句仍可在問答頁看到，新records URL斷言精準FAIL。collect.py核對只有該案例及該錯誤、無全域錯誤，並核對old-checks-would-have-passed附件的實際questions URL。故障結果保留results.json／results/及navigation-control.log；只有summary.json判定才計校準PASS，不能將測試exit1泛稱產品失敗或忽略。未調整產品與既有斷言取得綠燈。

最終summary.json核對原副本與本輪副本的派送帳本逐筆相同、仍4筆，新增0、歷史累計13不重置；受測產品來源hash未變，唯前端隔離副本停用Google字型下載的既有適配另列。沒有部署、推送、原DB寫入或新模型呼叫。本輪的C5保存整合缺口在「正式初始化後的新隔離副本」已補足；舊未初始化環境FAIL原封保留，不追改其報告。C6真實v10新生成／私人語意品質仍NOT_RUN，舊語意錯誤沒有自動解除；遠端出版社PDF／原生viewer不在本次離線續驗範圍。

## QA-SOURCE-SELECTION 驗收：verify-change（部分通過，保留真實整合與品質缺口）

使用者明確要求先列受影響流程及可觀察完成條件，再驗收目前變更。本次固定最近的盤點契約／F04引用返回／F06保存，不將其他並行UI、送審、會議或CI工作一併宣稱驗收。依verify-change、personal-dev-verification與本專案政策執行；沿用原包0模型／雲端／下載／部署及停止規則，不增加已停止的cache續測修正輪次。預期依據為使用者已確認的問題／答案／原文契約與既有新盤點要求；測試於執行前固定hash，不修改斷言，仍屬工程自查而非獨立trusted CI。

| 案例 | 可觀察完成條件 | 選用證據 |
|---|---|---|
| C1 來源盤點 | required依固定ID裝配完整原文給生成與審核；不接受偷帶裁定、舊格式、未知／缺漏ID | 焦點及完整後端回歸、來源hash |
| C2 未決停止與保存 | unresolved停止後兩階段；無確定結論／引文／追問缺漏；伺服器保存診斷，reload歷史一致 | 真實Next／FastAPI／SQLite＋受控模型回應的inventory E2E，桌面／手機 |
| C3 原文返回及參考問答保存 | 原頁可見、回questions仍有原答案；確認前不能保存；紀錄URL及reload後問題／答案／原文一致 | 固定資料verify E2E，桌面／手機；不冒充真實模型生成 |
| C4 檢查器有效 | 正常對照通過，時間／來源已知故障在指定斷言失敗 | verify:calibrate；私人已知範圍錯誤及保存導航缺陷另核對既有校準的規則hash |
| C5 舊真實答案DB整合 | 當前API能載入隔離副本並完成來源／返回／保存讀回 | 保留既有FAIL，唯讀檢查缺表及版本適用性；不未經修正反覆重跑 |
| C6 新生成語意品質 | 真實新v10答案的裁定、條件、例外與原文支持正確 | 本次額度0，NOT_RUN；舊語意FAIL不因受控綠燈解除 |

前端HEAD `1a7bdf7816b8d1f79eb2c9ea671d8ce5d51fc050`、後端HEAD `c797fbb235071eeffde68363a6ab003d73e5cc22`均有既有未提交／未追蹤內容；不能只用HEAD辨識受測版。`tmp/qa-source-selection-20261121/acceptance/before.json` 保存目前src、驗證腳本、manifest及後端src／相關測試的完整hash；其中上一包5份盤點相關檔均一致。不得將目前dirty-tree測試標為不可變base或獨立CI。實際命令、結果及缺口在同目錄；既有失敗不覆寫。

### 本次實際驗收結果

| 案例 | 結果 | 本次實際觀察及證據（相對acceptance目錄） |
|---|---|---|
| C1 來源盤點 | PASS | 95項焦點回歸通過；完整隔離後端482項通過。`focused.xml`、`backend-full.xml`。舊格式拒絕是已確認的刻意契約變更，不宣稱向後相容；舊保存答案未被改寫。 |
| C2 未決停止與保存 | PASS（受控模型） | `npm run verify:inventory` 桌面／手機2項PASS（51.6秒），實際跨Next代理、FastAPI、SQLite保存及歷史reload，0文字模型派送。來源選擇／盤點回應受控，非真實檢索與生成品質。`inventory-results.json`、`inventory-version.json`、`inventory.log`及inventory-artifacts。 |
| C3 原文返回與保存 | PASS（fixture） | `npm run verify` 12項PASS（51.6秒），含桌面／手機原文返回、確認前禁用保存、紀錄URL及reload，缺情境與服務錯誤不能成正式問答。來源為固定資料／HTML來源回放，不宣稱原生PDF或真實答案DB成功。`fixture-results.json`、`fixture-version.json`、`fixture.log`。 |
| C4 檢查器有效 | PASS（限定缺陷） | `verify:calibrate`正常3項PASS，ignore-time與wrong-source均在指定案例／斷言失敗，摘要全PASS（calibration-artifacts/summary.json）；故障紅燈是預期校準，不是產品回歸失敗。另用凍結的目前模型測試字串斷言，重播保存的正常公開答案及錯誤私人答案：前者通過、後者被拒，scope-calibration.json綁定規則hash。不能推為通用語意評審；保存導航的既有校準未重新跑，保留上包navigation-calibration.json為歷史證據，不混稱本次實測。 |
| C5 舊真實答案DB整合 | FAIL | 本次唯讀呼叫目前pending_versions函式對真實SQLite副本，重現no such table: editorial_submissions（result.json）。舊完整瀏覽器FAIL的API及PublishedRules hash均與本次相同；保留既有browser/results.json與trace。沒有再跑已停止的整條瀏覽器續測，也沒有補表、遷移、手寫答案或啟動模型。新證據是函式＋真實DB，不能冒稱本次完整HTTP／瀏覽器E2E。 |
| C6 新生成語意品質 | NOT_RUN | 沿用模型額度0，未執行真實v10生成；舊語意FAIL維持。`check:knowledge-quality`仍人工0/80、保留20題，只能判格式，不能判答案品質。 |

其他必要檢查：`npm test`59檔／269項PASS（41.08秒）；`npm run lint`0錯誤／2項既有警告。第一次`npm run build`因沙箱Google Fonts網路失敗，保留build.log；辨識具體連線限制後，以允許網路的相同建置命令一次執行PASS（build-network.log，含TypeScript）。未修改字型、斷言、產品或後端。完整後端使用全新KNOWLEDGE_LOCAL_ROOT、KNOWLEDGE_DISABLE_LOCAL_ENV=true，482項／814項棄用警告（90.52秒）；不寫原資料庫。核對結束時before.json中的所有受測檔案hash均未變（result.json），沒有將較早版本的綠燈當本次結果。

本次不影響F05登入／授權／發布、manuscript／頁碼連結／推薦轉換或PDF viewer的產品契約，因此未追加verify:integration、integration:calibrate、properties、differential、pdf；受控inventory已實際跨過本次受影響的問答儲存邊界。非相容性改寫，不以差異相等作oracle；未新增生成式性質測試。保存引用的真實原生PDF查看仍不在本次fixture證據範圍。所有檢查均本機工程自查，未取得trusted CI或獨立評審。

結論：C1～C4在上述邊界內通過，C5失敗、C6未執行；不能完整驗收或宣稱私人回答已變準。下一個具體待決事項是允許對隔離DB副本套用目前正式初始化／遷移後，有限重驗真實保存流程；本次只驗收，不延伸修復。帳本仍原4筆、本次新增0、歷史累計13不重置。僅新增tmp證據及本紀錄，無產品改動、提交、部署或外部傳訊。

## QA-SOURCE-SELECTION-20261121：盤點原文裝配與問答返回（契約及受控流程完成，真實保存續測未過）

使用者要求繼續。沿用上一包的13次真實呼叫與品質FAIL，本輪新增模型／雲端／下載／部署上限0；最多兩輪策略、90分鐘主動工程，三次修正未果即保留失敗交付。假設：盤點只回相關性與未決疑點，必要內容由程式依ID裝配固定原文，可消除盤點中文裁定作為後續輸入的污染；不預先宣稱小模型推論因此改善。返回超時的靜態定位為測試尋找舊「問規則」，目前UI已為「問細節」，以目前來源頁→問答→保存讀回的瀏覽器續測判定，不能只改定位就報修復。

驗收：required／irrelevant不得含自由裁定，unresolved須具體疑點且停止後兩階段；原文含否定、數字、例外及換行逐字保留，非法／未知／缺漏ID與舊盤點格式拒絕；生成與審核收到的必要內容皆由固定原文裝配，情境快照維持。既有正常、停止、例外及相依標題回歸必須保留。跑焦點與完整後端、受控inventory瀏覽器、必要前端檢查及驗證器校準；公開保存續測只讀上一包真實答案cache，不改成新生成證據。真實新契約生成品質仍NOT_RUN。

### 實作、驗證與停止

後端 `src/local_grounded_answer.py` 的盤點輸出改成relevance／uncertainty。required與irrelevant的uncertainty嚴格只准空字串（連空白也拒絕）；unresolved仍須非空具體疑點，保留原停止出口。舊自由requirement欄位拒絕，不自動忽略或當原文。程式依required ID從固定selected快照取完整原文，同時作為下游requirement與evidence.quote，生成與審核不再收到盤點的中文裁定。未改模型、檢索、推論次數、對外五種status、保存欄位或舊答案；新生成引擎標記claim-contract-v10，無audit為claim-contract-v10-no-audit。此約束阻止盤點文字污染，不保證來源選擇或後續推論必然正確。

修改4份後端相關測試：既有盤點替身更新為新輸入格式，下游必要內容的預期明確由中文摘要改成完整原文；覆蓋與claim判定的斷言未放寬。新增6組resolved偷帶裁定／空白／複製原文的拒絕、舊格式拒絕，以及生成與audit都收到完整原文的檢查。首輪焦點93 PASS／2 FAIL：遷移工具誤清掉非法參數、無claims的測試不會進audit；一次PowerShell修正命令解析失敗而未套用，重跑仍相同，兩份XML保留。實際修正替身資料後95項PASS，沒有改產品邏輯迎合結果。`focused.xml`、`focused-final.xml`、`focused-corrected.xml`可追溯。

完整後端第一次479 PASS／3 FAIL，皆為舊測試cache事件試寫預設唯讀DB；未提高權限去寫原DB，改以新的KNOWLEDGE_LOCAL_ROOT及禁用本機env，在本包隔離根目錄執行完整套件，482項PASS／814項棄用警告（58.09秒）。`backend-full.xml`保留原失敗、`backend-isolated.xml`為最終結果，`verification-summary.json`核對受測5檔與候選逐byte一致並記hash。

`inventory_backend.py`受控回應同步新契約；真實Chromium／Next／FastAPI／SQLite的unresolved桌面及手機2項PASS（16.9秒），診斷持久化及reload一致、後兩階段未執行、模型派送0。首次沙箱瀏覽器立即失敗後中止，於可啟動Chromium的執行環境通過；不是用舊results.json冒充本次結果。證據固定在 `tmp/qa-source-selection-20261121/inventory-evidence`。

目前前端59檔／269項test PASS（有既有act警告）；lint零錯誤／2警告；build含TypeScript PASS。`verify`固定資料12項PASS（35.7秒），含桌面／手機F06原頁→問細節→保存→紀錄頁→reload及缺情境／服務失敗。這是fixture E2E，不是新生成或真實答案DB的整合。模型測試舊「問規則」定位改「問細節」，新增questions URL斷言及v10預期；`--list`收集4項，不啟動模型。`verify:calibrate`正常3項、時間與錯誤來源兩個指定缺陷均由預期斷言捕捉，摘要全PASS；固定在calibration-evidence。未修改F05、PDF viewer、manuscript或推薦契約，不以本包宣稱重跑其專用檢查。

公開真實答案cache續測未過，已停止，不再重跑直到綠燈。嘗試與證據：①新沙箱TEMP與原模型DB所在TEMP不同，精確根目錄檢查拒絕啟動；改用SQLite mode=ro備份至本包可寫隔離根，原DB不寫入。②同時有其他工作更動editorial_api，舊hash守門拒絕；只固定目前API hash，未回退並行產品變更。③備份副本仍被測試拿去比對原DB路徑，兩項前置斷言FAIL，保留adapter-failure.json後修正為精確副本路徑及本次版本。④最後實際目前API載入舊DB副本時500：`sqlite3.OperationalError: no such table: editorial_submissions`，桌面找不到問題欄位、手機NOT_RUN。`browser/results.json`、trace、error-context與cache-service/version.json保留此失敗。沒有修改舊DB資料內容、偷偷補手寫答案或把新API失敗算成返回成功；沒有再進行schema適配／追加續測。後續須先確認這個舊測試DB副本可否套用目前正式初始化／遷移，再做一次有限續測，由使用者判斷後續範圍。

原始及備份DB帳本逐筆完全相同、均4筆；本包新增推論0、歷史累計13不重置，未部署。`check:knowledge-quality`只通過格式，人工仍0/80、保留20題。真實新v10生成品質NOT_RUN、真實舊答案DB目前整合FAIL；不宣稱私人語意錯誤已修好。舊JSONL使用舊盤點格式，未將它轉寫成新模型輸出或冒稱當前完整重播通過。下一步優先處理已具體定位的測試DB schema相容性；模型比較需另有明確有限額度，不能由本包的受控綠燈自動啟動。

收尾：已實際檢視本輪手機unresolved reload截圖，顯示來源不足及停止生成、歷史紀錄仍存在；固定資料12項的JSON／版本／HTML另存fixture-results.json、fixture-version.json及fixture-report。相關文件及後端受影響檔的diff whitespace檢查PASS；自有3026／3038／8038／3048／8048埠均已關閉。沒有提交、推送或部署；工程精確用時及Codex Token用量未知。

## RULES-REVIEW-20261121，送審與逐章發布機制

本次為玩家正式／待審閱讀及管理者章節核准的資料流實作，需求與驗收詳見 `docs/knowledge-ux-plan.md` 的實作工作包二。使用自製隔離遊戲、SQLite 及既有固定回答，文字模型派送 0、雲端呼叫 0、新費用 0。沒有重新開啟已停止工作包的推論預算。

真實 Chromium／Next.js／FastAPI／SQLite 正常對照涵蓋私人稿不公開、明確送審、玩家勾選待審與只有待審自動閱讀、原文對照、逐章審查及整份發布後的新讀者重讀。故障校驗另確認匿名私有來源及假發布仍能被原有指定斷言抓到，精確結果以 `tmp/verification/integration/calibration/latest.json` 及其固定 run 子目錄為準。受測版本與檔案 hash 在各輪 version.json，重跑不得混用舊版本證據。

此包不判定生成答案的語意品質。`check:knowledge-quality` 格式通過，但 80 題仍有 0 題人工核對完成；既有問答品質缺口及原工作包停止條件持續有效。待審內容的提問目前仍限正式版契約，只有待審時提供閱讀與原書核對。

## QA-REAL-CONTRACT-20261121：新盤點契約的真實生成與E2E（驗證收尾，品質未通過）

使用者在查看進度後要求下一步。本包只驗證已實作的新內部契約，不再修改提示詞或重送舊WP-02。新策略相較先前單純提示補強，已具備來源ID附原文、合法unresolved停止出口、同一確認情境快照及審核情境傳遞；離線／受控回歸已通過，但模型實際使用能力尚未測。替代方案是繼續堆疊提示或切模型，本包均不採用。

基線為QA-ANSWER-CONTRACT的真實失敗，以及QA-INVENTORY-RESOLUTION的471後端／220前端與受控E2E通過；歷史真實派送9次保留，不重置或混入本包。固定Hegemony v1.2原件hash `0a7bb709a5d2bf8774e5a48446b8f79211e08bb98fa0a0ffd75ef870b895d8b9`、已確認開發題及既有qwen3:8b digest `500a1f067a9f782620b40bee6f7b0c89e17ae61f686b92c24933e4ca4b2b8b41`；不給生成模型評分答案鍵。題目原有範圍提醒保留供前後比較，不當未提示或獨立題庫驗收。

可否證假設：公開新契約可產出有規則理由及引用的答案，並完成原頁核對／保存／reload；私人對已知可答題不因新增unresolved出口而一律拒答，且不擴張成確定生產。情境不足觀察題應0推論澄清。此小案例不能證明所有未知證據題會正確選用unresolved，若仍未覆蓋則明列缺口，不為測到新狀態人工改答案。

完成／停止：僅執行一次現有verify:qa-model，保留原有斷言，再逐項工程對照原文；內容失敗仍記FAIL，即使UI檢查通過也不自動算語意通過。公開桌面失敗則手機skip，不補發；私人手機不另生成。最多新增4次文字派送、100000 Token保留上限、720秒派送保留量、15分鐘批次；沿用每階段35／60秒及既有取消清理。失敗計入，同一問題不重試，不重設資料庫追加呼叫。若用滿，歷史加本包累計最多13次；無新增雲端、付費、下載或部署。最多一輪驗證／90分鐘主動工程。依既有硬上限及守門執行，執行期間不併行完整套件／建置。

證據保存在 `tmp/qa-real-contract-20261121`，含原始模型輸入／輸出、帳本、來源及程式hash、瀏覽器JSON／HTML與截圖；只讀既有模型清單已確認可用。實際服務全部使用隔離SQLite／儲存與loopback，不使用正式資料、正式密碼或常駐worker。開始前保留既有model測試輸出，結束核對用量與自有服務退出。

### 實際結果與限制

真實 `npm run verify:qa-model` 為2 failed／1 passed／1 skipped：公開桌面與手機卡在過時的來源連結名稱；私人結構檢查雖通過，工程逐項對照原文仍判語意FAIL。實際新增4次本機派送（公開1、私人盤點／生成／審核3），6662 tokens、文字派送30.905秒，歷史累計13次。原始模型輸入輸出、四筆帳本及固定來源比對保存在 `tmp/qa-real-contract-20261121/model-run`、`real-calls.jsonl`、`dispatches.json`、`fixed-evidence-comparison.json`；來源證據與前包相同，非獨立保留題。沒有追加生成、雲端或部署。

公開內容在本開發題的工程自查PASS：回答「不會」，理由明確限定為工資第3級時移除該枚罷工標記，因此不會因該標記跳過生產，引用R1並由程式附原文。已實際開啟固定hash原件的第16頁本機渲染核對。私人仍寫「不會跳過生產階段」，將公司裁定擴張到整個階段；盤點R005的requirement已出現同樣錯誤，後續審核仍接受它。盤點另選R009而省略其例外，審核雖刪掉部分額外結論，未阻止主要範圍錯誤。這是最早可見錯誤位置，不能據此證明單一根因。本次未產生unresolved，真實模型是否會正確使用此出口仍INCONCLUSIVE；情境不足的澄清未增加派送。

驗證器修正限 `scripts/verification/model.e2e.ts`：更新目前來源名稱並斷言PDF第16頁URL、加入私人已知錯誤字串回歸，以及保存後先等紀錄頁URL再reload、核對問題標題與確認標記。先前僅答案／引句可在問答session恢復時誤通過；受控阻擋紀錄導航已證明舊兩項檢查會通過，而新URL斷言精準失敗（`cache-resume/navigation-calibration.json`）。新私人斷言用保存的正／負輸出校驗，接受公開正常回答、拒絕私人已知錯誤；未重送模型，亦非通用語意評審。`verify:qa-model -- --list` 收集4項；`verify:calibrate` 正常3項及兩個預期故障校驗PASS。未把過往471／220項等結果當今日重跑。

保存續測使用原隔離SQLite與真實Next／FastAPI，模型派送上限0，只讀回本次真實生成的cache。較早的桌面／手機強化保存檢查2項PASS，並保留實際紀錄頁截圖。其後在最新工作樹續測，桌面從來源返回「問規則」時超時，手機未執行；此FAIL原封保留在 `cache-resume/latest-tree-failure.json` 及同名目錄。版本比對發現PublishedRules元件、測試及knowledge.css已與本輪起始不同，未回退或修改這些並行變更，也不能將早期綠燈套到目前版本。

最後僅作一次版本隔離確認：前端固定到原模型執行的 `tmp/verification/model/app-gzUuGB/src`，後端核心hash核對，仍使用原DB／0派送上限。桌面與手機2項PASS（18.389秒）：原頁核對、保存、紀錄URL、問題標題、確認標記及reload；`cache-resume/results.json` 與 `frozen-version-adapter.json` 綁定此快照，附加帳本仍為原4筆。這是原始版本的真實快取整合E2E，不能宣稱最新版工作樹通過，也不覆寫原模型命令的紅燈。隔離自動化勾選確認並非真人獨立標註；遠端出版社可用性／原生PDF viewer仍NOT_RUN。

判定：本輪實測與失敗定位完成，整體品質FAIL；人工題庫仍0/80、20題保留不變，不晉升擴大測試。下一個可審查假設是讓盤點只選來源ID／原句而不先自由撰寫裁定，再檢查生成對範圍的遵守；本輪尚未實作，也未取得額外模型額度。最新前端返回操作需獨立定位；沒有為求全綠繼續重跑。本輪只修改上述驗證器及其README／此任務紀錄，未修改產品或後端程式。

## QA-INVENTORY-RESOLUTION-20261119：盤點不確定出口與確認情境快照（程式與受控驗證完成）

本包落實上輪已定位的兩個內部契約缺口，不追加模型提示實驗。來源盤點允許unresolved，requirement改作該段具體未確定之處；任一段unresolved即保留診斷、回既有insufficient／abstained，停止claims與audit，不假稱使用者漏填情境。irrelevant只能空requirement，required／unresolved須有文字；頁首仍只允許irrelevant。已確認情境在回答開始固定快照，盤點、生成、審核全部收到同一份；不能作為規則引文。

假設：明確的合法停止出口可以防止不確定被迫二分，固定情境傳遞可消除審核輸入缺漏；這是可測的執行契約，不預先宣稱會提升語意品質。完成條件：未確定只執行一次離線替身、無claims／citations、保留來源及理由；非法輸出仍拒絕；正常required／irrelevant與原保存輸出相容；審核保留一致的非空情境，caller後續修改不影響本題。沿用五種公開status，不增加新的對外狀態。

範圍為後端核心與相關測試，0新增模型、雲端、下載、部署；不修改公開生成／檢索或前端產品流程。最多兩輪修正／90分鐘。先保留基線與受控失敗，再聚焦及完整後端回歸、離線保存輸出重播。已停止的真實生成／完整模型E2E仍不重啟；新分支的替身API／瀏覽器證據必須與真實模型分開。

實作：後端 `src/local_grounded_answer.py` 的內部relevance新增unresolved，解析成inventory.unresolved；先驗完整註記，再在有未決來源時回既有insufficient／abstained與空claims／citations／sources，不進入claims或audit。inventory_unresolved保存來源ID及理由，missing_context維持空，避免把模型不確定說成使用者漏填資料。irrelevant的非空requirement拒絕，頁首仍只准irrelevant。盤點指令改為來源分類、不寫結論，清單完整性限定在本題需要時。回答開始時JSON複製確認情境，審核新增可選confirmed_context參數，三階段傳同一快照並明定情境不是規則證據。五種公開status及正常回答形狀保留。

基線受控測試4 failed／2 passed：unresolved被當非法、irrelevant的非空內容被吞掉、caller修改情境影響下一階段。baseline.xml保留。新增 `tests/rule_knowledge/test_inventory_resolution.py` 的8項案例，涵蓋未決停止、空理由／矛盾註記拒絕、空／非空情境及caller修改快照；既有測試只改一個枚舉契約預期，其他斷言逐byte核對保留。最終聚焦76項PASS，完整後端471項PASS／805項棄用警告（48.05秒）。來源、測試與diff在 `tmp/qa-inventory-resolution-20261119`。

`check:knowledge-replay` 對上一包真實JSONL執行PASS，0網路與模型派送；公開原文裝配維持，私人結果仍與保存核心物件完全相同，沒有把原本語意缺陷改成正確答案。報告replay.json綁定當前後端hash。

新增 `npm run verify:inventory`：3038／8038，真實Chromium、Next代理、FastAPI、私人preview_ask／local_preview_qa／answer_from_evidence及隔離SQLite；來源選擇與盤點回應受控，index／reranker不載入、文字transport派送上限0。桌面／手機2項PASS（15.4秒）：登入、人數2情境、提問後停止後兩階段，無claims／citations／追問缺漏，真實保存診斷、reload並從歷史開啟仍為來源不足。API保留inventory_unresolved，實際文字模型派送0；budget.generation_attempts=1是每題一次受控階段計數，不是模型呼叫。已檢視手機截圖，狀態與回應一致，沒有宣稱它是新生成品質驗收。

其他檢查：前端53檔／220項test PASS；lint 0錯誤／2警告；build含TypeScript PASS；原`verify:integration`真實session／權限／發布4項PASS（22.9秒），`verify`回放10項PASS（32.3秒）。共享啟動器變更另跑`verify:calibrate`，正常3項與兩個精準受控缺陷校驗PASS；按目前AGENTS要求執行`verify:integration:calibrate`，正常4項及匿名來源／假發布兩個精準故障校驗PASS。故障的預期紅燈不列為產品測試失敗。`check:knowledge-quality`仍人工0/80、保留20題，不能報品質通過。

證據：本包browser/保留受控E2E JSON／HTML、desktop/mobile-reloaded.png與版本；normal-integration/為未注入故障的真實服務回歸；calibration/及integration-calibration/保存兩組驗證器校驗。backend-version.json與兩份before／diff另存單元測試版本，受測核心及執行腳本hash與受控E2E相同；該E2E原始version.json不包含整個後端單元測試樹，沒有冒稱已由它涵蓋。新指令與受控邊界已記scripts/verification/README.md，執行規格與舊審核文件加上落地狀態。

判定：本包程式與受控流程驗收完成，尚未驗證真實模型會正確選用unresolved或遵守裁定範圍；先前語意FAIL與完整模型E2E未過維持，不自動重啟實驗。只一輪產品策略修改，模型／雲端／下載0、未部署，無新增常駐服務；精確工程時間及Codex用量未知。下一步可先處理生成對盤點的盲目涵蓋要求與清楚的因果範圍判準，再以明確範圍及累積預算決定真實比較，不以新出口或受控測試當模型能力已提升。

## QA-OFFLINE-AUDIT-20261119：階段契約對照與保存輸出重播（離線檢查完成）

使用者同意先離線核對詳細執行規格。範圍：讀取目前公開／私人prompt與schema，記錄矛盾；增加明確禁止網路的保存輸出重播入口，驗證公開最後的來源ID裝配及私人核心可重現性。0模型派送／下載／雲端／部署，不重啟已停止實驗，不改正式prompt、schema或後端程式。上限兩輪工具修正／90分鐘。

開工完成條件：指出實際契約差異與影響；用上一包真實JSONL重播而不重建答案；公開保留規則解釋並從固定ID附原文；私人輸出與保存核心結果逐物件相等；未知ID／翻譯-only／缺理由被拒絕；工具攔截網路，輸出來源及程式hash。重播成功不算新生成成功，語意品質仍維持未通過。沿用現有任務紀錄，不新增平行台帳。

完成：[契約對照](local-qa-contract-audit.md)列出盤點混入回答指令、不確定出口缺失、強制涵蓋錯誤盤點、清單範圍、公開欄位描述不完整、irrelevant內容未強制、audit缺確認情境、問題範圍與不可信指令的表述歧義。均區分靜態矛盾與尚未證實的模型失敗原因。後端正式程式／prompt／schema未修改。

新增 `npm run check:knowledge-replay -- --input <保存JSONL> --output <本專案tmp下的新檔>`，腳本為 scripts/knowledge-answer-replay.mjs／.py。使用後端既有Python、不載入正式env，模型呼叫替換成保存的原始JSON；Python socket.connect／bind被攔截，並核對各階段問題、確認情境、來源、模型及操作順序一致。這是明示離線替身，不是新模型、HTTP或瀏覽器驗收。

最終實跑PASS：公開保存輸出可由目前公開契約保留規則解釋、依ID附精確原文；私人三階段輸出與保存最終物件完全相等，仍保留語意未通過的partial，不改成正確答案。未知ID、翻譯-only、缺理由三個程式負例均拒絕。另以不同問題混入claims階段的受控JSONL執行CLI，exit1且不產生成功報告；再次使用既有輸出檔執行CLI，exit2且原檔hash不變。兩項控制結果的log及輸入另存，不覆寫真實原始輸出。

證據：`tmp/qa-offline-audit-20261119/final-replay.json`為最後工具版本結果，含輸入／後端／工具hash、0模型派送、0網路嘗試與語意NOT_RUN；先前replay.json保留。mixed-question-control.log與overwrite-control.log保留預期失敗。工具不允許多個成功呼叫混為同一階段，輸出僅可為tmp新檔。本次未改使用者介面，未重跑無關的網站build／瀏覽器E2E；驗證範圍是工具實際執行與受控負例。

交付判定：本包離線契約核對完成；模型新生成／真實端到端／語意品質仍未通過，未重新取得已停止實驗額度。下一步先設計盤點的不確定出口及各階段一致的情境傳遞，經相容性檢查後再改階段指令，不能將本文件全部塞進一次prompt。兩輪工具修正內完成，新增模型0、費用0、無新增服務或部署；工程時間與Codex精確用量未知。

## QA-EXECUTION-SPEC-20261119：能力有限模型的詳細執行要求

使用者要求盡可能詳細說明執行與要求。本包為文件規格：沿用現有三階段與結果狀態，明定程式預處理、必要證據盤點、結論生成、逐項支持核對、輸入／輸出與停止條件；附分階段提示及獨立保留的人工正反例。完成條件為分工清楚、相容性／尚未實作處明示、範例答案鍵不混入生成、連結有效；不改正式prompt或消費模型，新增推論與費用0，不重置前包額度。

交付 [local-qa-execution-spec.md](local-qa-execution-spec.md)，由 knowledge-delivery-workflows.md 接入。這次只完成執行規格，程式及內容品質未作新驗證；不把詳細提示視為小模型能力已提升，不重跑無關的產品E2E。前包語意FAIL及最後候選新生成NOT_RUN狀態維持。

文件檢查PASS：新規格本機連結與工作流入口有效、相關文件無行尾空白；以AST只讀核對後端既有五種STATUSES一致，未import或執行模型程式。沒有新增服務、模型派送或部署。

## QA-ANSWER-CONTRACT-20261119：回答理由與裁定範圍修正（保留未通過候選，停止推論）

前包 QA-REAL-E2E 已完成一次未修改引擎的實測，4次派送，結果未過。本包是有程式變更的不同假設：公開以必要的來源解釋欄位取代可只有結論的契約；私人在盤點／生成／審核共同明定因果範圍，避免解除單一限制被擴成整個結果保證。與額外堆疊評審或改模型相比，這不增加每題推論階段；也不重新執行舊WP-02。前包4次保留，本包最多新增4次（累計最多8），兩輪策略／90分鐘，無雲端、下載或部署。來源、問題與模型固定，固定開發案例不作保留品質驗收；不得因候選不過自動再生成。

完成條件：公開回答有直接結論及非空原文規則解釋，缺解釋的非法輸出拒絕；私人不把解除一項限制泛化為保證生產。逐項人工自查並保留實際回應；跑受影響後端回歸與真實模型瀏覽器E2E，完成原頁核對、保存、reload。若任一語意仍不合格，保留FAIL，不用字串測試代替原文裁定。新契約與既有API消費相容，舊cache不跨契約回用。上次截圖／fixture回放不代替本包真實生成證據。

### 實作與實測結果

後端 `src/editorial_answer_contract.py` 提供必要的直接回答、rule_explanation及scope_limit結構；非拒答缺規則解釋會拒絕，不自動補造理由。`editorial_api.py` 以新契約組合回應再檢查來源，cache鍵改editorial-qa-v5，外部API仍保留answer／citations等欄位。私人 `local_grounded_answer.py` 在盤點／生成／audit明定解除單一限制不能推為保證整個行動或階段發生。沒有改模型、檢索器或增加每題推論階段。

首次候選聚焦78項PASS。真實模型E2E仍為2 failed／1 passed／1 skipped（3.2分鐘）：公開桌面502，實際函式未交付模型結果、帳本保留35秒與9792 Token上界，不能當成實際Token消耗或斷言確切根因；完整pytest與模型E2E並行造成負載是待查假設。私人真實三階段及即時手牌澄清結構通過，但內容仍partial，結論變成「會棄掉罷工標記，並不會跳過生產」，仍未清楚限定因該標記受阻，不評完整正確。公開手機額外派送一次後，模型已給正確範圍的中文理由，卻回傳evidence=[]，程式按來源檢查拒答；這項失敗不是引用支持已通過。

預算偏差：原訂新增最多4次，實際5次（前包4次＋本包5次＝累計9次）。原因是桌面公開失敗後手機案例繼續執行，未取到cache而重新生成；不是retries設定造成。已向使用者明示，停止所有新增文字推論，不以改工作包重置額度。派送失敗計入成本。失敗首筆9792為帳本保守保留量，實際Token未知；其餘4筆已知Token為1547、2105、2352、596，共6600。未新增雲端、付費或模型下載。

第二輪只作零推論修正：公開schema不再要求模型抄寫引文，模型選合法citation ID，由程式從固定selected原文附精確quote；缺原文不得用內容／翻譯代替，未知ID拒絕。此項使用來源ID附原文的機制已在私人核心存在，沒有放寬語意驗收或手改實際模型答案；最終公開版本尚未重新生成，因此不得宣稱修好真實問答。新增原文附加、未知來源、翻譯-only及缺理由測試。公開本機回應的舊mock只補必要新欄位，其餘原測試保留；差異可核對。

驗證器同時修正預算守門：單輪LOCAL_QA_DAY_CALLS及public每日上限由6改4；啟動時初始化本輪desktop-public-outcome，桌面非200／kind非ai則手機skip，不補發生成。afterAll核對帳本≤4。`npm run verify:qa-model -- --project=mobile` 實測2 skipped，唯讀SQLite確認0派送；這只是守門驗證，不是手機問答成功。正常完整模型E2E尚未在最終守門／來源ID版本重跑。

### 最終驗證與交付界線

最終聚焦17項PASS；完整後端463項PASS，805項棄用警告，49.37秒。先前完整套件曾在與模型併行時出現1 failed／460 passed：3秒真實子程序截止測試找不到calls欄位；原失敗full.xml保留。停止模型後以同一斷言單獨跑完整套件通過，未放寬截止、加sleep或刪除案例；未將負載假設寫成已證實根因。

真實前後端瀏覽器整合4項PASS（23.4秒）：因原3027 HTTP仍200，拒絕重用／終止未知服務；將同一runner/config/test複製到 `tmp/qa-answer-contract-20261119/isolated-integration`，只調埠3037／8037、絕對根路徑及獨立輸出，斷言未改。第一次副本缺目前runner的integration-faults.mjs依賴而未啟動，補齊後執行成功，fault=none。命令為 `npm run verify:integration -- --config tmp/qa-answer-contract-20261119/isolated-integration/integration.config.ts`，新模型未啟動。這是合成規則的真實登入／權限／發布整合，不補足生成後原頁／保存／reload的缺口。`npm run verify:calibrate` 正常3例PASS，兩個受控故障在預定斷言失敗，總校驗PASS。

證據位於 `tmp/qa-answer-contract-20261119`：model-run為第一次候選真實失敗版；budget-guard-run為最後守門零推論版；real-calls.jsonl、dispatches.json與desktop/mobile-real-public-response.json保存原始回應；fixed-evidence-comparison.json證實兩輪公開rules與私人inventory的rules逐物件相同；before檔／diff／final-backend-hashes.json與final-full.xml綁定最終程式。real-integration與隔離適配清單另外保存。最終hash檢查通過；沒有拿前版模型結果代替最後程式的生成驗證。

完成判定：程式結構及來源ID裝配回歸通過，真實生成內容FAIL，最終候選新生成NOT_RUN；原頁→保存→reload仍未完成本包真實生成驗收。不能宣布任務整體完成，不發布。兩輪策略修改已用完且發生本輪派送超額，停止該候選的新增推論；下一步先界定可重播的公開生成失敗診斷與更可靠的因果範圍檢查，再在新的明確授權預算下決定是否重測，不以模型自評、平均分或再加提示取得綠燈。工程時間與Codex精確用量未知；未修改／停止其他服務。

## QA-REAL-E2E-20261119：真實生成與瀏覽器端到端（已執行，整體未通過）

使用者要求完整且真實驗證並有端到端測試。範圍為隔離環境中的公開問答與私人匯入問答：真實 Chromium → 未替換的 Next 代理 → FastAPI → 隔離 SQLite → 已安裝 qwen3:8b；核對實際輸出及原文、來源頁、重新載入與失敗分支。正式資料、部署、付費平台及下載模型不在範圍。公開 /ask 使用 editorial 核心；私人啟用 LOCAL_M3_QA_ENABLED 才走上一輪修復的 local_preview_qa，兩者分別記錄，不混稱同一引擎。

基線為上一輪 456 項後端回歸通過、0 新推論；保存舊工作包與停止策略。可否證假設：現行真實路徑能就已確認的 Hegemony 罷工案例產出有原文支持的答案，情境不足／超出證據時不作確定裁定；私人路徑交付的每個引句可逐字回到固定來源。這是開發端到端驗收，少量題通過不等於產品 24／60 題品質達標。

預算：最多兩輪策略、90 分鐘主動工程；本包最多 6 次文字模型派送（失敗計入）、最多 15 分鐘批次，單次沿用核心 timeout；隔離資料庫以 LOCAL_QA_DAY_CALLS=6 硬限制，不重設資料庫重置額度。真實案例失敗保存輸出，不自動重問或改模型；測試 retries=0。先檢查 loopback 模型清單與來源 hash，再啟動；使用離線 embedding/reranker，禁止下載與雲端回退。瀏覽器總截止及啟動器退出清理自有程序；未完成／失敗照實記錄，不以替身結果代替。

完成條件：可重跑的 opt-in 模型 E2E 入口、逐題原始回應與來源版本、實際原文支持核對、桌面及手機可操作證據、相關既有瀏覽器回歸與驗證器校驗；若任一核心僅拒答或技術失敗，明示未通過該項。來源限定為使用者確認的開發案例；保留題不輸入生成，不因本包新增評分改舊門檻。

### 實際執行與判定

新增 `npm run verify:qa-model`、model.config.ts、model-server.mjs、model_backend.py、model.e2e.ts，使用同一 integration-server.mjs 的顯式模型模式分支；預設 integration 仍嚴格檢查模型禁用。普通 verify 排除模型案例。沒有變更產品生成提示、模型、答案或後端程式；既有後端456項證據仍限上一輪受測版本。

第一輪在發布驗證遇422：隔離語料缺術語／涵蓋、HTTP來源不符HTTPS政策。原始啟動失敗保存在 `tmp/qa-real-e2e-20261119/initial-startup-failure.json`；0文字模型派送。補齊測試文件、保留發布規則後執行第二輪；沒有修改產品驗證器或放寬內容斷言。

| 真實案例 | 結果與限制 |
|---|---|
| 公開桌面 | 真實模型1次，kind=ai、引用R1正確，但答案只有「不會跳過生產。」；未說明移除標記與裁定範圍，內容檢查 FAIL |
| 公開手機 | 真實後端讀取同一答案快取，kind=cache，0新增模型；同一內容檢查 FAIL，不算第二份獨立模型樣本 |
| 私人桌面 | 真實登入、Next代理、FastAPI、離線原頁檢索、inventory／claims／audit三次文字推論，精確引句及即時手牌0推論澄清檢查 PASS；引擎標partial，不能當完整正確答案 |
| 私人手機 | SKIP，預先限制只生成一次；尚未驗收私人手機真實生成流程 |

整個模型E2E命令 exit1：2 failed、1 passed、1 skipped，2.6分鐘。公開在內容檢查即停止，原頁開啟／本機保存／reload沒有執行；不可用其他回放測試補寫為這條真實生成流程通過。私人試問涵蓋上一輪修改所在核心，但實際檢索未產生多層context鏈，因此那個特定邊界的證據仍是受控回歸，不是新的真實多層來源案例。

工程原文核對（自查，非獨立審查）：私人保留結論正確描述第3級工資時棄掉罷工標記，引用 NATIVE-P001-R005 為原PDF第16頁完整段落，逐字可回到節錄快照；同段還寫明其餘第1／2級工資且仍有標記的營運公司跳過生產。答案尾句「並不會跳過生產階段」沒有清楚限定為「不因該標記而跳過該公司生產」，且泛稱階段；不評為完整精確。audit刪掉另一項漏例外結論有實際紀錄，但模型自評仍不作獨立品質證據。自足性、裁定範圍與不必要結論仍須修正。題目含範圍提醒，這只是已公開開發案例，不是未提示的一般提問或保留題驗收。

派送帳本共4次：editorial-qa 525 Token／12.328秒；qa-source-inventory 1498／5.031；qa-claims 2037／4.921；qa-support-audit 2341／8.984。合計6401 Token／31.264秒文字推論時間（不含冷啟動、embedding／reranker與瀏覽器時間）；未用滿6次，不為綠燈重送。雲端／付費／模型下載0。模型 digest `500a1f067a9f782620b40bee6f7b0c89e17ae61f686b92c24933e4ca4b2b8b41`；原書hash沿用已確認 `0a7bb709a5d2bf8774e5a48446b8f79211e08bb98fa0a0ffd75ef870b895d8b9`。私人節錄頁1=原PDF頁16，不隱瞞重編頁次。

持久證據：`tmp/qa-real-e2e-20261119/model-run/` 的版本、完整JSON／HTML及trace；同目錄外的 `real-calls.jsonl` 是實際模型payload／回應、檢索與核心返回，`dispatches.json` 是唯讀帳本，desktop/mobile-real-public-response.json、desktop-real-private-response.json、desktop-real-clarification.json 與 desktop-private-answer.png 可直接核對。已實際查看私人瀏覽器截圖，與API partial及引用頁次一致。沒有將上述畫面當作語意通過。

其他驗證：前端50檔／210項test PASS；lint 0錯誤／2既有警告；build含TypeScript PASS；`verify:integration` 4項桌面／手機真實session、來源權限、保存發布及新讀者重載PASS（合成規則，0模型）；`test:knowledge-integration` 真實HTTP smoke PASS（0模型）；`check:knowledge-quality` 指令成功但人工仍0/80、保留20題；`verify:calibrate` 正常對照3項通過、時間條件及錯頁兩項受控故障均在預期斷言被抓到，校驗PASS。以上均不能覆蓋模型內容FAIL。

最終補充：`npm run verify` 的桌面／手機F01/F04/F06共10項PASS（33.7秒），F06仍為fixture回放，不是新生成。最終核對模型測試入口、測試檔與package.json的SHA-256均與該次受測version.json相同。已核對3013／8013／3026／3027／8027／3028／8028均無監聽；未停止原有Ollama服務。

決策：驗證入口與真實執行證據已交付，整體內容與公開完整E2E尚未通過，不切換網站候選或部署。下一步應針對公開回答缺少支持解釋／範圍，以及私人保留結論的語意精度提出有限修正；不能以現有模型自評或新增詞彙斷言宣稱品質達標。工程時間、Codex用量精確差值未知，沒有新增常駐工作。

## QA-CONTEXT-20261119：引用上下文依賴完整性（契約修復完成）

範圍：後端 ID 引用裝配的多層 context_ids 邊界。已讀後端 README；根目錄、src、tests、tests/rule_knowledge 均未找到 AGENTS.md，沿用前端已採用的品質控制。現有 inventory_first 已實作來源 ID 附原文，不能重複宣稱修復 WP-02 抄寫失敗。新假設是單層上下文展開會漏掉依賴段落自己的依賴；先以受控資料重現，不將其說成真實生成失敗。

開工完成條件：引用保留完整可達依賴與精確原文；缺失、錯來源／錯頁的深層依賴拒絕；循環依賴有界終止且引用去重；既有單層／無依賴契約不退步。只修裝配，保留模型、提示、檢索及品質門檻；不切網站候選、不啟動推論、不重跑 WP-02。兩輪策略／90 分鐘上限，新增本機或雲端模型呼叫 0；無法重現就不修改產品。保留首個失敗、受測原檔與當前 hash；後端工作樹既有變更不覆寫。驗證先新增聚焦負面／循環案例，再跑相關及完整 tests/rule_knowledge；前端程式不變，不以該結果代填瀏覽器或新生成品質。

實際結果：受控替身生成資料中，來源 C 依賴 H、H 依賴 S；原裝配只交付 C/H。S 缺失、錯來源或錯頁時也未拒絕；循環案例仍漏 S。五項首次測試全失敗（0.42 秒）。這是新發現的裝配契約邊界，不宣稱來源檢索目前實際產出過此鏈或真實模型曾因此錯答。

修正 `D:/BoardGameRules/src/local_grounded_answer.py`，只將依賴遍歷對象由原始 identifiers 改成去重且持續擴展的 expanded。每次新增 ID 都檢查原有同來源／同頁政策；循環不重複加入，遍歷最多 selected 的 ID 數，不做遞迴或增加推論。新增 `tests/rule_knowledge/test_claim_context_dependencies.py`，原 `test_local_grounded_answer.py` 與基線逐 byte 相同。

驗證指令（後端目錄）：`.venv-cloud/Scripts/python.exe -m pytest tests/rule_knowledge/test_claim_context_dependencies.py tests/rule_knowledge/test_local_grounded_answer.py -q --tb=short` → 68 passed；README 宣告的 `.venv-cloud/Scripts/python.exe -m pytest tests/rule_knowledge -q --tb=short` → 456 passed，805 項套件／datetime 棄用警告，47.05 秒。兩次均另以 `--junitxml` 保存當前結果。沒有改測試預期來放寬引用政策；新增案例是本次開發回歸，未作獨立保留集。

證據：`D:/Boardgame/tmp/qa-context-20261119/` 的原檔副本、first-failure.txt（首輪失敗摘要）、source.diff、after-version.json、focused.xml、full.xml。修正前有原檔相等防護；測後核對受測檔案 SHA-256 未變，並確認原有判定測試未修改。

交付判定：操作／契約驗收通過；恢復驗收不適用；真實生成、人工內容品質及瀏覽器 F06 均 NOT_RUN。此程式修復不能證明引句支持中文結論；也沒有改變既有同頁依賴政策來支援跨頁來源。未變更前端或 HTTP 契約，因此未重跑前端 test/lint/build 或跨服務整合。成本一輪策略、0 模型呼叫、0 付費、無部署或常駐工作；工程時間與 Codex 用量精確差值未知。下一個工作包應從已保存輸出定位逐結論語意支持／不必要推測，先區分目前流程與舊 WP-02 的差異，固定新的可否證假設及預算，不能將此次回歸當成 24／60 題品質資格。

## QA-SKILLS-20261119：問答開發 skills 安裝與接入

本包只完成技能安裝與開發流程接入，不修改生成引擎、API 或網站。開工前完成條件：外部兩個 skill 安裝成功；專用 skill 涵蓋問題澄清、原文支持、例外、拒答／部分回答與驗證界線；專案指引可找到入口；格式有效且安裝副本與維護來源一致。上限兩輪策略、90 分鐘主動工程、新模型呼叫 0、新付費與部署 0；安裝失敗保留原因，不以更名重新派送。基線 HEAD `1a7bdf7816b8d1f79eb2c9ea671d8ce5d51fc050`，既有工作樹有大量未提交變更，保持原內容。

實際成果：官方 skill-installer 分別安裝 SkillMedev/skills 的 `skills/llm-evaluation` 與 wshobson/agents 的 `plugins/llm-application-dev/skills/rag-implementation`（main，2026-11-19 取得，未將 main 宣稱為固定 commit）。建立 [boardgame-rule-grounding/SKILL.md](boardgame-rule-grounding/SKILL.md) 並安裝至 `C:/Users/User/.codex/skills/boardgame-rule-grounding`，以 AGENTS.md 及 knowledge-delivery-workflows.md 接入。未導入 Opik；外部 skill 的預設框架、樣本量及評審呼叫不取代原品質與預算規範。

驗證：三個 skill 的 `quick_validate.py` 皆通過；專用 skill 的專案／安裝副本 SHA-256 一致。首次驗證因 Windows cp950 讀取 UTF-8 失敗，保留此失敗；改用 `python -X utf8 C:/Users/User/.codex/skills/.system/skill-creator/scripts/quick_validate.py <skill-folder>` 後通過，未修改驗證器。人工自查確認 Hegemony 的「移除罷工標記不等於一定生產」邊界、既有停止條件、保留題隔離及程式／語意驗證分離均有規範；此為文件自查，未作獨立行為評測。

取得的檔案 SHA-256（外部技能原檔保留）：

| 檔案 | SHA-256 |
|---|---|
| llm-evaluation/SKILL.md | `7cd929a6645e2fec07a62047887e638cfec2be3abc8b4874988d64573a13949c` |
| rag-implementation/SKILL.md | `d10cae11471ad26fcfa830ff25a345cda2fa99fd6c4fc56b5a64445c954c7045` |
| rag-implementation/references/details.md | `be21c38da342969f70d788bf55d027bae57f757f26dc0e434afc7e1f5515534d` |
| boardgame-rule-grounding/SKILL.md（兩份一致） | `eec037dbc3e044a8fdc48aacad18c9db81087a9f9be21e85560833141a399837` |

操作驗收：安裝／文件接入通過；引擎與使用者流程未變，瀏覽器、網站 test/lint/build、真實整合均不適用本包，未重跑。恢復驗收：不適用。內容品質：新生成 NOT_RUN，人工題庫仍為 0/80，不能宣稱 skills 已提升答案品質。成本：一輪技能整合，0 模型派送、0 新付費；工程時間與 Codex 用量精確差值未知。無新增服務或執行中工作。下一步為讀取後端指引及保存輸出，提出新的有證據假設與工作包，再將上述約束落實成引擎行為；不可直接重跑已停止策略。

## 服務恢復結果（2026-10-18，優先於下方歷史狀態）

使用者授權先恢復後通知。沿用原程式／原管理密碼／原服務key，啟動loopback8015 bridge與臨時通道；沒有啟動模型或問答消費者。沙箱啟動未持續，經核准沙箱外啟動成功。bridge launcher PID34504、server PID31696；cloudflared PID4580。停止時仍須重新核對所有權。

新通道 https://inflation-blair-manchester-sydney.trycloudflare.com ，log後端tmp/preview-tunnel-2026-10-18.log。只更新Vercel Preview的KNOWLEDGE_PRIVATE_API_URL，重新部署既有版本；production未改。新預覽 https://boardgame-2u5y3romt-u06qup6-9117s-projects.vercel.app ，deployment dpl_CkMkyLh77RvgqDSUN5ryWVkitih3，18:21建立（Asia/Taipei），Ready。舊deployment網址不因此修復，應使用新網址。

驗證：新通道未帶key／僅帶服務key均401，原管理密碼登入成功、session撤銷成功（tmp/preview-bridge-tunnel-check-2026-10-18.json）。初次網站檢查發生於建置未完成，非JSON回應使檢查停止；Ready後重跑成功：原密碼登入、3筆保存答案、1526來源區塊、原來源版本、登出撤銷皆通過；模型狀態unavailable、新模型呼叫0。證據 D:/BoardGameRules/tmp/vercel-preview-http-check-2026-10-18.json；重播程式tmp/check_vercel_preview_20261018.py（憑證只在記憶體與stdin，不輸出）。無產品程式修改，不重跑無關完整套件。

內建瀏覽器tab1已切換新預覽並確認管理登入畫面。服務連線恢復已驗證；登入後實際展開引用／重整閱讀仍待瀏覽器驗收，不以HTTP檢查代填。仍為臨時通道，依賴本機持續運行。執行中的bridge／通道刻意保留供使用者登入；沒有其他新增背景工作。成本：一輪環境恢復、推論0；精確工程時間與Codex用量未知。

## 目前狀態與下一步（2026-10-17）

本節為最新交接；以下各日期段落保留歷史證據，不代表服務目前仍運行。依 personal-dev-verification 與既有工作包控制執行，不另建台帳。

工作包 READ-01：既有歷史答案 → 引用原文 → 重整後仍可讀。唯一目的為補足預覽版閱讀驗收，不生成答案、不上傳、不部署、不啟動模型或服務，不改驗證邊界。最多兩輪策略／90分鐘主動工程，新增模型呼叫0；等待登入另記。假設：既有保存答案可經預覽頁讀取並保留原版本引用，須以實際操作驗證。

| 驗收條件 | 目前狀態與證據 | 下一步 |
|---|---|---|
| 預覽閱讀頁可到達 | 2026-10-17代理實際讀取 Codex 內建瀏覽器 tab 1；指定匯入閱讀 URL 顯示「匯入稿閱讀與試問」「管理登入密碼」及停用的登入按鈕 | 已確認前端頁面可見；不據此推斷後端／通道可用 |
| 歷史答案可開啟 | 未執行：目前可操作瀏覽器沒有管理登入狀態 | 使用者在此瀏覽器登入後開啟一筆保存答案 |
| 引用原文、版本與頁碼正確 | 未執行，與上述登入缺口相依 | 展開引用並對照來源；只驗對應關係，不代替整體答案品質評分 |
| 重整後仍可讀 | 未執行 | 保存答案識別與來源版本，重整後再次開啟比對 |
| 未登入不能取得私人內容 | 既有2026-10-14 HTTP拒絕／登出撤銷證據；本日僅觀察登入畫面，未重驗API存取邊界 | 必要驗收時補做受控未登入檢查，不將畫面遮蔽當成API授權證據 |

既有證據：2026-10-14的 `D:/BoardGameRules/tmp/vercel-preview-http-check.json` 等結果見下方「臨時通道預覽驗收」，當時3筆答案／1526來源區塊及session驗證成功；本輪未重跑，不能稱為當日通過。使用者先前回報在手機／另一瀏覽器登入，屬使用者回報，不等同本代理已操作引用。

當前依賴（2026-10-17更新）：使用者以既有密碼登入後回報「管理服務暫時無法使用」，因此先處理環境連線，暫不要求再次登入。唯讀檢查：`Get-NetTCPConnection -LocalPort 8015 -State Listen` 未返回監聽；`curl.exe --max-time 12 http://127.0.0.1:8015/api/local/readiness` 連線失敗（curl 7）。舊通道日誌 `D:/BoardGameRules/tmp/preview-tunnel.log` 最後記錄2026-10-15T17:11:04Z `Unauthorized: Tunnel not found`。本輪舊通道URL的curl回DNS解析失敗（curl 6）；執行環境網路受限，不能單憑此判定全球DNS狀態。已有通道失效歷史與當前本機連線不可達證據，不能判為密碼錯誤。閱讀切片標環境受阻；下一步恢復受控bridge／通道並驗證預覽連線，若臨時網址改變須同步Preview設定與部署，不能只要求使用者重試密碼。本輪未啟動服務或重新部署。

本包尚未完成。產品程式未改、未跑測試、未啟動服務／模型；文件與當前UI觀察已補齊。生成品質、長期穩定入口、大型PDF雲端上傳等缺口維持既有狀態。本輪無新增背景工作；歷史程序PID是否仍有效未查，不以舊PID推斷。Codex用量與精確工程秒數未知。

---

2026-10-11，使用者授權先完成可用試用版，再收集逐遊戲案例。正式M3／M5品質門檻不變，不能將試用標成已驗收。

本輪工作包：先關閉回饋收集缺口。沿用答案／快照／回饋資料表，送出回饋只保存、不自動排模型修復；提供私人文件下的歷史列表，保留原問題、答案、引用、來源版本及模型資訊。既有歷史修復工作不刪除。完成条件：回饋重送不重複、跨遊戲／文件隔離、重開可讀、無模型派送，前後端測試通過。

限制：最多2輪、90分鐘主動工程，新增模型呼叫0、雲端0、下載0。完成本包再驗證實際匯入、背景工作離頁查看及備份還原。登入缺口不改寫驗證繞過。試用版整體尚未交付。

交付範圍：私人登入、文字PDF匯入／閱讀、引用問答與確認情境、持久工作狀態、回饋歷史、最小備份還原。掃描圖片、公開發布、自動修復、教學導讀與運維排程留待後續。

## 第一包結果：回饋收集閉環

- 後端沿用import_quality的既有表與路由，新增私人GET回饋歷史（每頁20筆）；POST只保存，不再建立修復工作。既有歷史修復不刪除，明確repair操作另保留。相同回饋在達50筆每日上限後仍可安全重送。
- 前端沿用ImportQuality，新增答錯／看不懂分類與ImportFeedbackHistory，可讀原問題、答案、引用原文、版本及已記錄模型資訊。切换答案重新掛載回饋元件，避免舊請求的成功提示出現在新答案下。
- 後端完整441 passed；前端完整134 passed；lint 0 errors、2項既有warning（本輪新增warning已修除）。production build第一次通過，最後兩項介面補強後另跑build，結果待記錄。
- Next→FastAPI→隔離SQLite整合成功：未登入401、保存與重送ID一致、讀回問題及模型資訊、沒有修復候選。新增fixture歷史答案僅為UI測試資料，不冒稱模型結果。
- 真實Chrome操作（隔離3013／8013環境）：登入→管理頁讀取任務→開啟原文與歷史答案→保存人數2→送出「看不懂」回饋→重新載入→讀回回饋及原答案，人數2仍保留。截圖：[重開後回饋](trial-feedback-browser-2026-10-11.png)。隔離服務在驗收後停止，資料保留；不是日常資料實機驗收。
- 備份測試新增回饋與原答案關聯還原斷言，backup套件9 passed；完整441後只增加此測試，不冒稱完整442已跑。
- 成本：新增模型0、雲端0、下載0，兩輪內完成；未量測精確Codex增量及工程秒數。

本包工程與隔離操作驗收通過。整版仍未交付：日常登入環境新PDF匯入、可用問答路徑、真實離頁執行與失敗恢復、日常備份還原仍待驗證；先前WP-02品質不合格也沒有因回饋功能通過而消失。下一步先關閉試用問答路徑及啟停操作缺口，不啟動全量模型實驗。

最終補強後production build亦成功，TypeScript／頁面產出通過。local_services確認api/importer/questions/repair/worker均stopped；本輪未啟用任何日常模型服務。隔離3013／8013服務已退出，沒有在途模型工作。

## 第二包：一般試問離頁後可重新查看

2026-10-11發現一般試問已由save_answer保存，但UI只讀背景工作，導致一般答案無法從頁面重開。沿用import_answer_records新增私人answers分頁路由，重用歷史元件，保留答案原來源／設定版本及feedback所需answer_id。範圍不含切換未驗收模型策略。完成条件：一般答案重開仍使用舊快照、可送回饋，跨遊戲／文件隔離、未登入拒絕，代理整合及相關測試通過。上限兩輪、90分鐘，模型／雲端／下載均0。

實作：GET `/imports/{job_id}/answers?offset=0`每頁50筆，沿用私人授權及文件隔離；前端「已保存答案」重用原快照開啟與回饋流程，一般試問完成即刷新清單。completed只表示紀錄存在，原回答status/kind不變。既有背景狀態與取消功能保留。

驗證：聚焦前端7項、後端2項通過；完整前端135項、後端443項通過；lint零錯誤、2既有警告；production build成功。Next→FastAPI→隔離SQLite整合新增未登入401、原answer_id與snapshot版本讀回，全部通過。日常瀏覽器仍待登入，未宣稱新功能真實操作已驗收。

同輪日常資料保全：使用既有local_backup命令建立 `D:/BoardGameRules/data/local-backups/trial-2026-10-11`，隔離還原到 `D:/BoardGameRules/tmp/trial-restored-2026-10-11`。manifest與還原校驗通過（6個檔案、無秘密）；逐列比對3筆答案、1筆回饋、95筆快照完全一致。現有日常庫尚無確認情境／背景工作表，不能宣稱此次驗證了其真實資料；這些仍由先前受控測試覆蓋。核對報告 `tmp/trial-restore-record-check-2026-10-11.json`。未替換現行庫或啟動還原服務。

交接：API PID29008、前端session76845（3014→8014）運行中；沒有模型worker或在途推論。Chrome tab1928759433停在日常管理登入頁並保留，已請使用者在頁面登入；不需在聊天傳密碼。下一步以日常登入測試現有3筆答案重開／引用／回饋，再驗證新文字PDF與問答執行。核心候選品質及背景服務選擇仍未收斂，不標整版交付。新增模型／雲端／下載0。

## 第三包結果：日常操作與還原副本啟動

2026-10-12，使用者完成登入後，日常 Chrome 已驗證 Hegemony 文件 `e2507eae49f647fdb21dcf449d1754b6` 的一般答案重開、引用展開、錯誤回饋送出及重新整理後讀回。舊答案漏列 Preparation／Elections、誤列 Taxation Phase，且漏掉首輪跳過 Preparation 的例外；PDF 第11頁可直接核對。已保存為 wrong_answer，保留原答案與引用，不自動修復。這是確認的品質失敗，不是通過案例。

另透過 UI 執行不耗模型的「最終計分的來源座標表格有哪些？」查詢，保存答案 `d97e9b0f359549d292f8504edb7f0ea3`，重新整理並重開後仍綁定原版本 `3ef728a65a580cbda7ebfa26f8aece27ccb9b5c596ee20cd739c0af1e28b181f`，p17／21／25 表格引用可讀。此結果只驗證來源表格查詢，不代表完整計分規則或生成式問答品質。證據：後端 `tmp/trial-daily-browser-2026-10-12.json`；[日常答案與引用截圖](trial-daily-answer-2026-10-12.png)、[回饋截圖](trial-daily-feedback-2026-10-12.png)。

接續使用既有 2026-10-11 備份的隔離還原目錄啟動真實 uvicorn API，設定獨立根目錄、禁止載入日常 .env、使用僅存在程序記憶體的臨時管理金鑰。HTTP 驗收通過：3筆原答案內容及來源版本逐筆相符、1筆回饋可讀、兩份原 PDF 可下載，未登入讀取答案回傳401。驗收後隔離程序已停止；沒有啟動模型 worker，也未替換日常資料。這份備份早於上述新增回饋及表格答案，因此不宣稱包含最新兩項紀錄。

還原運作證據：後端 `tmp/trial-restored-runtime-2026-10-12.json` 與同名 `.log`，可重做的本輪驗收程式 `tmp/verify_trial_restored_runtime.py`。本輪無產品程式碼修改，沿用上一包完整測試結果，不重跑無關套件。模型／雲端／下載均0。

工作包交接：日常3014／8014仍運作，本次檢查 listener PID 分別16796／7172（先前PID紀錄已過期）；隔離還原服務已關閉。本版尚未交付。下一包聚焦新文字PDF完整匯入與生成式問答的單一可用路徑，再驗證真實離頁執行及失敗恢復。不得直接開啟未通過的M3候選旗標、重啟已耗盡的WP02實驗，或將歷史答案／表格查詢當成新生成答案驗收。

## 第四包：背景執行與回答引擎解耦

2026-10-12，確認背景消費者本來就呼叫同一個 preview_ask，但 run_once 與 local_services 的啟動檢查額外強制要求 M3=true，使私人試用必須開啟尚未驗收的候選。移除此耦合，仍須管理金鑰、明確啟動 questions；不加入預設服務、不自動啟動日常消費者。M3=false 沿用既有本機私人問答，M3=true 才選候選。期限、取消、來源版本固定、保存及用量限制均沿用。回答品質未因這項工程修正而通過。

變更均在後端：src/local_question_worker.py、src/local_services.py、對應 worker／services／import_question_jobs 測試及 README。聚焦27項通過；第一輪完整回歸444通過、1項仍斷言舊M3限制而失敗，已更新為缺少管理金鑰時不得領取且工作仍queued；第二輪完整445 passed、790項既有棄用警告，49.69秒。相關後端檔案diff空白檢查通過。未修改前端，未重跑無關前端套件。

實機隔離驗收：沿用還原副本與真實 uvicorn API，設定 M3=false、LOCAL_QA_DAILY_LIMIT=0，HTTP 提交一題計分來源表格問題，啟動一次真正的 local_question_worker（含 spawn 子程序），工作8c32896b9e6057d3298badef8006706c01681b5ce82b744b3cce87890732ca3f由queued到completed，provider=deterministic，保存answer_id及原來源版本，再讀回完全一致。模型呼叫0。隔離服務隨後關閉；這是背景執行整合證據，不是新生成答案或瀏覽器離頁驗收。證據追加在後端 tmp/trial-restored-runtime-2026-10-12.json 的background_job欄位。

下一步仍需驗證新文字PDF匯入與有限預算的生成式問答，再完成日常瀏覽器離頁與失敗恢复。日常背景服務仍未啟動、M3未開啟，不消費未知歷史佇列。上限仍為每包2輪／90分鐘；本包兩輪內修正測試契約，無雲端／模型下載。

## 第五包計畫：空白資料庫的真實文字 PDF 匯入及重啟

唯一待解問題：既有答案／還原副本不能證明新上傳能從零產生可讀來源。以既有 Hegemony 原始 PDF（sha256 0a7bb709a5d2bf8774e5a48446b8f79211e08bb98fa0a0ffd75ef870b895d8b9）上傳至新的隔離根目錄，不複製日常資料庫。假設：CPU來源擷取可獨立於模型完成，API重啟後仍可讀原快照及原件。

完成條件：真實HTTP建立遊戲、上傳、來源雜湊相符、40頁可讀、重啟後同版讀回、重送不新增文件、已排隊問題可取消且重啟後保持取消。此包不驗收模型翻譯、分類或答案語意，也不冒稱瀏覽器上傳。

上限：兩輪策略／90分鐘主動工程，HTTP操作每次60秒、單次API啟動30秒；模型配額0、M3=false、無模型worker、雲端0、下載0。異常立即保存報告並停止；不自動重送上傳或改名重跑。證據寫入後端tmp/trial-fresh-import-2026-10-12.json，隔離資料保留供後續問答驗收。完成後另固定生成式問答的獨立有限預算，未固定前不派送。

第五包結果：首次驗收因39而非40頁可讀停止，保留原失敗報告。直接檢查PDF第40頁並渲染確認為出版社封底、無遊戲規則，文字為向量外框，無可擷取文字；依來源事實修正為第1～39頁全部可讀，沒有放寬規則頁要求。第二輪從同一已上傳job續驗，不重新建立資料庫或上傳工作。39頁／1146區塊、原件hash、API重啟同版本與同內容、去重、取消狀態持久化均通過。證據：tmp/trial-fresh-import-resumed-2026-10-12.json；原失敗報告保留。兩輪、模型0；無產品程式變更。

## 第六包計畫：既有引擎單題生成式試用驗收

目的僅為驗證新匯入來源能否經既有私人本機問答生成並持久化，不延續／重啟WP02候選策略。固定第五包來源快照7e06ea8b43d8e90ee4f8db5cb43efc7b021e1b753587ced942e9684e02c55ad8，題目「遊戲進行幾個回合？每個回合依序有哪些階段？請附上來源頁碼。」；以PDF第11頁獨立核對，不提供預期答案給模型。M3=false、qwen3:8b、既有非thinking路径；不修改提示或重試。

成本上限：本機文字派送1次、單工作180秒（既有模型HTTP上限35秒）、每工作／文件／日CALLS=1、TOKENS=9792（既有8192輸入保留+1600輸出上限）、SECONDS=180；失敗也計入，不提升額度。隔離資料庫不與日常混用；開始前要求沒有其他在途模型。現有Ollama尚未啟動，只啟動已安裝離線模型，不下載；本輪持有的服務程序結束時關閉。兩輪／90分鐘工程限制不變，但生成僅一次。結果與用量保存tmp/trial-generated-qa-2026-10-12.json；程序逾時或任何技術失敗立即停止並保留記錄，不再追加題目。

完成判準分開：工作終態與重開一致屬操作；回合數、五階段、首輪例外與來源逐項人工核對屬內容。答錯／拒答均保留失敗案例，不能標整版通過。

第六包結果：真實本機生成1次、prompt2719／output213、合計2932 tokens、11.010276秒。工作completed、有answer_id、固定來源與設定版本，重開相同。內容不合格：只列Action與Production，漏Preparation／Elections／Scoring及第一回合例外；並把玩家的5 turns說成5回合。回合總數5雖與原文一致，但引用的R014／R017並不支持遊戲總回合數。不能將此題算完整正確。

離線來源核對已定位檢索缺口：NATIVE-P011-R003（遊戲5回合）、R005（五階段清單）、R008/R009（Preparation標題／首輪跳過）都存在新快照，但均未列入retrieved_ids。模型僅收到不完整的相關段落，coverage_gaps卻為空；不能將全部問題直接歸因模型能力。此包不調提示、不重跑推論。

透過私人feedback端點保存wrong_answer並讀回（隔離資料），保留原答案、來源版本與引用。證據：後端tmp/trial-generated-qa-2026-10-12.json、tmp/trial-generated-qa-failure-case-2026-10-12.json；後者含必要原文區塊、缺漏ID及實測用量。圖形出版社封底另保存在tmp/trial-fresh-import-2026-10-12/page-40.png。自有API、worker及Ollama均已停止，11434無listener；沒有後續重試或模型下載。Codex增量用量未知，未宣稱已量測。

交接：本轮完成從零HTTP文字PDF匯入、重啟、去重、取消持久化，以及單題真實生成／重開／失敗回饋。不是瀏覽器離頁或整版品質通過。下一個可收斂問題是既有preview_retrieval對「階段／phase」概念、必要鄰近段落與coverage_gaps的離線核對；先固定這次已保存快照與其他遊戲的對照，不增加生成次數、不重啟WP02候選實驗。日常前端及API未切換設定，日常資料未新增本輪試驗文件。

## 第七包計畫：階段檢索與缺漏提示離線修正

範圍只含既有preview_retrieval及answer_gaps；固定第六包失敗快照與答案，不改模型／提示／資料原文。假設是「階段」沒有跨語言概念映射，且列舉題沒有保守的未涵蓋提示。先測通用phase／stage映射能否找回必要來源，再決定是否需要鄰近上下文修正；不硬編遊戲、頁碼或角色名稱。

完成條件：固定案例的回合總數、完整階段列表、首輪例外重新進入檢索；舊錯答能標示缺漏；保留來源隔離、長度上限；其他遊戲既有檢索案例不退步，聚焦與完整後端套件通過。若只有部分必要來源恢復，明記剩餘缺漏，不把檢索改善當答案通過。上限兩輪策略／90分鐘工程，模型／雲端／下載0。離線對照與結果保存tmp/trial-phase-retrieval-2026-10-12.json；同策略兩輪無改善即停止，不追加生成。

第七包結果：新增通用「階段／phase／stage／fase／fasi」映射；同欄鄰近區塊依左側對齊及上下距離選取，不再要求文字右界等寬，避免短標題／清單失去前後文。仍限同來源同頁、相鄰36點、原片段1800字元、既有10個文字／12個含表格上限，不拼接原文。階段列舉題遇到未引用的階段清單或跳過例外時顯示需逐項核對的缺漏提示；此為引用覆蓋檢查，並不驗證已有引用的答案語意。

固定第六包快照離線重播：4個必要ID原本0/4，修正後4/4；原錯答新增2項coverage_gaps（階段清單、首輪例外）。未修改原答案或已保存來源。三本原始PDF固定hash、24題／23段必要證據的純文字逐段召回對照2/23→3/23，無退步，無找不到的原始quote；本對照使用原生文字區塊，不含M3語意檢索／重排，也不等同網站既有模型衍生語料。絕對召回仍低，不能稱通用檢索品質已過。報告保留逐題結果與前後程式hash：後端tmp/trial-phase-retrieval-2026-10-12.json，重播程式同目錄compare_trial_phase_retrieval.py。

驗證：聚焦35 passed，完整後端448 passed／790項既有棄用警告，45.52秒；相關diff空白檢查通過。新測試包含短標題／清單與回合摘要、跨欄隔離、義大利文階段映射、未引用清單與例外提示、非列舉題與拒答不誤標。前端未改，不重跑其建置。實作一輪，模型／雲端／下載0；工程精確秒數及Codex增量未知。

交接：本包離線修正與回歸完成，日常服務未重啟，尚未聲稱修正已載入運行中的API，也未產生新模型答案。下一驗收須用新程序載入修正後程式，再以明確單題預算確認回答；如繼續擴大檢索，須先針對現有逐題缺漏做離線策略比較，不能為填滿正式門檻直接批次生成。試用版整體仍未標交付。

## 第八包計畫：檢索修正後單題驗收（2026-10-13）

使用者授權繼續下一步。固定第六包同一來源快照、問題、模型及提示，以第七包已測試的檢索修正為唯一產品差異；新程序載入新程式。新增生成上限1次、不重試，與第六包合計最多2次，並非重置原失敗成本。保留同一隔離資料庫與全部歷史帳本；文件／工作累積上限調為2 calls、19584 tokens、360秒，新增工作180秒截止。開始前必須恰有1筆歷史派送且無排隊／執行中工作；報告檔以exclusive create防重跑。此包只驗證這一題是否改善，不擴張24題或改開M3。原回歸448 passed沿用，無新產品修改不重跑整套。

完成判準：五個回合、五階段順序、首輪跳過準備、引用各結論原文正確；操作需保存及重開相同，品質另行逐項核對。模型／服務異常、拒答或漏答均保存後停止，不調提示再跑。僅使用已安裝本機模型，自有程序最後停止；雲端／下載0。結果tmp/trial-generated-qa-after-fix-2026-10-13.json。主動工程上限90分鐘／兩輪；生成只有一次。

第八包結果：首次啟動被沙箱loopback權限阻擋（臨時localhost伺服器亦回WinError 10013），未提交問題、未派送模型，自有程序已退出。經工具核准後同一診斷成功，才恢復同一驗收；原受阻報告另存.startup-blocked.json，沒有重置資料或推論預算。回饋保存用TestClient亦受沙箱影響，核准後停止本輪該腳本的程序並重啟，沒有模型呼叫。

修正後答案：「遊戲進行5個回合。每個回合依序有準備階段、行動階段、生產階段、選舉階段和計分階段。」相較原答案只列兩階段，數量及順序已改善；仍漏掉首輪跳過準備。唯一引用R003僅支持回合總數，階段清單R005與例外R009仍未引用，因此不算完整正確。系統已回kind=partial及兩項coverage_gaps，未再誤標為無缺漏。操作completed、answer_id保存、重開一致均通過。

新增1次生成，prompt2279／output170＝2449 tokens，10.10627秒；與修正前合計2次／5381 tokens。M3保持false，無雲端或下載。自有API、worker及Ollama已停止，11434無listener；日常API沒有重啟或切換設定。本輪沒有產品程式改動，沿用448項通過的回歸證據。

已透過私人feedback端點保存missing_condition並讀回；隔離資料內保留前後兩份原答案。逐項人工核對及成本：後端tmp/trial-after-fix-review-2026-10-13.json。此包操作驗收完成、內容僅部分改善，停止此輪生成，不追加第三次。下一步應完成日常UI對partial／來源缺漏的展示與可讀性驗收，再依私人試用範圍整理可交付入口及已知限制；通用檢索與首輪例外漏答保留品質追蹤，不宣稱整版達正式門檻。

## 第九包計畫：部分回答介面契約（2026-10-13）

發現既有引擎回kind=partial，但匯入閱讀頁只以status顯示狀態，導致標題缺失。以最小相容修正讓既有partial及coverage_gaps顯示部分回答，保留候選的情境／衝突／不足等狀態。完成條件：同步或保存答案重開均可見狀態、缺漏提示與原來源入口，完整答案不誤標；聚焦、完整前端測試、lint與build通過。兩輪／90分鐘，模型／雲端／下載0。瀏覽器若未驗證須明記，不能以元件測試冒稱實機通過。

第九包結果：閱讀頁新增狀態相容邏輯，kind=partial或coverage_gaps時顯示部分回答；保留needs_context／conflict／insufficient狀態。4個參數化測試覆蓋重開、引用、不誤標完整答案及候選狀態優先。完整前端140 passed／36檔；lint零錯誤、2既有警告；production build成功。最初沙箱Vitest因暫存rename EPERM未執行測試，核准後完整測試通過，不算產品失敗。

真實Chrome＋正式建置＋隔離8013資料：登入→已保存答案開啟2026-10-13真實模型結果→確認部分回答、兩項缺漏及原版本→展開R009，首輪跳過原文可見。截圖[部分回答與原文](trial-partial-ui-2026-10-13.png)。無重新生成。隔離API／前端已停止。

日常前端3014已以正式建置恢復（session27600），日常API經既有local_services所有權檢查後重啟，PID20260，已載入前述後端修正。首次stop所有權查詢未確認，未繞過；同一安全檢查再試確認後正常停止。日常頁面HTTP與API健康檢查另記結果；不冒稱已登入日常頁完成本輪UI驗收。新增模型0、雲端0、下載0，沒有啟動日常模型worker。

新增[私人試用操作說明](private-trial-quickstart.md)，區分可用閱讀／歷史／回饋及生成品質限制。整版尚未標交付；下一個未結案項是日常背景執行／中斷恢復與已知漏答的品質處理，不能再把此次介面通過當內容通過。

恢復後只讀檢查：3014管理頁HTTP200，8014/health回status=ok、mode=local-knowledge。相關前端diff空白檢查通過。

## 第十包計畫：背景中斷與重啟恢復

2026-10-13，沿用真實PDF隔離資料，HTTP提交60秒期限工作，用真實supervise/spawn執行明確標示的阻塞測試函式（不呼叫模型）。待子程序啟動後停止自有監督程序，檢查watchdog終止子程序；API重啟後不重派工作，到原期限後轉timed_out且無答案，重送同request_id仍讀回相同工作。用真實牆鐘，不修改資料庫deadline或假時鐘。此驗收不證明Ollama/GPU中止。

上限兩輪／90分鐘工程，整個驗收120秒、API啟動30秒、每HTTP10秒、模型0／雲端0／下載0。所有自有程序finally清理，報告tmp/trial-interruption-recovery-2026-10-13.json；任何狀態不符立即停並保留現場，不啟動日常工作消費者。

第十包結果：62.06秒完成真實牆鐘驗收。HTTP提交→實際spawn子程序開始→停止自有監督程序→Windows process handle確認孤立子程序已退出→API重啟→再次啟動一次消費者未重派→原60秒期限後GET轉timed_out、result=null→相同request_id重送仍為同ID及timed_out。沒有改deadline、假造時間、派送模型或寫入日常資料。證據後端tmp/trial-interruption-recovery-2026-10-13.json；可重播程式tmp/verify_trial_interruption.py（固定檔案與工作ID防止誤重跑）。

真實Chrome在隔離3013／8013重開文件，背景紀錄顯示「中斷恢復驗收（受控無模型工作）」已逾時、未接受逾時結果，沒有該工作的答案按鈕；更新紀錄後狀態保持。截圖[重啟後逾時紀錄](trial-recovery-ui-2026-10-13.png)。瀏覽器驗收後隔離服務亦已停止，日常3014／8014未改。本輪無產品程式修改、不重跑前輪套件；模型0、雲端0、下載0。操作說明新增中斷後狀態及限制。

交接：Python監督程序死亡／API重啟／原期限逾時／防重派的隔離實機驗收完成。不能擴稱獨立Ollama/GPU推論同步停止，亦非日常資料直接故障注入。剩餘交付問題仍是生成式問答漏條件、一般檢索品質，以及若要開啟日常背景生成所需的真實模型中止與用量恢復驗收；不增加無界限推論、不改正式品質門檻。

## 第十一包計畫：真實Ollama請求取消

2026-10-13，唯一目的為取消與用量恢復，不再評分或改進相同答案。沿用隔離來源、既有qwen3:8b與私人路徑，新增最多1次請求；與前兩次品質驗收合計最多3次，原成本不歸零。文件／工作／日上限3 calls、29376 tokens、540秒，新增工作期限180秒，既有模型HTTP35秒。報告exclusive create、開始前恰有2筆歷史派送、無在途工作，避免重跑。兩輪／90分鐘工程，模型派送僅一次、不重試，雲端／下載0。

流程：啟動自有離線Ollama與API→HTTP提交→確認Ollama日誌已開始processing task且尚無release→HTTP取消→監督程序退出且工作cancelled→在停止Ollama之前觀察該task release及all slots idle→查帳本interrupted、未知tokens不造零、派送預留不刪除→保存結果後關閉自有服務。若模型先完成或沒有活動證據，標驗收不足不再派送。日誌觀察只能證明本次Ollama任務停止，不能保證所有版本／所有故障都相同。結果tmp/trial-model-cancel-2026-10-13.json。

第十一包結果：真實請求開始processing task後送出取消，HTTP回cancelling；監督程序退出後持久工作cancelled、result=null、error=python_execution_stopped，重新讀取完全相同。Ollama仍存活時日誌先後顯示「cancel task, id_task = 0」、「task 0 | stop processing: n_tokens = 1024」、「all slots are idle」，觀察到空閒距取消1.359秒。對應/api/chat因客戶端中斷回500，未重試。可確認本次Ollama任務取消，不以模型駐留記憶體或單純Python退出推斷。

帳本同一execution_id outcome=interrupted，prompt/output tokens未知，未造零；派送記錄仍保留reserved上限9792 tokens／35秒，沒有退還已派送成本。前兩次已量測5381 tokens另保留，本次不能合併成已知總Token。新增本機請求1次（累積3次），雲端／下載0，無新答案品質評分。報告tmp/trial-model-cancel-2026-10-13.json，完整日誌同名.log，可重播受限腳本tmp/verify_trial_model_cancel.py。自有API／worker／Ollama均已停止，日常服務未改。

本包無產品程式修改，沿用既有回歸，不重跑整套。工程一輪，精確主動工程秒數與Codex增量未知。至此受控Python故障恢复與一次真實Ollama取消均有實機證據；不能擴稱所有GPU故障情境已過。剩餘主要阻碍為一般檢索／回答完整性，以及日常新問答的服務啟動與有限配額操作整合。私人閱讀／歷史／回饋可使用，尚未宣稱完整問答版交付。

## 第十二包計畫：新問答服務狀態提示（2026-10-14）

接上既有私人本機readiness端點，不增加後端模型流程。登入後顯示連線／問答模型缺失／已安裝但未驗證生成，手動更新、不輪詢或啟動服務。僅檢查qa能力，不因視覺模型缺失誤報問答不可用；保留表格查詢與歷史閱讀。這是狀態提示，不保證配額、背景消費者或生成品質。同步修正閱讀頁過度承諾自動補強的文案。兩輪／90分鐘，模型／雲端／下載0；測試需涵蓋私人代理邊界、失敗、更新及QA獨立狀態，完成前端回歸／lint／build，瀏覽器未驗證則明記。

第十二包結果：新增LocalQuestionReadiness元件及私人local-readiness代理，轉接既有/api/local/readiness；限定本機上游、拒絕未登入及非GET，不快取。QA模型獨立判讀，視覺模型缺失不誤報；提供手動更新，沒有自動輪詢／啟動／推論。保留同步查詢按鈕，因其亦服務不耗模型的表格查詢；此包是狀態提示而非伺服器端配額或執行攔截。閱讀頁修正自動補強及背景執行的過度承諾文案。

驗證：完整前端146 passed／37檔；lint零錯誤、2項既有警告；最終production build成功。Vitest沙箱暫存rename EPERM未執行測試，核准後回歸全過。全庫diff檢查發現既有README第2行／檔尾空白，本輪未修改該檔。後端無程式改動，不重跑後端套件。

真實Chrome＋正式建置＋隔離3013/8013：登入、讀取真實文件、模型離線提示、手動更新與最後文案確認通過。沙箱localhost初次連線逾時，停止自有程序後經核准於沙箱外啟動隔離服務；未啟動模型。截圖[模型離線狀態](trial-readiness-ui-2026-10-14.png)。驗收自有前後端均已停止；沒有宣稱日常3014已重啟載入最新版。

交接：本包一輪實作，模型／雲端／下載0。修改route.ts及route.test.ts、匯入閱讀page.tsx，新增LocalQuestionReadiness.tsx及測試，更新本紀錄與quickstart。無執行中驗收工作。剩餘目標是日常有限配額操作整合與既有檢索／回答完整性問題；正式品質門檻未通過。下一步先核對日常服務所有權並載入本版，再固定有限配額的使用流程，不新增品質批次推論或重開WP02。

## Vercel部署前置（2026-10-14）

使用者明確指定部署至既有Vercel，並要求沿用日常管理密碼。只驗證本機KNOWLEDGE_ADMIN_KEY存在，未輸出／修改值。既有Vercel projectName=boardgame；Cloud Run boardgame-rules-api目前ready revision仍00007-wrb，環境名稱只有DB_HOST、DB_NAME、DB_USER、RULEBOOK_STORAGE_BUCKET、DB_PASSWORD、RULES_API_KEY，尚無KNOWLEDGE_ADMIN_KEY。

部署前具體差異：前端editorial-session使用程序內Map，須處理Vercel跨實例登入；後端editorial_api._ask在preview_mode固定provider=local，雲端不能直接呼叫電腦loopback Ollama。因此本機試用完成不等同可直接搬上Vercel。尚未部署、遷移資料、修改雲端密碼或啟用雲端模型付費。先完成Vercel登入與設定盤點，再確定雲端問答執行方式，不悄悄改模型。

官方Vercel CLI whoami回Logged out，已啟動device login並請使用者授權；執行session84158等待登入。帳號授權不是網站管理密碼。使用者回覆後先檢查該session結果與whoami，再列環境變數名稱（不得輸出值）。本輪尚無產品修改。

## Vercel登入相容工作包（2026-10-14）

Vercel授權成功，正式環境已存在RULES_API_KEY及BOARDGAME_RULES_API_URL；不輸出secret值。模型執行位置另詢問使用者，尚未替其選擇。獨立工作先修正跨實例登入：Vercel使用後端資料庫保存雜湊session token，兩小時到期、登出撤銷、原密碼變更使舊session失效；瀏覽器只持有HttpOnly隨機token，不保存管理密碼。日常本機流程保持既有行為。兩輪／90分鐘、推論0，聚焦及完整相關測試／前端建置通過後才部署。

登入相容結果：新增後端editorial_sessions.py（只存token雜湊、兩小時期限、密碼世代），editorial_api新增session建立／驗證／撤銷並讓私人端點接受有效session；前端VERCEL=1時使用後端session，原本機流程保持。覆蓋跨模組重載、到期、竄改、登出撤銷、密碼變更失效、session不能延長自身、HttpOnly/Secure及跨站寫入拒絕。完整前端147 passed／37檔，完整後端449 passed／793既有警告，聚焦後端10 passed。lint零錯誤／2既有警告，相關tracked diff空白檢查通過。尚未做雲端PostgreSQL／真實跨實例驗收，不能視為部署完成。

正式建置首次因沙箱Google Fonts連線失敗，已核准在沙箱外重跑，結果另記。模型呼叫0；未變更密碼、雲端服務或資料。Vercel CLI登入已完成，不再等待session84158。目前唯一需使用者決策為雲端問答執行位置（先閱讀回饋／安全連回本機／有預算雲端模型）；問題已送出，未逕自選擇。後續先完成此決策，再依序部署後端及Vercel，私密設定沿用日常管理密碼，不能只上傳前端冒稱整版可用。
沙箱外正式建置成功（TypeScript及15頁生成完成）。本包無執行中建置或測試程序；等待模型執行位置決策，未上線。

## Vercel接回本機（2026-10-14）

使用者選擇方案2，明確授權網站接回本機模型，管理密碼維持原值。尚未找到cloudflared或tailscale命令；已詢問固定通道／網域資料。先完成不依賴供應商的私有bridge入口：loopback獨立埠、伺服器間專用key（不是管理密碼）、缺設定拒絕全部請求、只開放知識API及readiness，不開放本機worker claim或Ollama11434。兩輪／90分鐘、模型0；未確定固定HTTPS入口前不使用隨機臨時網址冒充正式交付，不切換正式Vercel。

安全入口準備完成：新增後端src/private_bridge.py及test_private_bridge.py，更新README與.env.example。獨立PRIVATE_BRIDGE_KEY（至少32字元）驗證，私有端點仍驗證原管理密碼；限制路徑、不對外公開11434或本機claim。聚焦1 passed、完整後端450 passed／793既有警告（46.91秒）。本輪沒有前端變更，沿用147項及build通過紀錄。尚未生成key、啟動bridge、安裝通道、變更Vercel環境或部署；無執行中測試，新增推論0。

仍待使用者提供既有Cloudflare網域／Tunnel或其他固定通道資訊（只需名稱，不能貼token）。官方文件 https://developers.cloudflare.com/tunnel/get-started/ 與 /quick-tunnels/ 區分固定通道與僅供測試的隨機臨時網址。得到資訊後：設定私密服務key與固定HTTPS入口→改Vercel知識代理專用upstream（保留其他舊規則API）及遠端readiness→驗證登入／來源／問答期限與上傳大小限制→部署原boardgame專案並驗收；不得宣稱安全bridge程式通過等於網站上線。

## 臨時通道預覽驗收（2026-10-14）

使用者授權以Quick Tunnel＋Vercel preview先測試，無需固定網域或路由器帳密。上限兩輪／90分鐘主動工程；先驗證登入、來源／歷史、無模型表格問答，新增模型推論0。日常管理密碼仍從既有後端.env讀取，不輸出、不上傳。新隨機bridge key只供Vercel伺服器與本機8015驗證；不公開11434，不更動production設定。部署採乾淨來源打包排除.env、tmp、資料庫、PDF私人資料與工具；試用連線需本機程序保持運行，停止通道即失效。

臨時預覽已建立（2026-10-14 21:12 Asia/Taipei）：https://boardgame-vwlt1s667-u06qup6-9117s-projects.vercel.app 。deployment dpl_6MNGWjoK6e9LPt5NXLvbsqNHwhwd，target preview，Ready，保留Vercel Authentication，未promote／未修改production。來源包tmp/vercel-tunnel-preview只含95個程式／公開資產與設定檔（無.env、資料庫、私人PDF、測試腳本）；不使用整個工作目錄上傳。

通道：https://additions-hist-photography-snapshot.trycloudflare.com → 127.0.0.1:8015；Cloudflare官方cloudflared2026.10.0，sha256 86aee4017b26625cee8484c113558f48effa4cd47f7aa05fcf425604e5d2b23c。執行session11981持續運行，log後端tmp/preview-tunnel.log。bridge由tmp/start_private_bridge_preview.py啟動：launcher PID15188、實際uvicorn PID47808，日誌tmp/private-bridge-preview.log。服務key保存在後端.gitignore排除的.env.private-bridge.local，僅新增Vercel Preview的KNOWLEDGE_PRIVATE_API_KEY及KNOWLEDGE_PRIVATE_API_URL。管理密碼始終由日常.env取得，未傳到Vercel環境變數或印出。停止前先核對程序所有權，不可只按埠殺程序；停止cloudflared即切斷外網通道。

程式更新：editorial代理與games目錄支援獨立KNOWLEDGE_PRIVATE_API_URL/KEY；保留其他舊API設定。遠端readiness僅在明確配置private upstream時開放。bridge的知識API即使有服務key仍要求管理登入（建立session除外），避免公用Vercel代理變成匿名存取本機資料入口。相關21項代理測試通過，完整前端147項通過後新增1項代理測試通過；lint0錯誤／2既有警告、正式build成功。完整後端450 passed／793既有警告。新推論0。

真實HTTP驗收：本機及外網通道的無key、只有服務key皆401；原密碼登入、session驗證、登出撤銷均通過。完整Vercel→通道→日常庫登入成功，3筆保存答案、1526來源區塊、來源版本3ef728a65a580cbda7ebfa26f8aece27ccb9b5c596ee20cd739c0af1e28b181f，readiness=unavailable，登出後原cookie失效。證據後端tmp/preview-bridge-local-check.json、tmp/preview-bridge-tunnel-check.json、tmp/vercel-preview-http-check.json，均不含密碼／token。

Chrome預覽登入頁可見，tab1928759548已標handoff；已請使用者以原密碼在頁面登入，未要求提供密碼。截圖vercel-preview-login-2026-10-14.png。待回覆後續驗瀏覽器閱讀／歷史／來源表格；尚未宣稱瀏覽器私人操作或生成答案驗收完成。模型未啟動、背景消費者未啟動；大型PDF仍從日常本機匯入，Vercel表單4MB限制未解。預覽站其他未配置的Notion戰績等功能不屬本輪驗收。通道無固定網址與uptime保證，保持本機服務運行才可使用，不是正式交付穩定入口。

使用者回覆已登入。隨後bridge實際日誌確認POST session 200，document/questions/answers/draft/context/readiness/quality皆200，且來自多個Vercel執行個體，實際跨實例session有效。可操作Chrome tab1928759548重新載入後仍為登入頁，未找到其他同站分頁；已詢問是否手機／另一瀏覽器，不能將使用者端成功登入冒稱已完成代理的瀏覽器引用展開驗收。tab已保留handoff；通道與bridge仍運行，模型未啟動，沒有新推論或測試資料寫入。

## Gemini 停用後的地端小樣本驗證（2026-11-02）

工作包 LOCAL-SMOKE-20261102；範圍為既有 Ollama 模型的文字擷取、帶來源問答及小圖辨識，不切正式網站或全書批次。假設：停用 Gemini 後現有 loopback 本機管線仍可處理固定來源。驗收：真實本機回應、來源事實核對、可觀察用量；不以三次小樣本宣稱全書品質達標。上限一輪、30分鐘主動工程、最多3次模型推論／各最多90秒，無重試、無新模型下載、無雲端模型。既有PDF唯讀；資料庫與輸出固定在本聊天 work/local-smoke-20261102 下隔離。逐次保存結果；模型缺失、技術錯誤或超時即停止新增派送，保留診斷。既有日常服務／工作未運行；只啟動本機Ollama，不啟動全書背景worker。Codex用量不冒稱應用Token用量。下一決策點為三個樣本結果，不自動擴大。

LOCAL-SMOKE-20261102交付：使用既有Ollama，真實3次推論；8B配件擷取13/13（70.45秒、冷載入35.42秒），8B機械非自動化問答結論／原文引用符合（9.92秒），4B稅表小圖4/4（26.14秒）。已知輸入1998／輸出564，共2562本機Token，無未知、雲端呼叫0；HTTP限loopback。首次隔離DB缺目錄在推論前停止，保留診斷後建立目錄，未重試模型。問答有10次重複PAGE-20編號，需顯示去重；小樣本不證明全書品質。未修改產品程式、未切換正式網站／部署／推送；未啟動全書worker。操作驗收：本機模組呼叫通過；瀏覽器及恢復未測；全書內容品質未驗收。完整結果與原圖在C:/Users/User/Documents/Codex/2026-11-02/referenced-chatgpt-conversation-this-is-an/outputs/local-model-smoke-results.json、local-model-tax-source.png；摘要地端模型實測.md。下一步隔離網站流程及固定小題組，不自動加碼本包推論。


## 正式地端連線切換（2026-11-02）

工作包 LOCAL-CUTOVER-20261102；使用者在三次樣本後明確授權正式切換，保留Vercel並建立固定通道。此授權允許切換連線與部署，不將先前小樣本視為全書品質達標。範圍：本機provider預設、固定HTTPS到受保護bridge、Vercel私有代理設定及操作驗收；不開啟實驗M3或自動修復，不刪來源／歷史，不啟用其他雲端模型。上限兩輪／90分鐘工程、最多2次額外地端問答／各90秒、雲端模型0；依序驗本機與外網缺key拒絕、原管理密碼登入、文件讀取、readiness、問答與登出。未取得通道帳號登入前不更動production upstream。逐步記錄本機程序與部署ID；失敗保留舊production設定及診斷。固定通道與本機供電是外部可用性依賴；未驗證不能宣稱完成。

LOCAL-CUTOVER-20261102完成（2026-11-03）：使用者完成Tailscale登入／Funnel授權，固定https://desktop-h0cbuc9.tail833278.ts.net連到受保護8015。Vercel新部署dpl_4QY7vGyS4S5pYNuzWahaFJ3s7UFS已promote至https://boardgame-olive.vercel.app，舊dpl_5AwiTf4xPU2XpaH32GDXeHEh7qX9保留。正式Production新增私有upstream URL／Secret及KNOWLEDGE_LOCAL_ONLY=true；未改Notion設定。舊雲端query及rulebook import入口在local-only回410；Gemini仍封鎖，無付費fallback。待切換部署1次真實本機問答14.08秒、provider local／qwen3:8b、引用第20頁，結論符合原文；promote後正式域登入／readiness／1526來源區塊／封鎖／登出HTTP驗證通過，不重送模型。Chrome登入畫面已目視確認，未代填瀏覽器密碼，不宣稱瀏覽器私人全流程完成。前端149／後端449測試通過，tsc通過，lint0錯誤2既有警告；Vercel build及隔離HTTP整合通過。品質檢查指出80題人工0，非品質達標證據。新增local_bridge_launcher，API／分類／匯入worker運行；Windows登入排程Boardgame Local Bridge實際測試LastTaskResult0，重跑PID相同，無舊待處理批次。未啟動repair及實驗背景問答，未開M3，沒有GitHub提交／推送。大於4MB的Vercel上傳限制仍保留，本輪沿用既有文件。完整驗收、回復ID、維護限制及證據：C:/Users/User/Documents/Codex/2026-11-02/referenced-chatgpt-conversation-this-is-an/outputs/Boardgame正式地端切換.md。下一步維護事項：同步GitHub來源、補首頁登入入口及大檔本機直傳；不自動擴大本次部署範圍。

## 接電不休眠與免登入啟動（2026-11-04，進行中）

工作包 UNATTENDED-20261104：使用者要求協助套用前述建議，範圍為接電不自動睡眠／休眠、同帳戶S4U開機背景工作、Tailscale unattended；不設定Windows自動登入、不儲存帳戶密碼、不變更鎖定／登入保護。完成條件：電源AC索引0、非互動Session0可讀模型與backend、橋接／API／Ollama皆Session0、1次本機極小推論、正式站登入讀取及登出通過。上限兩輪／90分鐘工程、最多1次地端生成／90秒、雲端模型0；先probe再註冊，同時不允許新舊模型server並行；有活躍推論租約不重啟。背景權限僅Limited／S4U，失敗停新工作並恢復原登入啟動。原電源備份位於本聊天work/power-before-20261104.txt；腳本install-unattended.ps1、相容性probe與回復步驟已準備及語法檢查。接電sleep由7200秒改0、hibernate維持0、DC與螢幕未變。非管理員註冊S4U回存取被拒，改由使用者UAC授權後套用。尚未宣稱開機未登入實測或完成。

2026-11-04補充：使用者要求ChatGPT開機後開啟。已建立目前使用者Startup/ChatGPT.lnk，目標Windows explorer.exe，參數shell:AppsFolder\OpenAI.Codex_2p2nqsd0c76g0!App；回讀捷徑驗證一致，表示登入桌面後啟動。沒有更動Windows自動登入或保存密碼，尚未實際重開機驗證。免登入背景安裝的RunAs先前回報ERROR_CANCELLED（操作被使用者取消），未產生unattended-install-result.json且未建立S4U正式工作；不宣稱免登入啟動完成，也不自動重送已取消的UAC。接電sleep0的變更已完成，現有登入後啟動與Vercel部署仍保留。

2026-11-04遠端授權補充：使用者說目前不在電腦前並授權執行。再次確認執行token IsAdministrator=false，AC睡眠0／休眠0，ChatGPT Startup捷徑存在。直接執行Tailscale set --unattended=true成功，續查ForceDaemon狀態；免登入應用S4U工作仍需要Windows管理員權限，先前註冊已回存取被拒。未繞過UAC、未另開無人能確認的授權視窗，未設定自動登入或儲存Windows密碼。保留已備妥installer與回復方案，不能宣稱整個網站已免登入開機運行。
## PDF 原圖手機 sample（2026-11-04，示範已交付／手機真人驗收待完成）

工作包 PDF-VISUAL-SAMPLE-20261104，對應介面 A 原型及來源閱讀工作流。使用者授權從現有 PDF 製作三種圖文範例供手機檢視；範圍為私人 Sites sample，不改正式 Next.js、後端、資料庫或全書處理。

基線：現有《Hegemony》英文 v1.2 Highlighted Changes PDF；既有虛構圖解 sample 的 Site ID `appgprj_6aea86fbcbb48191ba56a194f997c35a`。假設：保留 PDF 原圖與相鄰說明，搭配中文閱讀重點及來源整頁，會比純文字／重繪更容易查證。這是假設，須使用者實際手機回饋，不能以 DOM 測試宣稱改善已證實。

完成條件：選出開局、行動範例及表格／圖示共三個案例；逐一核對原頁、檔案頁次與印刷頁碼；原圖／新增說明分開標示；手機可放大原圖、切整頁、返回原位置；部署私人網址；紀錄原件 SHA256、裁切區域及圖像來源；程式檢查及原圖視覺檢查通過，真人手機未測則明示。

上限：兩輪策略／90 分鐘主動工程；應用文字與圖像模型呼叫 0、本機推論 0、雲端 0；不下載新模型或啟動消費者。僅用現有 PDF 與確定性渲染工具；Codex 用量差值不可取得時標未知。每個案例原圖與周圍文字核對後才發布；來源錯版、無法可靠辨識、私人存取設定不明或費用需求立即停相依步驟。結果保存本紀錄、原型來源與原圖 manifest，不重送推論。下一決策點：三案例手機操作與使用者理解回饋，不自動擴至全書。

交付網址：https://workspace-sample-20261104.u06qup6.chatgpt.site/pdf.html 。原私人 Site 的擁有者及無其他訪客狀態已核對，存取未擴大；原生部署回傳 succeeded。原工作空間與虛構規則 sample 保留，新增導覽連結。

來源：`D:/BoardGameRules/data/Hegemony_-_English_Rulebook_v1.2_-_Highlighted_Changes.pdf`，40 頁，SHA256 `0a7bb709a5d2bf8774e5a48446b8f79211e08bb98fa0a0ffd75ef870b895d8b9`，唯讀。版本以檔名 v1.2／Highlighted Changes 標示，不保證是目前最新版。三案例為 p9 開局擺放（附 p8 人數／步驟說明）、p15 工人階級購買行動／供應表與原書例子、p20 資本家僱用稅／公司稅表。PDF 頁次與印刷頁碼 8／9／15／20 已逐頁核對一致。

原圖採 PyMuPDF 渲染／區域裁切，沒有重繪、改字或加箭頭。共四張整頁與四張裁切 JPEG（約 4.54MB），保留原書表頭、註解與相關條件；中文重點另列並標「本站新增」。整頁查證是原頁圖片，不是嵌入 PDF，也未上傳全書。裁切座標、尺寸與逐圖 hash 在 `tmp/workspace-sample-20261104/dist/assets/hegemony/manifest.json`；確定性腳本 `extract-pdf-images.py` 可重播。

操作驗收：DOM 模擬通過三案例、圖片路徑、原圖／整頁／相關頁切換、100%～300%放大邊界、視窗關閉恢復頁面狀態、未知條目；原圖目視通過。Work 本機瀏覽器前次確認停用，本輪未啟動預覽服務；實際手機顯示、觸控滑動、原生焦點恢復與橫向溢出未測，不能視為真人流程通過。

恢復驗收：未知路由與縮放邊界受控測試通過；真實斷線／圖片載入失敗恢復未測。沒有後端工作或資料寫入，不涉及 worker 恢復。

內容品質：三個範例的中文重點對照完整相關原頁自查，包含兩來源／人口／庫存限制、國家供應星號及關稅、先僱用稅後公司稅、自動化公司與角色範圍。原書稅表例 7×6＝42、收入81／政策A／公司稅24核對一致。此為 3 案例人工自查，不是獨立審核或 M3／全書品質達標。

驗證命令：在獨立 sample checkout 執行 `node --check dist/pdf.js`、`node check-pdf.cjs`、`node check-rules.cjs`、`node check.cjs`、`git diff --check` 均通過。新檢查驗證八張圖 hash 與裁切範圍、三案例及上述操作；既有兩份 sample 回歸通過。未修改產品程式，未重跑主產品 test／lint／build／知識整合。

成本／決策：一輪功能實作與檢查，修正購買圖裁切上方多餘留白後重新渲染、檢視；沒有新推論，應用模型 Token 0、雲端0，Codex Token差值未知。無後端修改、資料庫寫入、Vercel 部署或新增訂閱。Site source commit `ae57a0fc68aad2d49b213b16498b95dd642adb87`；部署 `appgdep_6aeab8f216a08191b3f6d7ea64352256`。sample 已交付，實際理解改善仍證據不足；下一步取得使用者手機操作回饋再決定是否接入正式閱讀頁。

## 正式專案圖文閱讀調整（2026-11-04，進行中）

工作包 RULES-VISUAL-INTEGRATION-20261104：使用者認可 PDF 原圖 sample 並授權開始網站調整。對應圖文閱讀／私人來源工作流，範圍為現有正式專案的通用圖像檢視、登入保護的來源整頁、閱讀入口與來源對照；不是把 sample 的 Hegemony 固定裁切公開到產品。

2026-11-04實作／切換前紀錄：通用 RuleImageViewer 與私人 ImportSourceImages 已接上匯入頁、條目及已確認的公開圖片。手機原圖視窗可100%～300%縮放、換整頁、重試及返回焦點／位置。整頁API綁遊戲／任務／原件digest，核對實際檔案hash並限制邊長／像素。新增規則庫共用登入，先以提供的憑證在伺服器解析既有遊戲，再沿用原session發行／撤銷；不回傳私人目錄給未登入訪客，不硬編遊戲ID。本機模式舊擷取條文API回空清單，不再送往雲端；原書／整理稿入口仍可用。尚未初始化的全新空目錄需原管理初始化流程，不自動建立遊戲。

檢查：前端完整42檔／162項通過；lint0錯誤、2既有警告；最終build通過（一次沙箱Google Fonts連線失敗，核准網路後重跑通過）。後端相關24項及完整451項通過。更新後隔離整合包含共用登入、cookie讀原圖、登出撤銷、原件版本與跨遊戲隔離，已通過且模型呼叫0。整合fixture補入日常服務已有的目錄router；私有上游改為明確的隔離loopbackURL，避免空值被其他設定補入；初次對新版登入測試fixture缺route及後續環境404已保留為已修正診斷，不冒稱初次即通過。候選複本不含測試檔，避免父專案重複掃描；該初次測試發現後已修正並完整回歸。

日常bridge：確認推論活躍租約0，核對埠紀錄、uvicorn模組／8015參數、同帳戶及程序建立時間後，只重啟原API（31364→37640），沒有重啟模型或消費者。初次psutil工具缺件及監聽表不回傳身分時均在終止前停止；最終依精確埠紀錄與程序參數完成身分核對。實際Hegemony完整40頁原件digest `0a7bb709a5d2bf8774e5a48446b8f79211e08bb98fa0a0ffd75ef870b895d8b9`，有效第9頁200／PNG，已目視核對。初次取第一份短文件第9頁404不能單獨證明服務未載入；改以完整書與有效頁次確認，保留此診斷修正。證據 `tmp/live-source-image-check.json`、`tmp/visual-bridge-reload.json` 與 `tmp/live-hegemony-page-9.png`，無憑證。

部署來源採白名單複製 src／public／必要設定與manifest，不含.env、本機資料庫、PDF原件、tmp或依賴。來源hash清單 `tmp/rules-visual-deployment-files.json`。最終候選 `dpl_GGVM8CywB15SQKvNgSdNRWkfnFWF`，https://boardgame-1oxcy5zng-u06qup6-9117s-projects.vercel.app ，遠端Ready；候選保留Vercel保護，不為測試建立繞過金鑰。舊正式回復點 `dpl_4QY7vGyS4S5pYNuzWahaFJ3s7UFS`，候選先以skip-domain建立，正式切換結果待下方補記。第一份未含登入補強的候選 `dpl_7X15VTxxaSsEm8C8kg7xFNvGrCCX` 未切正式網址。

驗收限制：本次再讀CUA狀態，Work仍停用本機瀏覽器，未繞過設定；無實際瀏覽器／手機觸控、螢幕截圖或真人易用性通過證據。原圖目視與HTTP／DOM測試分開記錄。品質指令仍顯示80題人工0，不代表M3／全書品質過關。無新增應用模型呼叫／Token，Codex精確用量及主動工程秒數不可得；工具核准等待與主動工程不混計。此包已有兩輪（原圖整合、完整入口補強），後續只關閉已列驗證／發布門檻，不擴充新功能。

正式切換結果：Vercel `promote dpl_GGVM8CywB15SQKvNgSdNRWkfnFWF` 成功，https://boardgame-olive.vercel.app/knowledge 已提供新版共用登入與閱讀導覽。舊 `dpl_4QY7vGyS4S5pYNuzWahaFJ3s7UFS` 保留，可用 Vercel promote 回復。切換後使用原有管理密碼做真實HTTP驗證15項全部通過：首頁新內容、未登入私人目錄401、session false、原密碼登入、HttpOnly cookie、遊戲清單、既有文件、原件digest、經Vercel取得private/no-store原頁PNG、新閱讀頁HTML、錯digest409、本機舊擷取不查雲端、舊生成410、登出及原cookie讀圖401。報告 `tmp/visual-release-http-check.json`，不含密碼／token／cookie；HTTP測試沒有提交問答、上傳或修改規則資料。測試登入已登出。

真實文件入口：https://boardgame-olive.vercel.app/knowledge/bgg-321608/imports/e2507eae49f647fdb21dcf449d1754b6 。原件digest與前述相同；正式站第9頁PNG hash `605e1d4f5b19f07c49397fe7b1962b71f11bcc46c9af21570c5aaef2bfcef532` 與本機API一致。

本包結果：圖文閱讀程式、必要回歸與正式HTTP交付完成；手機真人操作、斷線恢復及整體知識品質仍未驗收，不能標整個M3／M4／M5完成。前端42檔／162項、後端451項、lint與build及最終隔離整合證據沿用本節；沒有最後產品程式變更後未重跑的受影響檢查。來源部署採98個白名單檔案，排除測試複本、環境檔、資料庫與原PDF，不修改Git staged／unstaged歷史，未commit／push。

交接摘要：目標為將已認可sample落地到桌遊網站；決策為保留原權限／快照、通用原圖檢視、實際原件hash及共用登入，不搬入虛構規則。前端變更為 `RuleImageViewer`、`ImportSourceImages`、既有 `EditorialVisuals`／`EditorialDraftPreview`／`EditorialLogin`、knowledge首頁／遊戲頁／私人匯入頁／CSS、整頁代理與共用session API、local-only舊規則API及測試、整合腳本。後端為 `src/import_jobs.py`、對應測試及隔離fixture載入目錄API；未改其他既有未提交功能。日常8015 API已重載並刻意保留；原模型／既有工作程式未由本包重啟。臨時整合測試程序已結束；下一步是使用者手機確認原圖放大／整頁切換／返回位置，再針對實際問題修正，不自動擴充全書自動圖例辨識。

基線：前端已有公開確認圖片、私人匯入裁切／PDF下載及快照閱讀；後端 `src/import_jobs.py` 僅提供私人區塊圖片，沒有整頁 PNG。後端根目錄未找到 AGENTS.md，已讀其 README；不改模型與知識核心。假設：同頁全螢幕檢視原圖／整頁，保留來源與版本能改善手機查證。

完成條件：通用放大檢視支援100%～300%、焦點／捲動返回、錯誤重試；已發布來源圖沿用公開確認契約；私人匯入原頁在原遊戲／任務／原件digest下驗證並沿用登入權限；圖像與原文相鄰、版本和頁碼不混淆；規則庫入口保留舊網址與私人管理出口；相關與完整前後端測試、lint、build、隔離知識整合與品質報告依範圍執行。無實際手機／瀏覽器環境時明示缺口，不宣稱全流程驗收。

上限：兩輪策略、90分鐘主動工程、應用模型呼叫0／Token0／雲端0，不啟動消費者或下載新模型。來源權限擴大、原件hash不符、不能隔離測試或達上限即停止相依工作並保存證據。不刪既有資料、不自動部署混有未驗收變更的工作樹。結果留本紀錄與程式測試；下一決策點為隔離流程證據及可部署範圍。跨工作區寫入依法使用工具權限核准，不繞過限制。

# 2026-11-05 自動成書 v1 規劃交付

使用者要求先規劃「匯入後直接得到編排章節」。規劃已寫入 `docs/knowledge-ux-plan.md` 的 2026-11-05 節：先保留原書內容與章節、自動圖文配對、私人編排稿、少量疑點修正；三書驗收含一本保留書。明列每書完整性、95% 結構／圖文關聯、90% 無需修正內容單位等待驗目標；區塊覆蓋不能代替逐頁對照。

- 狀態：規劃完成；實作、操作、恢復、內容品質皆未新增驗收。
- 決策：先固定來源及人工基準，比較現有解析與單一候選；不預設更換引擎或重寫全書。執行工作包仍遵循既有兩輪／90 分鐘等限制，開始前另填實際來源與預算。
- 本輪只有文件修改；新模型呼叫 0、下載 0、付費服務 0、部署 0。未啟動背景工作。Codex 用量差值無可靠信號，未知。
- 下一動作：來源／解析結果離線盤點及有限比較；此規劃不將既有問答品質或手機操作缺口標為通過。

## AUTOBOOK-A-20261105：離線基線盤點（開始前）

- 範圍：工作流2／自動成書階段A；盤點現有原件、既有解析演算法與可用工具，固定來源 hash，建立少量人工版面基準。此包不做解析引擎整合或產品部署。
- 輸入：後端 data 根目錄三份既有 PDF、import_native.py、import_categories.py、source_segments.py 及保存資料的唯讀檢查。保留所有既有工作樹修改；不呼叫會產生快照或觸發擷取的 API。
- 假設：現有逐頁章節 ID 與文字區塊順序足以解釋部分閱讀斷裂，尚不需要整書模型重寫；第三份原件可能不符合上傳限制或獨立保留資格。
- 完成：逐檔 hash／大小／頁數／書籤與文字可讀性、代表頁原圖與抽取對照、候選工具是否已安裝、已確認問題與下一個有限比較範圍；明示未完成的三書基準。
- 上限：兩輪策略、90分鐘主動工程；新增模型派送0、下載0、外部上傳0、費用0。只讀原件／正式資料；輸出至前端 tmp 及本紀錄。來源讀取失敗、digest矛盾或超出上限即停止相依動作，保存已有結果。
- 驗證：重新讀取報告核對原件 hash、人工目視代表頁；無產品修改，網站操作／恢復／問答品質不適用，不重跑無關完整測試。

### AUTOBOOK-A-20261105 結果

狀態：離線盤點完成；階段A整體仍未完成（三書人工基準與解析候選比較未完成）。本包只執行一輪診斷，未做產品策略修改。後端根目錄未找到 AGENTS.md，已讀 README 的 Gemini 停用說明；沒有重啟服務、使用 Gemini 或其他推論。

| 來源 | 大小／頁數 | SHA256 | 用途 |
|---|---|---|---|
| Hegemony English v1.2 Highlighted Changes | 15,732,283 bytes／40頁 | `0a7bb709a5d2bf8774e5a48446b8f79211e08bb98fa0a0ffd75ef870b895d8b9` | 複雜雙欄開發書 |
| SKYMINES ITA non ufficiale | 15,905,705 bytes／32頁 | `f25acd7a43a4c6483bb72952b94a9027edf89dcda8f2a63c17ac857a1b744eed` | 多圖／步驟開發書；非官方義大利文譯本，不作翻譯準確性基準 |
| Spooktactular Rules (2) | 81,172,376 bytes／8頁 | `a4e63c3f1e5f84dedaedd5a1faa89e08803e043d5f60f91361fb06f2960c58f0` | 超過50MiB，排除正常匯入驗收；不是合格第三書 |

三份均沒有PDF書籤。兩本合格開發書已在過往工程使用，不能冒稱獨立保留書；尚缺一本符合限制且未參與調整的保留書，也缺簡單版型的正式基準。前端附件／文件與可讀暫存範圍未發現其他PDF；兩個無權限暫存子目錄未掃描，未以此聲稱所有磁碟不存在其他原件。Hegemony第40頁原生文字少於100字，只是偵測訊號，不判定漏字或掃描。

確認的缺口：

1. 代表頁人工目視＋原生文字對照：Hegemony PDF15頁第2文字區塊已進入右欄 Buy Goods & Services，第3區塊又回左欄工人規則，現有 sort=True 順序交錯，不能直接當連續閱讀正文。
2. Skymines PDF8頁準備13A四位玩家圖說，實際應由左至右第一、二、三、四位；擷取順序為第二、四、三、一位（區塊9、10、11、12；預期12、9、11、10）。微小y座標差異已足以打亂配圖順序，不能全頁只依y排序。
3. 現有 chapter_manifest 的識別包含頁碼，且標題候選包含粗體／較大字；保存的Hegemony快照有518個章節節點／1484個規則區塊，Skymines有230／835。部分 HEALTH、EDUCATION、2A 等表格／圖中標籤進入章節清單，證實不能直接把現有清單當最終成書目錄。同名跨頁83／21種僅為診斷訊號，重複名稱可能屬不同角色或附錄，不可一律合併。
4. 保存快照混合原生擷取、歷史模型擷取與表格補充；新成書正文需要明確選取來源及消除重複，而非直接串接全部規則區塊。

證據：`tmp/autobook-a-20261105/inventory.json`（含程式hash）、`saved-snapshot-baseline.json`（含既有快照版本／payload hash）、兩頁原圖及區塊JSON、`manual-baseline.json`、`baseline-check.json`。PDF只讀，以Poppler渲染；保存快照透過SQLite `mode=ro` 加 `query_only` 查詢，不呼叫會擷取／保存的即時API。三個 helper 只在前端 tmp 寫診斷產物，沒有後端修改。

可重播：`D:/BoardGameRules/.venv-cloud/Scripts/python.exe tmp/autobook-inventory.py`、`... tmp/autobook-saved-baseline.py`、`... tmp/autobook-check-baseline.py`（於前端根目錄）。最後一項核對3個原件hash，重現2項已知閱讀順序失敗；這是成功重現基線缺陷，不是產品品質通過。第一次快照摘要因終端cp950無法輸出字型符號而退出，JSON已保存；改為輸出安全摘要後重跑成功，未更改快照。

工具現況：目前後端虛擬環境有PyMuPDF，沒有Docling／pdfplumber／pypdf；Poppler已可用。未安裝或下載模型，尚無Docling品質／速度比較。盤點單檔約6.84／3.29／2.34秒，含選頁渲染，不能當產品成書速度。

交付判定：盤點 PASS；兩項基線缺陷可重現；完整內容品質、三書門檻、候選比較與手機操作均未驗。新推論／Token／費用／外部上傳／部署均0，沒有新增常駐工作；工程與Codex用量無可靠差值，不填估算成測量。

下一有限比較：先針對兩本開發書的固定頁面建立區域／章節人工標註，再比較既有區塊順序與「先辨識區域、區域內排序」的一個候選；須包含單欄、雙欄、多圖表及跨頁邊界，不能以兩頁結果宣稱整本正確。先用現有工具做隔離診斷，不修改正式匯入路徑；有證據顯示能力不足再評估Docling的依賴與下載成本。第三書缺口只阻擋獨立驗收，不阻擋兩本開發書的實作。

## AUTOBOOK-A2-20261105：區域排序有限比較（開始前）

- 輸入固定為A包兩本開發書及hash，使用既有抽取／原頁：Hegemony 2、9、15、20頁，Skymines 2、8頁；另讀相鄰頁檢查跨頁邊界。保留書仍缺，不聲稱泛化驗收。
- 唯一假設：不依賴文字語意的空白區域分割＋區域內排序，可以改善原生sort=True雙欄交錯和同列座標偏差。比較只改排序，不改文字、來源或模型。
- 完成條件：固定人工視覺基準、同一來源區塊集合比較兩個序列、每頁區塊及文字無增減、逐案例通過／失敗與邊界；候選未達標不接正式管線。圖表語意與完整章節生成不以排序結果代替。
- 上限：最多兩輪策略／90分鐘主動工程；新模型派送0／Token0、下載0、付費0、正式資料寫入0。只在前端tmp產生候選及結果。不得以手寫頁碼／標題規則讓個案通過。
- 恢復／操作：產品未修改，不啟動服務；不需要網站回歸。來源hash變化、文字不保真或達預算即停，保存報告與未過項。

### AUTOBOOK-A2-20261105 結果：排序有改善，暫不接入正式管線

執行兩輪，同一空白分割策略停止調整，沒有第三輪。候選不依賴遊戲名稱、頁碼或文字關鍵詞：先用區塊邊界找空白分隔，再遞迴處理獨立欄與橫帶，無可分隔時將3pt內同列文字依x排序。第二輪限制窄側欄不獨立拆出，並先處理頂端小區域。

第一輪雖修正三個主要排序問題，但檢查完整序列發現Hegemony頁首掉到左欄後、Skymines準備步驟12及13被抽到一起。保存第一輪報告後補回歸條件並執行第二輪，兩項問題不再出現。這些新增條件是開發中診斷，不作獨立驗收。

| 固定頁面／人工原頁依據 | 原路徑 | 第二輪候選 |
|---|---|---|
| Hegemony15頁，先完整左欄工人規則再右欄購物／罷工 | FAIL：左右交錯 | PASS：左欄先讀完；頁首在正文前 |
| Hegemony20頁，先左欄生產再右欄需求／稅務 | FAIL：左右交錯 | PASS：左欄先讀完；頁首在正文前 |
| Skymines8頁，準備13A四位玩家說明由左至右 | FAIL：第二、四、三、一位 | PASS：第一、二、三、四位；步驟13仍在步驟12正文後 |
| Skymines2頁，單欄介紹正文 | PASS | PASS：無排序回歸 |
| Hegemony2頁配件圖、9頁整頁配置圖 | 需原圖判讀，未量化 | 未驗：文字排序不能證明圖文關聯正確 |

六頁共161個文字區塊，比較原始index→完整bbox／文字的對應完全相同，沒有增刪／改寫；此保真只相對既有擷取，不能證明PDF未漏字。四個可評分頁的8項排序／保留判斷，原路徑5項通過、候選8項通過，改善3項；不能推算整書95%品質門檻。

另以Poppler渲染並人工對照Hegemony14、16頁，固定兩處來源邊界：14頁右欄Assign Workers末尾→15頁左欄開頭；15頁右欄Strike末尾→16頁左欄開頭。凍結候選在兩處都保留正確末區塊／首區塊，且相鄰頁區塊無增減；尚未實作跨頁合併或章節繼承。

未解風險：Hegemony20頁稅表表頭、欄位與收入軸仍是分離文字區塊；Skymines8頁圖說與圖像尚無可靠父區域；9頁配置圖中數字不應逐個當正文或章節。候選目前只有排序，沒有表格／圖片區域類型與圖說關聯，因此**不採用為正式成書引擎**，也沒有更新私人快照、正式站或backend。

證據與重播：`tmp/autobook-region-compare.py`、`tmp/autobook-boundary-check.py`，使用後端既有虛擬環境執行；輸出 `tmp/autobook-a-20261105/region-comparison-round-1.json`、`region-comparison.json`（含候選script hash）、逐頁 `*-region-order.json`、`adjacent-pages.json`、原頁PNG及 `boundary-comparison.json`。原始兩頁人工基準仍在 `manual-baseline.json`，本表補充其餘頁目視判斷及未評項。再次執行 `autobook-check-baseline.py` 確認原件hash未變、原路徑兩個已知缺陷仍可重現。文件diff空白檢查通過；本次僅隔離診斷與記錄，未跑無關網站全套測試。

成本／交付：模型0次／Token0、下載0、費用0、部署0，無新增常駐工作；工程／Codex實測用量未知。流程可重播 PASS，原生區塊相對保真 PASS；完整章節、圖文語意、三書獨立品質與手機流程未驗。依兩輪限制凍結此策略，不再追加同類座標補丁。

下一個不同假設：先辨識「完整表格／圖例／步驟框」作為不可拆區域，再排序區域，才可能支援成書。先盤點PyMuPDF已提供的表格偵測、圖像位置及繪圖框能否覆蓋上述固定案例；若不足再做Docling依賴／資源預檢及有限比較，不能直接安裝並全書推論。新工作包須先固定區域人工基準、圖說保留範圍及預算。第三本保留書仍待補，不阻塞開發，但阻塞獨立產品品質驗收。

## AUTOBOOK-A3-20261105：完整區域辨識（開始前）

- 問題／假設：原生PDF圖像位置、向量框線及表格偵測可能提供比純文字排序更可靠的原子區域；先測量能否包含圖說／註腳，不直接把每張內嵌圖片當完整圖例。
- 固定輸入：前包相同digest的Hegemony PDF9／15／20頁與Skymines PDF8頁；已保存原頁作人工依據。基準：9頁完整配置圖（非單一數字）；15頁商品供應表連註腳；20頁企業稅表完整表頭及各列；Skymines8頁準備12、13兩個外框且含內部圖說。人工區域在偵測前固定，容許邊界以原圖視覺內容而非工具輸出決定。
- 完成：保存原生候選區域、與人工基準覆蓋／越界比較、來源不變、可查看的區域原圖；若工具不足交付具體缺口與下一選型依據。只做離線診斷，不修改產品／後端。
- 上限：兩輪策略／90分鐘主動工程；模型／下載／新費用／外部文件上傳／部署均0。正式DB不寫；僅前端tmp與現有紀錄保存。兩輪仍不足即停，不追加座標特例。
- 檢查：原件hash核對、候選幾何有效、人工原頁／區域對照、未識別及錯誤保留；不以幾何覆蓋當語意正確。產品操作／故障恢復未測；無產品修改不跑無關完整測試。

### AUTOBOOK-A3-20261105 結果：完整區域具可行性，自動選取尚未驗收

執行兩輪後凍結候選，未延伸第三輪。兩輪新增原生候選與影像邊框方法，未重開前包已停止的純文字座標排序策略。

第一輪使用既有PyMuPDF 1.28.2的 find_tables、cluster_drawings、get_image_info，5個固定區域中2個有符合人工框的候選。幾何比較固定為人工框覆蓋≥95%、候選框精確涵蓋≥85%；人工框在偵測前依原頁設置，屬近似邊界，不當作精準像素真值。第二輪針對框線已點陣化的失敗假設，使用已安裝NumPy／SciPy做深色偏藍長線連通框偵測（PDF渲染1.5倍），不安裝套件、不派送模型；增加2個符合區域。影像方法只支援目前測到的邊框型態，並非一般視覺辨識。

| 固定區域 | 第一輪原生工具 | 第二輪加影像邊框 | 原圖目視 |
|---|---|---|---|
| Hegemony15頁商品供應表及註腳 | 向量繪圖群聚符合 | 保持符合 | 完整表頭、四列來源、勾叉圖示及條件註腳保留 |
| Hegemony20頁企業稅表 | 向量繪圖群聚符合 | 保持符合 | CORPORATE TAX、TAXATION POLICY、A/B/C、收入軸與各列數值完整保留 |
| Skymines8頁準備步驟12框 | 無符合候選；主要內嵌圖為整頁背景 | 影像邊框符合 | 編號、四位玩家文字、卡片圖與末段皆在框內 |
| Skymines8頁準備步驟13框 | 無符合候選 | 影像邊框符合 | A/B兩方案、四位玩家圖文、後續1～4步與箭頭完整保留 |
| Hegemony9頁整頁配置圖 | 最佳內嵌圖未達固定幾何門檻 | 仍未達 | 已目視原頁與候選；固定人工框含較多上方空白，不能單憑幾何未過宣稱圖例遺漏。採原整頁保留，暫不自動裁切 |

重要限制：2/5→4/5是**候選集合中存在符合人工框的區域**，不是無人操作自動正確率。候選由人工基準排序並經工程目視選出，不能把此選法放入正式匯入。find_tables另將部分標題／正文誤識別成表格；影像偵測也有巢狀步驟框與其他圖形，尚缺去重、父子關係及語意圖說關聯。以所有候選直接發布會造成重複／錯配，現階段不接正式管線。

既有 `pdf_layout_tables.py` 只重建特定兩列數字對齊，不是整頁表格／圖例解析；此包只讀該程式，沒有擴大其問答用途。採圖像區域保留可避免稅表被拆成正文，但仍需另做可搜尋文字、章節歸屬與完整性驗收。

可重播：前端根目錄以 `D:/BoardGameRules/.venv-cloud/Scripts/python.exe tmp/autobook-atomic-regions.py` 執行凍結第二輪；`... tmp/autobook-verify-atomic.py` 核對原件digest、5個固定案例、候選幾何與4張人工確認PNG。輸出在 `tmp/autobook-a-20261105/atomic-regions/`：`manual-regions.json`、`round-1-native-report.json`、`native-region-report.json`（含引擎／script hash／完整候選及錯誤）、區域原圖、`verified-region-manifest.json`（4個人工選取區域的來源座標與圖像hash）。第二輪保留第一輪報告，前兩張表格及兩張步驟圖皆已實際目視；核對指令成功，來源未更動。沒有把圖像再生成或重繪。

交付判定：離線檢查／證據完整性 PASS；4個區域人工圖像保留核對 PASS；自動選取、全書編排、獨立品質及手機操作未驗。模型／Token／下載／新費用／外部上傳／部署0；無後端或網站產品修改、無新增常駐工作。工程／Codex實測用量未知；報告內單例耗時包含重複開檔與渲染，不代表成書延遲。未跑與本包無關的網站完整測試，文件diff空白檢查通過。

交接／下一工作：可行的閱讀資料型態已明確為「正文＋有來源座標的完整圖文區域」，辨識不足時保留原整頁。下一包先在隔離資料建立這種閱讀快照的組裝與重複排除契約，要求每個來源文字區塊只出現一次，圖內文字可搜尋但不再重複當正文；巢狀候選不能全部獨立輸出，來源不確定明示並提供原頁。人工確認4區僅可作測試基準，不可硬編碼到產品。若無法在固定圖文案例可靠自動選區，應進行不同解析引擎的有限比較，不能繼續無上限增加顏色／座標特例。第三書仍缺，保留驗收未完成。

## AUTOBOOK-B0-20261105：閱讀快照與手機樣稿（開始前）

- 目標：隔離組裝已核對的正文與完整區域，驗證圖內原文可搜尋但不重複顯示、原頁回查及疑點保留。使用A3的四個人工區域，只作fixture，不評估自動選圖。
- 固定輸入：Hegemony PDF9、14–16、20頁與Skymines PDF8頁的已保存原生區塊、排序、原頁圖及已驗區域清單；核對原件／裁切hash。樣稿章節標籤人工固定，全文不翻譯。樣稿離線封裝，不公開PDF或其他資料。
- 驗收：每個來源區塊正好歸屬一個閱讀節點、文字未改寫、區域文字可搜且不重複當正文、部分交疊或巢狀候選拒絕不安全切分、每節點有正確來源、整頁保留可讀；可開啟的響應式HTML及DOM互動核對。真實手機／全書品質分開。
- 上限：兩輪策略／90分鐘主動工程；模型／Token／下載／費用／部署／正式資料寫入0。只寫前端tmp與本紀錄。來源錯版、區塊遺失或未能隔離即停；有疑點使用整頁而非隱藏原文。

### AUTOBOOK-B0-20261105 結果：離線閱讀樣稿可交付

- 交付 `tmp/autobook-reading-sample/index.html`：單一離線HTML（8,005,340 bytes），包含六頁的目錄、原文正文、四個原書裁切、整頁配置圖、搜尋及原頁檢視。可在瀏覽器開啟，不需要伺服器；未建立公開或手機網址。只含選頁PNG，未封裝原PDF。
- 組裝 `reading-snapshot.json`：188個已擷取來源區塊映射至89個閱讀節點（84正文、4圖文、1整頁）。逐頁確認每個區塊ID只歸屬一次，文字與原bbox不改寫，每節點能回到正確digest／頁碼；區域內原文留在搜尋索引，不再渲染成正文。雜湊固定在快照與驗證報告。此證據是已擷取文字的相對保真，不是原書所有內容完整性的證明。
- 區域所有權：接近完整涵蓋才移入圖文節點；有實質穿越邊界、巢狀／重疊衝突、無可確認文字定位則退回原頁並標原因。三個刻意構造的歧義案例均驗證保留原區塊；Hegemony9頁也實際走整頁路徑。這是隔離資料契約，不是產品故障恢復驗收。
- `composition-check.json`：重新建構的快照與HTML一致、原件／裁切hash核對、歧義退回通過。`dom-check.json`：jsdom 驗證圖表原文搜尋、無結果、清除恢復六頁、目錄收合、原頁綁定、關閉後按鈕焦點恢復，無腳本錯誤。dialog原生行為使用替身；實際手機顯示、捲動及觸控未驗，不能以DOM結果代替。
- 重播：前端根目錄以 `D:/BoardGameRules/.venv-cloud/Scripts/python.exe -W error::SyntaxWarning tmp/autobook-compose-sample.py`、同環境執行 `tmp/autobook-compose-check.py`，再 `node tmp/autobook-compose-dom.cjs`。中途嚴格語法檢查捕捉JS正規表示式在Python字串中的跳脫問題，改為原始字串後全部重跑成功。無產品改動，不重跑網站全套；文件diff空白檢查通過。
- 範圍：樣稿使用人工章節名稱及A3四個人工確認的fixture區域，不冒充上傳後全自動成書；跨頁原文順序保留但尚未自動合併段落。未新增模型、下載、費用、部署或正式資料寫入，無在途工作；主動工程／Codex用量未量測。
- 下一工作：凍結樣稿作為閱讀介面與資料契約的回歸基準，隔離比較自動選區、章節繼承及不確定處理，避免把人工fixture帶進產品；同時保留第三書獨立驗收缺口。自動選取若不能可靠通過，依前包決策比較另一解析路徑，不能用樣稿的人工選圖冒充成功。

## AUTOBOOK-B1-20261105：自動選區與跨頁接續（開始前）

- 假設：原生圖表結構證據、具正文的外框及整頁圖像特徵可保守決定候選；相鄰頁的同一頁首與中斷句可提供跨頁接續證據。保留不足證據的原頁，不憑猜測改寫規則。
- 固定輸入：A3兩份同digest開發原件與4頁／5個區域基準，Hegemony14–16頁兩個接續對照；另以Hegemony14／16及Skymines2頁檢查不該自動切表的情形。人工區域僅在跑完決策後評分，不能作候選輸入。
- 驗收：四個可裁切區域選對且沒有多餘外框、配置圖走整頁；兩個已知跨頁正例和不相鄰／不同章節／完整句反例；區塊所有權及來源不可退步。無法達標則保留報告，停止此路徑，不接正式站。
- 上限：兩輪策略／90分鐘，新增模型、Token、下載、費用、部署及正式資料寫入均0。只寫前端tmp及本紀錄；來源不符、輸出缺漏或上限即停。第三書仍未取得，不宣稱獨立驗收。

### AUTOBOOK-B1-20261105 結果：固定開發頁自動選區與跨頁連結通過

- 一輪候選策略完成：以原生表格結構或數字列支持完整向量區域；只在整頁背景存在且具正文時採寬外框，排除巢狀候選；圖像加大量短標記的頁面退回整頁。決策不讀人工框、章節名或已確認裁切座標；人工框於決策完成後才用來評分。未以此規則推定任意表格／圖例。
- 兩書七頁、191個已擷取區塊的來源與所有權核對通過。四個原定圖文區域全數自動選中，無額外輸出，Hegemony9頁按預期保留原整頁；三頁負例未自動切表。四張候選裁切PNG的hash與A3先前目視確認的四張原圖完全一致。這是固定開發頁結果，非全書或不同版型的正確率；未覆蓋未選出的普通插圖。
- 跨頁依同原件、相鄰頁、相同頁首及中斷句判定。Hegemony14→15頁與15→16頁都連到正確來源區塊；完整句、不同頁首、不相鄰頁、不同原件四反例均未連接。保存的是可追溯的接續連結及章節線索，未修改原文、尚未自動形成整書章節樹。
- 交付 `tmp/autobook-auto-selection/index.html`、`reading-snapshot.json`：保留B0六頁的同一閱讀介面，四圖由本次候選選出，附雙向跨頁連結，目錄標題仍由fixture設定。188區塊、89閱讀節點；舊B0樣稿重建核對一致。約8MB單檔離線HTML，未發佈網址。jsdom通過搜尋、目錄、原頁、關閉焦點及兩組接續目標核對；dialog使用替身，手機實際操作與滾動未驗。
- 證據：`tmp/autobook-auto-selection/report.json`、四張候選PNG、`dom-check.json`、快照版本 `19d6ad67f1a6ffb55e15917af5c9164f54c52d7cf56b72991f7ee4d4b68c70ae`。在前端根目錄用既有後端虛擬環境依序執行 `tmp/autobook-auto-select.py`、`tmp/autobook-export-auto-sample.py`、`tmp/autobook-compose-check.py`，再 `node tmp/autobook-compose-dom.cjs autobook-auto-selection`。補充PNG hash摘要第一次用cp950讀UTF-8失敗，指定UTF-8後四張一致，原件／報告未被覆寫。無產品改動，不跑無關完整網站套件。
- 狀態：固定案例比較及離線操作通過；無模型／Token／下載／費用／部署／正式資料寫入，無在途工作。尚無獨立保留書及完整圖文品質證據，不能將開發判斷升級為正式自動成書。工程與Codex用量未量測。
- 下一包：把選區、接續連結與原頁退回接到隔離匯入流程，讓一份完整文字PDF從上傳到閱讀稿跑完；優先驗證真實章節樹、全文覆蓋、圖文錯配提示及版本保留。整書跑通後再以未參與調整的第三書驗收，才決定正式接入。

## AUTOBOOK-B2-20261105 整書隔離匯入

採用 Hegemony 40 頁原件及 B1 凍結的選區器。以 FastAPI TestClient 呼叫實際 multipart 路由，使用新建的隔離資料庫和來源目錄。從已儲存來源組裝閱讀稿。以原書目錄建立兩層導覽，共頁條目指向同一頁，暫不推測條文邊界。

驗收包括登入權限、重複上傳、原件及各頁來源、全頁與已擷取區塊保留、跨頁目標存在、辨識疑點可回查及版本可重現。內容品質另作抽查。兩輪策略及90分鐘主動工程為限。模型、下載、費用及部署預算均為0。只寫前端 tmp 的隔離產物和交付紀錄。任何原件或區塊遺失立即停止。

### AUTOBOOK-B2-20261105 結果

- 真實 FastAPI 上傳路由成功收取40頁PDF。匿名401，重複上傳回同一工作，原頁圖片200，錯誤digest409，跨遊戲404。從隔離儲存取回的PDF與原件SHA256相同。TestClient 在預設沙箱內卡於 Windows asyncio 的本機 socketpair，兩次程序均已結束。獲准後使用同一測試程式完成，沒有啟動持續服務。
- 全40頁保留，1,098個已擷取區塊各自歸屬一次，共989個閱讀節點。依PDF第39頁原目錄抽出80個條目，含18個主章節。全部定位有效，另核對準備、工人階級、稅務與規則問題四個標題／頁碼。共頁條目只定位至原頁，未推測精確條文起點。
- 五個跨頁接續已逐一核對前後原句，均接到正確內容。44張來源圖及版本雜湊核對通過。樣稿 DOM 驗證目錄、搜尋、原頁、焦點及雙向接續。dialog 使用替身，實際手機未驗。
- 12頁有疑點提示，其中3頁保留整頁，9頁有未單獨編排的較大圖片。第2頁遊戲版圖被表格啟發式選入，裁圖仍可閱讀，類型判定有誤。樣稿統一標成原書圖文區域，保留誤判證據。未逐頁核對所有規則內容、圖文配對及雙欄順序，也沒有獨立保留書，因此內容品質未通過正式接入門檻。
- 可重播程式為 `tmp/autobook-full-import.py`、`tmp/autobook-full-check.py` 與 `tmp/autobook-compose-dom.cjs`。本次隔離資料、報告與樣稿位於 `tmp/autobook-full-import/run-cwb1rt90/`，入口 `index.html` 需與 `images/` 保持同一資料夾。`latest.json` 指向該次執行。舊六頁樣稿重建核對一致。未變更正式產品，未執行無關網站全套測試。新增模型、費用及部署均0，沒有在途工作。主動工程／Codex用量未量測。
- 下一步先在不同規則書驗證目錄與圖文編排，同時逐頁核對這40頁的疑點，釐清完整區域誤分類與未選圖例。獨立驗收仍需未參與開發的第三書。

### AUTOBOOK-ZH1 繁中閱讀層試驗計畫

交付一頁可切換繁中與原文的 Hegemony 手機樣稿。使用 B2 固定的 40 頁快照，原文、頁碼、圖表及跨頁關聯沿用既有資料。繁中存成獨立欄位，綁定來源 digest、快照版本和區塊 ID。初次開啟顯示繁中，切換語言保持段落位置，圖表沿用原圖。漏譯或未通過校對的段落顯示原文及待校對標記。

| 固定案例 | 核對重點 |
|---|---|
| PDF 第 11 頁的回合總覽 | 回合數、階段順序及名稱 |
| PDF 第 15–16 頁的罷工條件 | 同一條跨頁規則的適用人數、限制與例外 |
| PDF 第 20 頁的企業稅說明及原表 | 稅額依據、數值、條件及表格與正文關聯 |

執行前先固定三段確切區塊 ID、原文雜湊與人工核對表。建立少量繁中術語對照，保留原詞供比對。沿用現有本機 `qwen3:8b` 做逐段翻譯，每案例一次，最多三次派送。試驗上限為輸入與輸出合計 9,000 tokens、單次 60 秒、整批 4 分鐘及既有工作包工程上限。先核對模型可用、能限制輸出及結束執行、實際保留量符合既有額度，才派送。超限、服務不可用或輸出不完整即保留原文並記錄。無自動重試、模型下載或付費服務。

先以固定資料驗證中英切換、原頁定位與未翻譯回退，再核對真實試譯。每段須完整保留數字、否定、義務、順序、適用範圍及例外，術語一致，且不新增原文沒有的規則。三段均通過逐句對照才可視為樣稿通過。模型自評不計入驗收。記錄實際用量、時間、錯誤與手機操作證據。未通過的譯文可留在隔離報告供診斷，閱讀稿使用原文。實際手機不可用則標未驗。

三段通過後，再以未參與調整的多段樣本估算全書翻譯量與複核成本，驗證長段及其他版型，再決定是否擴大批次。翻譯品質與原有成書品質分開判定，成書圖文缺口仍依 B2 紀錄複核。本輪只完成計畫，模型執行與介面均未開始。

### AUTOBOOK-ZH1-20261107 執行前固定

使用 B2 版本 `b1ab14bb9e921e6b4698fec4458d4d5b356e69e876bb83ad67ec17f3f271c745`。三組原文固定於 `tmp/autobook-zh-trial-20261107/plan.json`，包含頁碼、區塊ID及原文hash。回合取11頁區塊2、4，罷工取15頁24與16頁1、4，企業稅取20頁23、29。罷工只試譯這三個來源區塊，其他罷工條文仍待後續。手動核對表在生成前固定為回合5次及5階段順序、第五回合額外結算及勝利分數，罷工最多2家企業與已承諾工人／三級工資限制、公營限四人局、每企業1標記及生產階段例外，企業稅於僱用稅後看營收、政策3、範例81及A對24。此核對表不提供給生成模型。

模型清單已確認 `qwen3:8b`，digest `500a1f067a9f782620b40bee6f7b0c89e17ae61f686b92c24933e4ca4b2b8b41`。每次輸出上限1000 tokens，三次保守內容預留合計7007 tokens，含UTF-8原文／提示及模板餘量。沿用本機排程、文件額度與實際用量帳本，保留既有每日／文件限制，工作上限收緊為3次／9000 tokens／180秒。curl子程序限制每次60秒，整批240秒，失敗即停止續派，失敗預留量保留。來源版本與模型輸出持久化後再校對，沒有自動重試。

語言切換與未翻譯回退已先用原文fixture作DOM驗證，三段皆可切回原文及綁定正確來源hash。瀏覽器／手機尚待操作驗證。上次沙箱loopback失敗，本次唯讀模型清單已用工具核准的權限成功取得；派送仍依工具權限執行。

### AUTOBOOK-ZH1-20261107 結果

三次真實本機試譯已結束，皆有完整JSON與stop終態。輸入805、輸出476，合計1281 tokens。本機請求壁鐘合計18.359秒，含首次載入及傳輸。用量帳本三筆皆已settle為measured，與原始回應一致。最後唯讀查詢排程active為0。沒有額外重試，未派送全書。Codex用量與主動工程時間無可靠差值，未填估算成實測。

| 段落 | 逐句核對結果 | 閱讀稿 |
|---|---|---|
| 回合總覽 | 未通過。Preparation Phase變成節前階段，其餘回合數與順序保留 | 原文及校對說明 |
| 罷工跨頁片段 | 未通過。State變成州，Public Companies變成公開企業，已承諾工人限制的表達含糊 | 原文及校對說明 |
| 企業稅說明及範例 | 通過本段語意核對。僱用稅後營收、政策3及81／A／24皆保留 | 繁中、原文切換及原書稅表 |

本輪術語表未完整約束準備階段、國家及公營企業，留下可修正的具體假設。這些失敗不能靠手改模型輸出而計作試譯通過。模型輸出的literal newline escape只在顯示欄位轉成換行，原始回應仍完整保存。三段全通過的樣稿門檻未達，尚未擴大批次或接入正式閱讀路徑。

交付 `tmp/autobook-zh-trial-20261107/index.html`，與 `tax-table.png` 放同一資料夾即可離線閱讀。計畫、各段原文／輸出、batch、reviewed及review-report均在同目錄。生成與DOM檢查程式為 `tmp/autobook-zh-reader.py`、`tmp/autobook-zh-review.py`、`tmp/autobook-zh-ui-check.cjs`。驗證三段中英切換、失敗顯示原文及來源hash。新增校對details後，原測試誤選第一個details，改用來源專屬屬性後重跑通過。沒有重跑模型。

瀏覽器工具在開啟file網址時被URL政策拒絕，僅允許http／https，已結束該段操作。未另開伺服器或換工具繞過。實際手機版面、捲動及點擊未驗，jsdom結果僅代表模擬DOM。正式程式未修改，本輪網站全套測試不適用。文件diff空白檢查通過。

下一步為補齊術語表後，另立有上限的固定案例比較。維持這三次結果與預算累積紀錄，不直接追加第4次。新的比較須改善上述錯譯且保留數字／限制／例外，通過才擴大。原書成書與第三書驗收缺口仍依B2紀錄處理。

UNATTENDED-20261104：2026-11-05獲UAC放行。S4U Limited probe於Session0讀取模型、後端及loopback皆成功。兩次切換均在實際模型測試前停止，0新增模型推論；首次Windows連線清單漏報橋接，第二次發現UTC／本地時間比較把先前心跳誤判為新心跳（已改用DateTimeOffset，尚未再套用）。回復後舊登入工作Ready、新開機工作Disabled；API與橋接均回Session1，固定通道匿名401、正式頁200。AC不睡眠、Tailscale免登入及ChatGPT登入後開啟維持。因本包兩輪上限停止重啟，保留診斷與修正。自動審查拒絕將管理憑證送往外部通道的驗證，已採匿名HTTP／本機檢查，未傳送憑證。
## UX-ANSWERS-20261118 問答續接與保存答案

### QA-EVIDENCE-UI-20261119 原文問答與保存新標準

使用者確認 Hegemony 生產開始時第 3 級工資／罷工案例後，問答與保存紀錄改為直接顯示問題、答案及原文，沿 FAQ→規則→來源解析版次與頁次；無原文不以整理內容代替。正式本機保存先整理完整問題及確認原文支持；缺漏／澄清拒存，舊紀錄保留並標未依新標準核對。這是人工核對流程，不是自動語意正確性保證。

最終完整 210 項測試、lint（0 錯誤／2 既有警告）、build 通過；桌面／手機 10 項實際瀏覽器 F01/F04/F06 通過，F06 是已確認問答的 fixture 回放，實際打開第16頁影像並核對引句，保存後 reload 重讀原版本。真實 Knowledge HTTP 整合另外通過；兩者不合稱真實後端／生成 E2E。驗證器正常對照通過，兩個受控缺陷均被抓到。失敗、版本、hash、來源影像、trace 與截圖在 tmp/qa-evidence-ui-20261119；完整範圍見 docs/website-experience-redesign.md 對應工作包。

來源固定為原件 SHA-256 `0a7bb709a5d2bf8774e5a48446b8f79211e08bb98fa0a0ffd75ef870b895d8b9` 的第16頁；原文字句與前輪使用者確認案例一致。0 模型派送，未改正式來源或後端、未部署；人工題庫仍完成 0／80，新生成品質 NOT_RUN，不宣稱此介面變更解決所有問答品質問題。

後續網站工作包 UX-PLAYS-20261118 於 2026-11-19 完成：修復本機新增紀錄不出現在 Dashboard，新增搜尋／恢復、手機明細、儲存失敗與未保存輸入保護。最終網站 201 項測試、lint（0 錯誤／2 既有警告）及 build 通過。以拒絕 API 寫入的隔離 fixture 代理完成瀏覽器新增／重新整理／搜尋與明細驗收，沒有讀寫正式 Notion。完整範圍與證據見網站體驗計畫第四批；不改本節知識答案品質結論，無模型新增呼叫。

公開閱讀問答新增分遊戲／發布版本的同分頁續接、閱讀位置恢復與「已保存答案」。保存快照包含問題、作答當時情境、回答、原版本及引用／來源文字；逐筆存於目前瀏覽器，內容識別去重，不宣稱帳戶同步。唯讀查目前發布版本並提示更新；不取代保存快照。私人管理問答維持原行為。

焦點 22 項、完整 194 項測試及 build 通過；lint 0 錯誤及 2 項既有警告；真實隔離整合通過。Chrome 在 390／320／1440 viewport 驗證 FAQ 回答、來源往返、未送出問題與情境恢復、展開引用及原位置（scrollY 1459）、保存、重新整理、引用快照與重複保存仍一筆。版本變更、未知結果 request_id 重用、儲存失敗及離線由模擬測試驗證，與瀏覽器結果分開記錄。截圖與完整工作包見 docs/website-experience-redesign.md 第三批。

本輪只問自製隔離 FAQ，一次查表回答；0 模型派送、0 新費用，未改後端與正式資料、未部署。品質題庫仍人工完成 0／80，不宣稱答案品質通過。瀏覽器本機資料與來源圖片連線限制已明示，跨裝置同步與真人手機測試待後續。隔離前後端已停止。

## UX-RULES-20261118 公開規則庫入口整理

依網站體驗計畫，加入網址搜尋、無結果恢復、目錄／閱讀失敗重試、閱讀工具導覽、已發布版本與返回搜尋。僅修改前端與測試，沒有改變規則、答案或後端契約。完整工作包、驗收條件、檔案與截圖見 `docs/website-experience-redesign.md` 的第二批實作。

焦點 11 項及完整 180 項測試通過；lint 0 錯誤／2 項既有警告；build 通過；`test:knowledge-integration` 真實隔離 HTTP 通過。Chrome 以隔離 fixture 完成搜尋／重新整理／閱讀／提問入口／返回與無結果恢復，在 1440／390／320 viewport 檢查未發現橫向溢出，並核對搜尋鍵盤焦點。未派送模型、未寫正式資料、未部署。人工題庫仍為 80 題待核對、完成 0；品質指令成功不代表答案品質通過。跨頁問答保留、保存答案及真人測試尚未完成。

## MANAGE-COMPACT-20261110 管理頁精簡

依使用者偏好調整現有規則管理頁。首屏提供四個工作區，登入與 PDF／圖片匯入同區，任務卡保留閱讀入口、進度與錯誤。格式、處理明細、用量、圖例與流程及社群可點開查看。正式版讀取失敗提示放在使用正式版的工作區。工作區原有資料與操作仍可存取。

前端 163 項測試及正式建置通過。Lint 0 錯誤、2 項既有警告。以本機正式建置在 IAB 390×844 viewport 實際查看首屏，核對格式提示展開／收合與版本提示的位置。已重設 viewport，預覽分頁保留。預覽只綁 127.0.0.1:3095。預設沙箱啟動的服務無法連入，核准後重啟成功。本機預覽整理稿上游無法讀取，因此此輪未以真實登入驗證上傳／發布，原功能回歸由既有測試核對。正式站部署待辦。

## MANAGE-COMPACT-V2-20261110 依任務顯示介面

管理頁改為單列四個工作區。登入與來源匯入共用一張卡，未登入顯示登入，恢復管理存取後才呈現檔案與任務控制。檔案格式和大小靠近欄位，頁數與處理方式收進可展開提示。保留各工作區與既有存取檢查。

164 項測試及建置通過。Lint 0 錯誤及 2 項既有警告。IAB 390×844 實際核對未登入首屏及單列選單，已恢復原視窗寬度。登入後控制項由模擬管理工作階段測試核對。本機預覽使用 127.0.0.1:3095，正式站部署待辦。

## VERIFY-INTEGRATION-20261119 管理與發布真實本機 E2E

新增 `npm run verify:integration`，用專用前端副本、真實 Next API／FastAPI 與每次新建 SQLite／本機圖片，沒有替換 API 回應。Chromium 在 1440×900 及 390×844 共 4 個案例通過（23.8 秒、零重試）：匿名與錯誤登入拒絕、登入／登出及舊 cookie 撤銷、來源 digest／跨遊戲隔離、編修預覽、草稿不改公開版本、發布、新讀者重新載入，以及直接後端重讀版本／標題一致。缺 Origin 回 403，正確 Origin 配過期版本回 409。

程式與 fixture 版本、隔離資料庫路徑、瀏覽器報告、成功畫面、直接讀回、失敗截圖及 trace 在 `tmp/verification/integration/`；完整工作包見 `docs/verification-mechanism.md` 的第二批。兩次測試修正是 textarea 定位及直接請求 Origin，不改產品行為。後端未提供 AGENTS.md，本包沒有修改後端程式。

## VERIFY-F05-CALIBRATION-20261119 發布／權限故障校驗

新增 `npm run verify:integration:calibrate`；正常對照桌面／手機 4/4 通過，兩份隔離副本分別植入「匿名來源錯誤授權」與「發布回報成功但後端未更新」。原 E2E 分別在匿名來源應回 401（實際 200）與新讀者應看見新版的指定斷言失敗；2/2 受控故障被捕捉。正式代理與後端未修改，各輪真實 FastAPI／SQLite 使用新建暫存資料。

完整 214 項程式測試、焦點判定器 4 項、lint（0 錯誤／2 項既有警告）、build 及 mjs 語法檢查通過。每輪版本、來源雜湊、故障程式、截圖與 trace 保存在 `tmp/verification/integration/calibration/run-st3DVn/`，摘要 PASS；最新指標為 calibration/latest.json。一般故障報告顯示失敗是預期現象，不能脫離校驗摘要判讀。

0 模型派送／新增費用／部署／正式資料寫入；本輪不宣稱答案品質、PDF viewer 或 CI 已驗收。詳細限制與停止條件沿用驗證機制第三批。

第二批歷史結果：原 fixture 瀏覽器 10 項、真實 HTTP smoke、210 項程式測試及 build 通過；lint 0 錯誤／2 項既有警告。當時尚未完成的 F05 故障校驗已在上述第三批補齊。品質題庫仍人工完成 0／80，沒有品質通過結論。

## VERIFY-COMPLETE-20261119 性質／差異與 observe CI

使用者已澄清要完成全部剩餘建置。fast-check 四項性質共 4,000 組輸入通過；推薦轉換以同樣 2,000 組輸入比較固定 HEAD 與工作區，PASS，另故意丟失分區作負面對照並取得縮減反例（path 0:0:0）。seed、舊程式、原始結果及雜湊見 tmp/verification/differential/latest.json。可信任規則測試在暫存 Git 建立 base，再刪光候選規則，仍使用 base 要求；過期及不受信任證據不會通過。

兩份 observe／candidate GitHub workflow 已建置，YAML／唯讀權限檢查通過；可信任 job 不執行候選程式或 artifact。尚未提交／合併或在 GitHub 執行，不能宣稱雲端 CI 通過或 enforce 已生效。候選測試與人工核對仍分開。

最終 220 項測試、lint（0 錯誤／2 項既有警告）、核准下載既有字型後的 build、10 項一般瀏覽器回歸及兩組故障校驗通過。F05 最新證據為 integration/calibration/run-YMfBGv。所有測試子程序已結束，0 模型派送／新增費用／部署／正式資料寫入。

PDF 已走網站原圖放大及實際來源開啟，可見原生 Chromium 渲染第 2 頁；但原生換頁後縮放與窄版同文件 hash 換頁的嚴格斷言仍失敗。依三輪修正上限停止相依部分，保留 tmp/verification/pdf/review-needed-report，待使用者選擇再定位或調整本次範圍。未把失敗項目改成通過；整體工作仍是部分完成。

### 使用者核准 PDF 額外一輪後的結果

使用者選擇 1，允許再定位一輪並保留完整校驗。唯讀觀察確認 Chrome 縮放保留視窗位置，頁碼指標不會鎖住前次輸入；同文件 hash-only 跳頁會被忽略，新分頁初次載入則正確定位。測試分別驗證第 3 頁與縮放，並在 150% 以可見原生控制項再次定位第 3 頁；窄版走網站下一頁及實際新分頁來源連結，不強制操作隱藏欄位。沒有移除原有頁次、縮放及返回斷言，新增 active thumbnail 與分階段頁碼斷言。

`verify:pdf` 桌面／窄版 2/2 PASS，18.3 秒，零重試。成功畫面已查看，可見原件第 3 頁，桌面工具列另顯示 3/3、150%。證據為 tmp/verification/pdf/report/index.html、results.json、final-desktop.png、final-mobile.png；舊失敗與診斷亦保留。本輪完整 220 項測試、lint（0 錯誤／2 項既有警告）、build 及既有故障校驗通過。沒有修改產品／後端，0 模型派送、正式資料寫入、費用或部署；子程序已停止。

此前 PDF 缺口已解除，本機建置與必要驗證完成。Observe CI 與可信任基底規則仍只有本機回放／設定證據，尚未提交／合併及在 GitHub 首次執行；不宣稱雲端 CI 已通過或 enforce 已生效。

## VERIFY-CI-ACTIVATION-20261119 雲端導入與合併

使用者同意合併後，PR #2 已 squash 到 main commit b18121c45ad929ae435bc06cc064f8dcc9179a14（2026-11-19 22:50:15，Asia/Taipei）。其候選 run 44543637655 已實際通過乾淨安裝、31 個 main-bootstrap 測試、lint、build、推薦性質及差異比較；不是本機完整 220 項或 browser／backend／PDF 的雲端通過。

可信任 observer 以只改說明文字的臨時 PR #3 實跑，run 44548385302 SUCCESS；結果 artifact 已下載至 tmp/verification/github-observer-44548385302。rulesSource 固定為 b18121c:scripts/verification/observe-rules.json，候選 d44f2e8，正確觸發 verifiers 人工審查與 wouldBlock=true，仍不 enforcement。臨時 PR 已關閉、未合併；其候選 run 在取消前已自行 SUCCESS，已確認沒有在途工作。

正式 PR：https://github.com/PolarChang/boardgame/pull/2 。observer：https://github.com/PolarChang/boardgame/actions/runs/44548385302 。原工作區與 index 保留；未修改 branch protection、未啟動模型、未手動部署或寫入正式資料。既有 Vercel 整合自動處理 PR／main，不另改設定。完整範圍與證據見驗證機制的 CI 導入工作包。

## VERIFY-CLOUD-FLOWS-20261119 切片驗證（2026-11-20）

後端草稿 PR https://github.com/PolarChang/BoardGameRules/pull/1 固定 26a893862e29150f95a57ffae951f94bcf691630；77 項測試本機與 GitHub run 44554298442 通過。前端獨立 worktree tmp/verification-browser-ci 已暫存 125 檔；210 項單元、lint（0 錯誤／2 既有警告）、build、5 項性質與固定 b18121c／seed 20261119 的 2,000 組差異通過。Fixture 6、真實整合 4、原生 PDF 2 個瀏覽器案例通過；最終 fixture 與 F05 故障校準均確認正常對照成功、兩種指定故障精確捕捉。F05 證據：該 worktree 的 tmp/verification/integration/calibration/run-4mKM56/summary.json。這些不代表模型答案或真實桌遊原頁品質。

前端提交／推送被自動核准審查拒絕，因內容包括閱讀／管理功能與兩份作者稿件，需明確授權公開到 GitHub。當時尚在跑的 F05 校準後來已 PASS，但公開範圍授權仍待確認。未繞過拒絕、未提交／推送前端；雲端前端結果為 NOT_RUN。可審查範圍與完整結果：tmp/verification-browser-ci-pr.md；不合併兩個產品 PR、不改強制門檻。模型呼叫 0、沒有正式資料寫入或手動部署，測試子程序已結束。詳見驗證機制同名工作包。

2026-11-21 使用者明確回覆同意公開後，125 檔以 b462aef3305cbe74b9d5339af10f160879d2710e 提交到草稿 PR https://github.com/PolarChang/boardgame/pull/4 。首次雲端 core 44893085378、browser 44893085426、trusted observer 44893085415 均 SUCCESS；210 單元、lint、build、5 性質、2,000 差異、77 後端單元、6 fixture、4 真實整合、2 PDF 與兩類故障校準通過。下載證據在 tmp/verification/github-core-44893085378、github-browser-44893085426、github-observer-44893085415；已核對兩個 SHA 與校準 summary。故障報告預期 failed，需看 summary 的 PASS；正常報告保存在 calibration/none 或步驟日誌。Observer 只信任 b18121c 規則，wouldBlock=true 且需人工審查，不把 candidate artifacts 當可信任證明。模型／inventory／實書原頁品質仍 NOT_RUN；前後端 PR 均未合併、未改門檻、0 模型／正式寫入／手動部署。既有 preview 自動成功。

使用者隨後指示「可以合併」。核對 head 與全綠檢查後，後端 #1 squash 到 bd1a4b0，前端 #4 squash 到 4342984，均 MERGED。main 重驗：後端 run 44894216129 PASS、完整 browser 44894221512 PASS；core 44894218662 FAIL，只有 build outcome 為 FAIL，其他必要檢查通過。Google Fonts CSS 無法解析 `@vercel/turbopack-next/internal/font/google/font`，尚未確認根因；失敗 artifact 在 tmp/verification/github-main-core-44894218662。未靠重試或放寬斷言消除失敗。合併已完成，但 main 全綠仍有明確 build 缺口；完整紀錄見驗證機制。沒有更動原開發 index／工作區或模型／正式資料。

VERIFY-FONT-BUILD-20261121：後續依使用者要求修復，PR https://github.com/PolarChang/boardgame/pull/5 ，head c3b73b24cae052abc41ebdec56db1d96853c7425。5 檔變更：正式 build 改官方支援的 Webpack，並修正此建置揭露的 GET Request／Promise searchParams 型別契約；沒有停用檢查、改字型或升降套件。乾淨安裝後本機 210 單元、lint、build、4 真實整合 PASS；實際正式產物桌面／窄版確認 4 字型 loaded、中文與導覽返回／零 pageerror，兩張截圖已查看。過早與安裝重疊的 unit 失敗不採用；兩個中間 build 型別失敗亦保留。

雲端 core 44903917815（含真實 Webpack build、210 單元、5 性質與2,000差異）、browser 44903917816（77 後端、6 fixture、4 真實整合、2 PDF、兩類校準）及 observer 44903917852 均 SUCCESS，既有自動 preview 成功。證據 tmp/verification/github-font-core-44903917815、github-font-browser-44903917816 與 tmp/verification-build-fix/tmp/production-font-evidence。仍為相容措施，不宣稱底層 bug 或網路依賴已根除；PR draft 未合併，main 舊失敗尚不能標已解除。0 模型／正式資料寫入／手動部署，原開發工作區保留。

使用者調用 verify-change 的明確驗收：固定 c3b73b2 對 4342984，先列 F03／F04／F05 完成條件再執行。本輪重跑 210 unit、焦點 4、lint、production build、5 性質／2,000 差異及 4 真實整合均 PASS；另以實際正式產物跑 19 個桌面／窄版字型、導覽、API 正常／公開／拒絕／離線、推薦網址邊界及選單套用案例 PASS。HTTP 上游 fixture 與真實 FastAPI／SQLite 分開記錄。證據 tmp/verification-build-fix/tmp/acceptance-*.log、acceptance-production/result.json、截圖與 differential/run-dTFoAx；主要來源和補充 probe 有雜湊。首輪 probe 錯把空推薦區段預期為隱藏，已以不可變 base 原契約更正並保留首敗，未改產品／既有斷言。

本輪額外 npm run verify 因自動核准審查額度限制未能執行（NOT_RUN，不是產品 FAIL）；未繞過審查。相同 SHA 雲端 fixture／PDF／兩類校準的 PASS 證據已重新唯讀核對，因此可限定聲明 PR 這次修正通過，不能稱本輪所有命令已重跑。PR #5 仍未合併；main／正式站／模型語意品質、外部服務與未來編譯穩定性均未取得本次驗收資格。完整逐項表見 verification-mechanism.md「verify-change 明確驗收」。0 模型／正式寫入／手動部署，測試工作已結束。

2026-11-21 完全授權後收尾：PR #5 經再次核對 head 與全綠檢查後 squash 合併，main=bf38bfc99b35d261c7e2872d181fbd017ee3cbea（23:36:32 Asia/Taipei）。合併後 core run 44920110599 與 browser run 44920113726 皆實際 SUCCESS：正式 Webpack build、210 單元、lint、5 性質、2,000 差異、77 後端、6 fixture、4 真實整合、2 PDF 與兩類正常／指定故障校準全 PASS。證據下載到 tmp/verification/github-main-core-44920110599、github-main-browser-44920113726；核對兩個 SHA／backend lock 及 F05 run-bvkWTk、fixture summary。此 main dispatch 差異 baseline 為自身；跨版本相容仍以之前固定 4342984 的結果為準。

先前 main 字型 build FAIL 已由修正後 main 真實 build PASS 解除；先前 fixture 重跑受核准額度影響的歷史 NOT_RUN 也取得這次 main 新執行的覆蓋，歷史證據保留不改寫。PR #1/#4/#5 均 MERGED，原工作區／index 保留。既有 Vercel status SUCCESS，未手動部署；本次驗證機制與建置修正交付完成。Observe 尚未升級強制門檻，仍須遵循誤報／漏報與可信任執行前置條件；模型品質、原書語意／inventory／正式外部服務仍範圍外，0 模型消費／正式寫入。詳見 verification-mechanism.md「完全授權後完成合併與 main 驗收」。


## UI-PDF-IMPORT-20261122：隔離 PDF 上傳至原書閱讀

- 識別與範圍：非模型規則文件讀取。走管理 UI 上傳、匯入可讀狀態、原書第 2 頁。外部 Google Docs、GCS、正式寫入、模型採用既有獨立流程。
- 基線與可否證假設：現有 pdf.e2e.ts 由預置匯入工作開啟 Chromium PDF；加入同一規則來源的另一份 PDF，保留原有頁面並加入獨立標記，預期儲存原始位元組、提取第 2 頁文字，產生新任務且重載仍可查看。
- 完成條件：桌面與手機看到新任務、文件原生文字第 2 頁、下載完全一致、原生 PDF viewer 定位第 2 頁、匿名隔離。原有 PDF 案例需通過。
- 上限與停止：0 模型呼叫、0 新費用、最多兩輪策略修改、90 分鐘主動工程、Playwright 五分鐘總上限。遇到資料污染或誤連正式服務立即停止。
- 證據：tmp/full-e2e-20261122/remaining-rule-pdf-import.log、tmp/verification/pdf 報告與測試版本附件。

驗收結果：桌面及手機 Chromium 所有 4 個 PDF 案例 PASS。新資料的壞檔 HTTP 422 且無任務，相同檔案兩次上傳取得同一 ID，重新載入只出現一筆。下載 SHA-256 與上傳內容一致。三頁均以原生文字讀取，模型整理頁數 0。第 2 頁文字比對到固定原文，Chromium 原生檢視器頁碼為 2。無管理工作階段時原 PDF 回 401。隔離 Next.js → FastAPI → SQLite／本機來源儲存。證據：tmp/full-e2e-20261122/remaining-rule-pdf-import-final.log、tmp/verification/pdf/report/index.html。模型派送 0；語意品質與外部 Google Docs／GCS 未驗。無產品程式或部署變更。
回歸：npm run verify:integration 4/4 PASS；本包完成，未採用模型且無新增推論預算。

## QA-NECESSARY-CLAIM：離線驗證回答必要性

固定已保存的 Hegemony 私人答案作為失敗證據。R005 主結論引用 R005 與 R009，R009 額外結論只引用 R009。首要假設：獨立來源核對判定某條規則超出問題範圍時，程式須停止輸出僅依賴該規則的結論，同時保留依據主規則的正確答案。有明確問及第二條規則的對照須保留兩項。當年的真實審核仍把 R009 誤判必要，不能從離線回放推定新的模型審核會改判。本包不變更原有測試答案鍵。模型派送 0、付費 0、最多兩輪工程策略及 90 分鐘。先跑完整後端規則測試與受控整合，保留初始失敗；不重設先前生成額度。
結果：保存答案回放在明示受控必要性判定下保留 R005 主結論、移除只引 R009 的額外結論；對照保留兩項，原模型史實及錯誤判定保留。後端 485／485、真實 Next/FastAPI/SQLite 的受控 inventory 桌面及手機 2／2 PASS。新推論 0。結果 qa-necessary-replay.json、qa-necessary-unit.log 及 qa-necessary-inventory.log（tmp/full-e2e-20261122）。新模型能否正確判別同一真實輸出的必要性仍未驗，未部署。
# 2026-11-23 開桌前複習與規則補查

使用者驗收條件為收藏及場次能帶遊戲名稱到公開規則庫，公開閱讀頁只顯示已確認且能開啟原文的複習項目，規則證據不足有玩家可自行開啟的站外搜尋入口。清楚要求補充情境或遇到服務錯誤時，維持原有處理方式。遊玩提醒需儲存後能重新讀取，活動主辦人可同時套用人數、時間與策略程度篩選並回填遊戲。

正式站基線為公開清單 HTTP 200、零款遊戲。隔離 Next.js／FastAPI／SQLite 的 `npm run test:knowledge-integration` 通過發布及重新讀取，這項證據只涵蓋隔離資料。尚未正式發布遊戲。無模型派送與新增搜尋 API 費用。

首批複習內容候選為 Hegemony 基本版英文 v1.2。已查對出版商規則書第 35 頁的三則 FAQ。工人階級可以重新指派罷工公司內未處於承諾狀態的工人。一般出售行動可以出售罷工公司，前提是其中工人未處於承諾狀態。罷工結算時，公司若已無工人且已停止運作，只移除罷工標記，工人階級不因此獲得影響力。草稿中的對應項目為 FAQ-001 至 FAQ-003，目前仍是待確認，需經既有編輯流程核准及發布。

來源：[Hegemony 出版商規則書 v1.2，第 35 頁](https://hegemonicproject.com/wp-content/uploads/2023/04/Hegemony-English-Rulebook-v1.2.pdf#page=35)。

驗證環境為 Windows 本機工作區，基底 `1a7bdf7` 加既有未提交變更與本批修改。Vitest 297／297、性質測試 4／4、build、TypeScript、lint（兩項既有警告）及題庫結構檢查通過。桌面與手機 fixture 共 20 項通過，涵蓋重載後的遊玩提醒與證據不足的站外搜尋連結。另在兩種視窗核對複習區能開啟原書定位，受控案例使用已核對的 v1.2 第 16 頁。真實隔離的登入及發布瀏覽器整合 4／4 通過。模型答案品質未測。

揪團新篩選驗收未通過。第一次有新斷言的測試載入舊發行副本，沒有新欄位。改指目前工作區後，桌面與手機卡在管理員登入。再接隔離登入服務仍未通過登入前置，未取得新版挑選器通過證據。原始報告保存在 `tmp/meeting-verification/`。瀏覽器校準先找不到 Chromium，指定已安裝路徑後遇到 3026 埠占用，未完成校準。PDF 驗證使用的 3027 埠亦已被占用，未執行原生檢視器案例。上述缺口均未以一般測試結果代替。正式部署、內容公開與正式瀏覽器驗收尚未執行。

正式部署補記（2026-11-23）：依使用者指示，從前版正式部署 `dpl_FYymiTmB4dY5n391Lc8wwJpujYNv` 的專案副本套入本批十個程式檔。Vercel 候選 `dpl_HPeMfSQWTcdLXivtaz1gHusw5K2F` 建置 READY，候選與正式網域的首頁、遊玩紀錄、規則庫、揪團與公開規則 API 均回 200。正式網域查回新部署 ID，揪團 HTML 含策略程度篩選。公開規則 API 仍回零款。這次部署未寫入正式資料，揪團登入後回填、原生 PDF 與校準缺口仍保留。
## Hegemony 首批補庫（2026-11-23）

範圍為工作流的來源核對與整理稿，沿用英文 v1.2、本機原書與既有 RULE-087／FAQ-001 至 FAQ-003。驗收條件為三條 FAQ 的裁定、角色、時點與例外可逐條回查，整理稿可解析且引用指向同版原書。僅本機草稿，沿用既有人工確認與發布流程。上限一輪、30 分鐘、模型及付費呼叫零；如原書版次不符則停止並保留證據。

結果：更新既有 `docs/knowledge-drafts/hegemony-local-review.md` 四個區塊，保留原編號及待確認狀態。Windows 本機以 PyMuPDF 讀取 40 頁英文 v1.2 變動標示版，SHA-256 為 `0a7bb709a5d2bf8774e5a48446b8f79211e08bb98fa0a0ffd75ef870b895d8b9`。第 16 頁支持公司因調離工人而停運時移除罷工標記。第 35 頁支持未承諾工人可重新指派、一般出售可照常進行、停運時無影響力及財政政策例外。以現有 `parseEditorial` 驗證，214 個區塊、草稿檢查 0 項、本批 3 條 FAQ 均連到 RULE-087 及同版來源。全稿正式發布驗證仍有 148 項，未發布、模型及付費呼叫 0。
人工確認補記：使用者已確認 RULE-087 與 FAQ-001 至 FAQ-003，四筆已更新。重新解析草稿檢查 0 項，整份發布驗證仍有 144 項。既有發布流程須逐章核准，這批仍保存在本機整理稿。
## 領國者基本版全書整理（2026-11-23）

範圍是工作流的既有全書整理稿、逐項核對結果與查閱索引，固定英文規則 v1.2 及既有 40 頁來源。驗收為規則、FAQ 與頁面涵蓋計數可重現、兩項未決案有可查證紀錄、原有人工作業狀態保持一致。單輪 30 分鐘，模型與費用 0，無部署或公開資料寫入。沒有足以裁定的官方補充時保留證據缺口。

交付：[全書查閱索引](../knowledge-drafts/hegemony-review-result.md#全書查閱索引2026-11-23)。以現有 `parseEditorial` 重新讀取，確認 114 條規則、32 則 FAQ、45 個術語、21 筆涵蓋記錄及全部 40 頁。草稿問題 0，四筆既有人工作業確認保留，整份發布仍有 144 項提示。逐項語意核對沿用既有報告，本輪重新查詢兩項已知疑點，無可直接裁定的新官方證據。模型與費用 0，瀏覽器不適用，未發布。
## 領國者首版正式發布（2026-11-23）

使用者已授權依核對稿審核和發布英文 v1.2 基本版。只處理 bgg-321608，使用既有逐章審核、版本比對和公開同步。兩項原書缺口維持明示，禁止推定裁定。驗收為草稿和發布檢查零項、訪客清單與閱讀 API 讀回發布版本、原書連結與複習區可查；記錄管理版本和公開代次。基線為 114 條規則及 32 則 FAQ，前次公開清單零款。上限 30 分鐘、最多兩輪、零模型、無程式部署或其他遊戲寫入；遇版本衝突先停並比對。

正式發布 PASS。候選稿 `tmp/hegemony-first-public.md` 共 214 區塊，草稿與發布檢查皆零。出版商 PDF 與原核對檔 SHA-256 完全相同。正式管理端的 22 個審核群組核准後重讀確認，管理版本 `b0a2758e88c6b30930d917445ab4538a3dda13e0b8ebdb8acd8742aa3f75f6c0`，同步公開代次 1，版本 `32a662319ff070fa2279af2791dcab5ef040b2c7699e91eb8f2a0ac8be0458bd`。登出後匿名清單及稿件重新讀取均 200，114 條規則、32 則 FAQ 與兩處來源不足標示均在。Chrome 正式閱讀頁顯示「正式版」及「開桌前複習」，展開第一條罷工問答可進入 RULE-087 第 35 頁定位，有出版商 PDF 第 35 頁連結。來源實體檔由 HTTP 下載及雜湊核對。存取、操作與重新讀取 PASS，未演練撤回，模型呼叫 0。證據 `tmp/hegemony-public-preflight.json`、`tmp/hegemony-public-release.json`，公開入口 [領國者閱讀頁](https://boardgame-olive.vercel.app/knowledge/bgg-321608/reader)。
## 新增遊戲核心速查（2026-11-24）

依「先增加數量再完整」處理《伯明翰》與《Skymines》。範圍為官方英文原書的 2–4 人基本玩法核心流程、終局與 FAQ，版本標示核心速查第一版，並保留原書中本批未收錄的範圍。驗收為雙方草稿／發布格式、實體頁碼及引用、同版原書連結、匿名公開清單與讀者頁。基線《領國者》已公開，新增遊戲避免替換既有公開版。兩輪、90 分鐘、模型及費用 0，沿用發布與版本比對，不改網站程式。遇來源衝突或既有正式版本停止對該遊戲寫入，比對後才續做。

本批另納入《Spooktacular》2–5 人多人速查。可公開引用的出版商 PDF 預覽為 5,155,567 bytes，與既有本機檔的八頁正規化文字逐頁完全一致；來源名稱保留「預覽」。三稿以現有前端剖析器確認草稿及發布檢查零項；PyMuPDF 正規化全文逐條查得 26 條規則的證據片段及實體頁次。既有正式審核與同步 API 通過，訪客重新讀取三稿均 200，公開代次均為 1。Chrome 顯示共四款可閱讀，實測《伯明翰》展開複習並進入原文定位，第 4 頁連到 Roxley 發布的 PDF；另兩款由公開 API 確認來源連結，未完成瀏覽器逐款開啟原書。未測模型品質及撤回。第一輪《伯明翰》尚未登記，讀管理發布狀態是 404，證據 `tmp/brass-birmingham-unregistered-check.json`；第二輪先守衛公開清單，再建立遊戲，之後沿用正式閘門。各正式結果在 `tmp/*-public-release.json`，本機 `docs/knowledge-drafts/*-core-v1.md` 同步為發布稿。模型與費用 0。

| 遊戲 | 資料 | 公開版本 |
|---|---|---|
| 伯明翰 bgg-224517 | 9 條規則、4 FAQ | `27da6188daa19d3fe046794baefedb5547f20c68f7ab6930802eb0ed60f70c29` |
| Skymines bgg-359438 | 11 條規則、4 FAQ | `c4f4ea6b703a32908f7652b5e4fb8e6ecc8812ddcfc4bd47381343b4f6d713b8` |
| Spooktacular bgg-420931 | 6 條規則、4 FAQ | `207976ca413b66a029dd755ee431b113c0fa14174716f208b795274a173abd78` |

接續同一目標的完整化階段：先補《伯明翰》的逐項建造、資源供應、覆蓋與六類行動；再補《Skymines》的月球面詳細設置與行動門檻，續核對官方 Luna 及戰役模組各自來源；最後補《Spooktacular》的房間鎖定、Killtron 及原書逐項 FAQ。角色板、個別卡牌與不同版次若缺公開可核對素材，保留來源缺口。內容修訂沿既有條目 ID、正式版比對與逐章核准。
### 伯明翰細則增補（2026-11-24）

工作包針對首版快速索引未列的建造、資源和行動邊界。固定 Roxley 同版 PDF 實體第 4–6 頁與公開代次 1；保留既有 ID 和已發布內容。驗收為新條目原文定位、格式檢查和新版匿名讀回。最多兩輪、60 分鐘、零推論與費用；版本衝突停止寫入。

發布及匿名讀回 PASS。公開代次 2 版本 `059adea8c419068ccc7d99f9a4a64a03cc420f0796c7c64db4cca55d53c9e3ec`，共 17 條規則、5 則 FAQ。本機發布稿 `docs/knowledge-drafts/brass-birmingham-rules-v2.md`，現有解析器草稿及發布檢查為零，使用 PyMuPDF 查回 17 條原文證據片段所在頁；逐章核准後重新讀回並登出。報告 `tmp/brass-birmingham-v2-public-release.json`。本次正式瀏覽器的新版閱讀互動未測，首版已有閱讀與原文跳轉證據。零模型派送。接續 Skymines 以英文原書第 12–17 頁為行動細則基線。
### 第二批增量與引用檢查（2026-11-24）

取三款獨立遊戲的現行官方英文基本規則。《璀璨寶石》依 2024 版，《花磚物語》先涵蓋彩色牆面，《卡卡頌》以原書首次遊戲可用的道路、城市及修道院為限。驗收需逐案對照官方 PDF，剖析器無草稿與發布問題，並從公開清單和閱讀 API 重新讀取首版。遇已存在版本停止寫入。兩輪、60 分鐘、無模型／費用。

三款各 4 條規則、2 則 FAQ，公開代次 1，正常公開讀回均 PASS，分別在 `tmp/splendor-public-release.json`、`tmp/azul-public-release.json`、`tmp/carcassonne-public-release.json`。Chrome 正式規則庫顯示 7 款，三款入口皆存在；抽驗《花磚物語》複習問答及原書第 5 頁定位通過。另外兩款閱讀互動未逐頁測試。模型與費用 0。

提速改進為 `scripts/verify-editorial-source.py`，用同一指令讀取六份稿及來源、核對 46 條引文頁次、產生來源雜湊。六個正常對照通過；受控測試錯誤頁超過總頁數與可用頁碼但引文不在該頁各被拒一次。三款的格式剖析各零問題。保留人工語意核對；批次工具不驗語意。發布沿用既有逐章流程，三款獨立作業並行，未量化與串行速度差。下批繼續選有官方 PDF 且版本可固定的獨立遊戲。
### 第三批增量與發布預檢（2026-11-24）

範圍為兩款新遊戲《鐵道任務：歐洲》及《七大奇蹟：對決》的官方英文基本玩法；《機密代號》舊規則連結轉成網站列印稿，先留待取得直接原書。驗收為核心設置、回合、結算及 FAQ 引文通過同一指令的頁次與格式檢查、正式發布後訪客讀回兩款。兩輪、60 分鐘，零模型與費用；已存在的版本不覆蓋。

正式發布及訪客讀回 PASS。《鐵道任務：歐洲》代次 1，5 規則、2 FAQ，證據 `tmp/ttr-public-release.json`。《七大奇蹟：對決》代次 1，4 規則、2 FAQ，證據 `tmp/duel-public-release.json`。Chrome 公開規則庫顯示 9 款，兩款入口可見；《鐵道任務：歐洲》複習問答與 DAYs of Wonder PDF 第 4 頁定位 PASS。《七大奇蹟：對決》原書頁面以匿名 API 和離線原書核對，瀏覽器未逐項測試。

提速改進：批次腳本新增 `--publication`，先查 PDF 頁碼及原文片段，再用同一次指令調用既有 TypeScript 剖析器。兩份正稿 9 條規則通過。相同引文與頁次、全部改為待確認的《七大奇蹟：對決》受控副本，來源階段通過、發布格式回傳 1 並列出六個未確認條目，故新選項能補上前批需另行操作的檢查。未量化節省時間，無模型使用。已找到《情書》的出版商英文 PDF，Blue Orange 與 Kosmos 原書繼續查證。
### 情書首版與公開讀回批次檢查（2026-11-24）

固定 Z-Man 官方英文 21 張版 PDF；交付《情書》2–6 人核心速查及經典變體區別。驗收為引文與格式檢查、正式版本保護、匿名讀回條目與來源。提速範圍為不登入的一次性批次讀回，固定比對版本和條目數；以既有公開版本及錯版對照測試。最多兩輪、45 分鐘，模型與費用 0。

《情書》引文與發布格式 PASS，公開代次 1，5 條規則、2 則 FAQ，訪客重新讀回 PASS。Chrome 從 10 款清單進入《情書》，展開兩人設置，進入官方 PDF 第 3 頁定位。報告 `tmp/love-letter-public-release.json`。批次腳本 `scripts/verify-public-rulebooks.py` 以公開清單及各版本資料為依據。正向對照核對前批兩款後通過，固定錯誤版本以預期的版本差異拒絕。加入《情書》的第一次讀回傳輸逾時，重做唯讀兩款批次通過。腳本無需登入，使用有限並行讀取，尚未量測時間改善。

同批增加《多米諾王國》，原始下載超時未使用，第二次取得完整 28 頁 Blue Orange PDF。只取英文第 2–4 頁的 5×5 標準規則，變體保留原書指引。新增稿件的門檻沿用本包頁碼、格式、公開讀回及初次發布版本保護。

《多米諾王國》正式發布及訪客讀回 PASS，公開代次 1，4 條規則、2 FAQ，報告 `tmp/kingdomino-public-release.json`。Chrome 顯示 11 款，從新入口展開無王冠計分問答並驗證官方 PDF 第 4 頁連結。以批次讀回再次驗證兩款新版本、計數及來源，均通過。下一批已取得 Thames & Kosmos 官方《The Crew: Mission Deep Sea》24 頁 PDF（`tmp/crew-mission-deep-sea-official.pdf`），尚未入庫。

### 深海任務與壽司 Go! 核心版（2026-11-24）

使用兩本出版商英文 PDF 固定版本，檢查來源頁碼、原文及發布格式，保護既有正式版本。正式環境匿名讀回 PASS，兩款皆為公開代次 1，各 5 條規則、2 則 FAQ，公開清單共 13 款。證據見 tmp/crew-mission-deep-sea-public-release.json 與 tmp/sushi-go-public-release.json。深海任務涵蓋 3–5 人核心規則，雙人變體與個別任務未編入。壽司 Go! 採 Gamewright 基本版。模型呼叫 0。

Chrome 顯示兩個公開入口，從壽司 Go! 的兩人布丁問答進入原書定位並核對 Gamewright PDF 第 5 頁連結。深海任務瀏覽器原書定位未抽查。

批次腳本新增 --report GAME=FILE，直接讀取版本及條目數。兩份新報告與舊版情書報告一併匿名讀回 PASS。失敗報告如預期被拒絕。曾誤用情書另一版的遊戲識別碼，驗證指出該版不在公開清單，使用正確的 Z-Man 版識別碼後通過。尚未量測節省時間。

### 拼布對決修訂版（2026-11-24）

固定 Lookout 2025 英文 2 頁 PDF。首輪原文頁次通過，發布格式發現缺少術語段落。補上中立棋後整體通過。工作流程明列短篇核心版從現有範本起手，保留至少一筆可對照術語，避免同樣的格式返工。

公開代次 1，5 條規則及 2 則 FAQ。匿名發布讀回和獨立報告讀回 PASS，清單共 14 款。Chrome 正式閱讀頁展開終點鈕扣問答，答案與 Lookout PDF 第 2 頁連結均可見。證據 tmp/patchwork-public-release.json。模型呼叫 0。

### 齋浦爾基本版（2026-11-24）

固定 Space Cowboys 2019 英文 PDF（8 頁，來源見稿件），逐頁核對與發布格式 PASS。正式發布公開代次 1，4 條規則及 2 則 FAQ。訪客與獨立報告讀回 PASS，公開清單共 15 款。Chrome 展開代幣不足的出售獎勵問答，確認原書第 7 頁連結。證據 tmp/jaipur-public-release.json。模型呼叫 0。

本機發布輔助腳本新增 --manuscript，直接發布已通過檢查的檔案，保留原有暫存檔慣例供舊批使用。齋浦爾已用新參數發布，省去手動複製暫存稿。Dominion 2E 官方 PDF 下載回應 403，Hanabi 官方 PDF 幾乎無文字層，兩份未進入這批發布。

### 禁忌之島基本版（2026-11-24）

Gamewright 官方 2010 英文 PDF 共 8 頁。原文頁碼 PASS；格式首次缺少條件欄，補齊後 PASS。發布代次 1，5 條規則與 2 則 FAQ。匿名讀回及獨立報告讀回 PASS，公開共 16 款。Chrome 展開沙包使用時機問答，確認官方 PDF 第 7 頁連結。證據 tmp/forbidden-island-public-release.json，模型呼叫 0。共通規則已整理，角色能力未逐張整理。

Qwirkle 候選 PDF 回應 403，Take 5 的候選連結回應 404。改由已驗證可讀取的 Gamewright 出版社規則索引查找，取得可擷取文字的禁忌之島原書。這批將下載與文字層檢查明列在起稿之前，尚未量測節省時間。

### Rat-a-Tat Cat 基本版（2026-11-24）

Gamewright Rev2020 多語 PDF 共 2 頁，採第 1 頁英文原書，收錄 4 條規則與 2 則 FAQ。幼兒明牌變體保留原書查閱。公開代次 1，匿名與獨立報告讀回 PASS，清單共 17 款。Chrome 正式版展開敲桌後的回合問答，確認 Gamewright 原書第 1 頁連結。證據 tmp/rat-a-tat-cat-public-release.json，模型呼叫 0。

本機輔助腳本收到 --publish 與 --manuscript 後，會先對這份稿件執行既有來源與格式檢查。真實發布通過。引文故意改成不存在片段的對照稿，在登入前以結束碼 1 被拒絕，獨立訪客查驗確認版本與條目數仍吻合。

### 沉睡皇后基本版（2026-11-24）

固定 Gamewright 2005 英文 2 頁 PDF，採原始 12 位皇后版本。稿件來源和格式檢查 PASS。公開代次 1、5 條規則、2 則 FAQ；匿名讀回與獨立發布報告核對 PASS，公開共 18 款。Chrome 展開玫瑰皇后被騎士搶走的問答，確認官方原書第 2 頁連結。證據 tmp/sleeping-queens-public-release.json，模型呼叫 0。

本機發布輔助腳本把例外的人數範圍移到設定表，新增 2–5 人條目只需填入範圍，成功完成本次發布。延用原有 2–4 人預設。

### Go Nuts for Donuts! 基本版（2026-11-24）

固定 Gamewright 2017 英文原書 8 頁。初稿待整理卡牌章被拒，補入第 5–7 頁的逐頁卡牌能力和計分後，再補範本例外欄，來源及格式 PASS。正式公開代次 1，7 條規則、2 則 FAQ，匿名與獨立報告讀回 PASS，庫存 19 款。Chrome 棄牌堆能力問答能定位到 Gamewright PDF 第 4 頁。證據 tmp/go-nuts-for-donuts-public-release.json。模型呼叫 0。

編輯流程加入起稿先檢查末尾卡牌索引，並說明當索引短時用原書頁次成組整理、保留欄位，可減少最後才發現覆蓋門檻的返工。尚未量測時間。

### Qwixx 基本版（2026-11-24）

Gamewright 兩頁英西文 PDF，採用第 1 頁英文內容。來源與格式 PASS。公開代次 1，4 條規則及 2 則 FAQ。匿名讀回 PASS，公開 20 款。Chrome 展開同時封列問答並確認官方 PDF 第 1 頁連結。模型呼叫 0，單款報告 tmp/qwixx-public-release.json。

本次把相鄰兩批的獨立讀回用單次查驗執行並保存 JSON，減少重複讀取公開清單及手動摘錄。Go Nuts for Donuts! 與 Qwixx 的版本、計數和來源均通過，證據 tmp/public-readback-through-qwixx.json。

### Dragonwood 基本版（2026-11-24）

Gamewright 2015 英文 2 頁原書。來源與格式 PASS，公開代次 1，5 條規則及 2 則 FAQ。匿名與獨立報告讀回 PASS，公開共 21 款。Chrome 展開捕獲門檻問答，核對官方 PDF 第 2 頁連結。龍咒、長短局及簡易設置以原書查閱。證據 tmp/dragonwood-public-release.json，模型呼叫 0。

提速實驗：從同一個出版社索引同時檢查 Slamwich 收藏版與 Dragonwood 的 PDF。兩份 Slamwich 官方 PDF 均無可供網路索引抽取的文字，保留作後續掃描原書候選。這批直接使用已有文字層、且下載後逐頁抽取成功的 Dragonwood，省去起稿後再切換來源。

### 禁忌沙漠基本版（2026-11-24）

Gamewright 2013 英文 8 頁原書，來源與發布格式 PASS。公開代次 1，6 條規則及 2 則 FAQ，涵蓋六名冒險者，個別裝備依牌面。獨立讀回 PASS，公開總數 22。Chrome 展開風暴眼放置零件問答，核對官方 PDF 第 4 頁連結。證據 tmp/forbidden-desert-public-release.json，模型呼叫 0。

批次讀回改按同系列驗證《禁忌之島》及《禁忌沙漠》，用單次清單請求核對兩款的獨立遊戲識別碼、版本、條目數和各自的原書 URL。報告 tmp/forbidden-series-public-readback.json。

### Abandon All Artichokes 基本版（2026-11-24）

Gamewright v2 英文 PDF 共 1 頁。來源與格式 PASS，正式代次 1，6 條規則、2 則 FAQ，包含十種蔬菜牌。匿名及獨立報告讀回 PASS，公開共 23 款。Chrome 展開胡蘿蔔唯一出牌問答，核對官方 PDF 第 1 頁連結。證據 tmp/abandon-all-artichokes-public-release.json，模型呼叫 0。

發布報告新增 source_url，公開讀回腳本在有該欄時核對確切網址，舊報告仍可驗證。錯填另一個 HTTPS PDF 的對照報告以結束碼 1 拒絕；本作新報告及禁忌沙漠舊報告同批讀回 PASS。

### Happy City（2026-11-24）

Gamewright 2021 英文原書五頁。擷取、引文與格式 PASS。正式代次 1，5 條規則及 2 則 FAQ，含家庭、專家和兒童玩法差異，專家卡未逐張編入。匿名與獨立報告讀回 PASS，公開總數 24。Chrome 核對十張上限問答及官方 PDF 第 4 頁連結。證據 tmp/happy-city-public-release.json，模型呼叫 0。

官方 PDF 太大而無法透過網頁工具預覽，直接下載後擷取文字成功。第 3 頁的金額是圖示，局部渲染確認不買建築拿一元。編輯流程已記錄大小限制與圖示的查驗捷徑。

### Trash Pandas 基本版（2026-11-24）

Gamewright 2018 英文原書 2 頁。來源與格式 PASS。公開代次 1，5 條規則、2 則 FAQ，涵蓋六枚標記與八種手牌效果。匿名和獨立報告讀回 PASS，公開共 25 款。Chrome 核對藏牌並列計分問答及官方原書第 1 頁連結。證據 tmp/trash-pandas-public-release.json，模型呼叫 0。

本次依官方原書的標記及手牌索引各自整理，避免在同頁重複說明及圖例之間逐段往返。已補入編輯流程。

### Dragonrealm 基本版（2026-11-24）

Gamewright 2019 V2-A 英文 PDF 5 頁，來源與格式 PASS。公開代次 1，6 條規則及 2 則 FAQ，含小巷替代玩法與地點例外，個別強化依卡面。匿名及獨立讀回 PASS，公開清單共 26 款。Chrome 核對哥布林並列時的問答及官方 PDF 第 4 頁。證據 tmp/dragonrealm-public-release.json，模型呼叫 0。

本批沿用官方 PDF 超過預覽限制時直接下載的做法，沒有額外找鏡像。排版是跨頁合併，檢查及引用均使用實際 PDF 頁碼。將 Dragonwood 與 Dragonrealm 放進同一輪匿名查驗，確認各自的識別碼、版本、條數及原書網址，證據 tmp/dragon-series-public-readback.json。

### Hi Lo Flip 基本版（2026-11-24）

固定 Gamewright 英西文共 6 頁 PDF，以第 1–3 頁英文為準。來源與格式 PASS。公開代次 1，4 條規則、2 則 FAQ。匿名及獨立報告讀回 PASS，公開共 27 款。Chrome 驗證最後一張尾數 2 的問答及官方 PDF 第 2 頁定位。證據 tmp/hi-lo-flip-public-release.json，模型呼叫 0。

抽查問答時，將可及性樹中依題目文字找按鈕、點開及確認答案合併在一次操作，少一次來回，保留來源頁次及目標網址查驗。

### Outfoxed! 基本版（2026-11-24）

固定 Gamewright 2015 版權、2016 排版的一頁英文 PDF。來源與格式 PASS，正式代次 1，4 條規則及 2 則 FAQ。訪客與獨立讀回 PASS，公開共 28 款。Chrome 展開白色線索問答，核對官方 PDF 第 1 頁連結。證據 tmp/outfoxed-public-release.json，模型呼叫 0。

本批把原書內部不一致的「紅色」用語連同同頁明定的綠白對照寫入同一條規則，讓使用者就地核對；未發現可引用的出版社勘誤。遇到同類短篇，可先搜尋關鍵詞全部出現的位置再集中核對，省去分段回查。

### Dweebies 基本版（2026-11-24）

Gamewright 2010 英西文 PDF 共六頁，採英文第 1–3 頁。來源與格式 PASS；公開代次 1，4 規則、2 FAQ，公開共 29 款。Chrome 驗證分裂重連問答與官方 PDF 第 2 頁連結。證據 tmp/dweebies-public-release.json，模型呼叫 0。

匿名驗證可直接傳 --report FILE 並從報告讀遊戲 ID，保留 --report GAME=FILE。Dweebies 自動取 ID 與 Outfoxed! 明示 ID 混合查驗通過。明示錯誤 ID 的反例於網路查詢前以結束碼 2 拒絕。

### Hisss 50 張基本版（2026-11-24）

Gamewright 英文 PDF 一頁，來源與格式 PASS。公開代次 1，4 規則、2 FAQ。匿名及獨立讀回 PASS，清單 30 款。Chrome 核對計分問答與原書第 1 頁連結。證據 tmp/hisss-public-release.json，模型呼叫 0。商品頁標示 2–5 人，但宣傳摘要寫蛇條數；原書終局明定總牌張數，平手才比最長蛇。本次依原書，並把商品頁與原書用途差異納入起稿流程。

### Point Salad 基本版（2026-11-24）

以 AEG 2019 英文原書 8 頁固定版本，來源與格式 PASS。公開代次 1，4 條規則及 2 則 FAQ，個別條件依計分卡。匿名及獨立報告讀回 PASS，公開 31 款。Chrome 展開蔬菜重複計分問答，確認 AEG PDF 第 7 頁連結。證據 tmp/point-salad-public-release.json，模型呼叫 0。

出版社商品頁現行連結的八頁最佳化 PDF 無文字層，同次下載查驗找到同出版社仍提供的 2019 可擷取 PDF，正式稿引用該版，未假設兩份檔案完全一致。

### 收藏優先與 Super Mega Lucky Box（2026-11-24）

正式站 /api/games 顯示 177 筆 Owned，包含基本遊戲與擴充。對照發布前 31 款公開清單，按正規化中英文名初步找到 6 款重疊；名稱初篩不代表實體版本核對。Super Mega Lucky Box 確認在收藏中且尚未入庫。挑選順序已寫入編輯流程。

Gamewright 2021 英文四頁，來源與發布格式 PASS；5 規則、2 FAQ，含單人與雙盒變體。公開代次 1，訪客獨立讀回 PASS，清單 32 款。Chrome 核對兩人月亮 FAQ 與官方第 3 頁連結。證據 tmp/super-mega-lucky-box-public-release.json。模型呼叫 0。

### 矮人礦坑基本版

正式站收藏 API 確認 Saboteur 為 Owned。固定 AMIGO 2024 英文 v1.0 合刊 28 頁，只採第 4–9 頁的基本版。先按頁擷取各頁開頭定位章節，再擷取基本版六頁，省去通讀擴充與賽制。來源與格式 PASS，正式代次 1，5 規則與 2 FAQ。Chrome 核對破壞者接到金礦的問答及官方第 9 頁連結。匿名讀回 PASS，公開 33 款。證據 tmp/saboteur-public-release.json，模型呼叫 0。

### 璀璨寶石雙人對決

正式收藏確認 Splendor Duel 為 Owned。Space Cowboys 2022 英文原書 7 個 PDF 頁。已發布代次 1，5 條規則與 2 FAQ，來源、格式與訪客獨立讀回 PASS。Chrome 核對十枚上限與官方 PDF 第 5 頁。證據 tmp/splendor-duel-public-release.json。提速方式是先用 PDF 第 7 頁的官方速查表列出核對項目，再回正文確認例外。印刷頁碼與 PDF 頁次不同，引用採 PDF 頁次。未收錄擴充。

### Trio 英文版

正式收藏中 Trio 為 Owned，收藏別名 Nana，實體印刷版未確認。正式稿明示 Cocktail Games 英文 v3，兩頁、4 規則及 2 FAQ。原書下載期間並行確認收藏及公開差集，減少連線空等。公開代次 1，獨立讀回 PASS。Chrome 確認組隊換牌問答所連官方 PDF 第 1 頁。證據 tmp/trio-public-release.json。

### Azul Duel 基本版

正式站收藏 API 確認 Owned。Next Move 2025 英文官方 12 頁，公開代次 1，6 規則與 2 FAQ；訪客讀回 PASS。Chrome 核對補列必須先有實體磚，以及官方 PDF 第 8 頁定位。證據 tmp/azul-duel-public-release.json。將原書末頁的雙面計分板條件集中到一則有獨立頁碼的條文，避免分散查找。

### 七大奇蹟第二版

收藏 API 確認 7 Wonders 為 Owned，實體印刷版本未確認。使用 Repos Production 2020 英文第二版，獨立 BGG 316377。5 規則、2 FAQ，正式代次 1，來源、格式及匿名讀回 PASS，共 37 款。Chrome 核對科學 FAQ 與第 8 頁。證據 tmp/7-wonders-public-release.json。以每頁首段定位章節後只擷取需補的尾段，瀏覽器在同一次操作展開 FAQ 並點入已核對的頁次。效果表及擴充待補。

### 妙語說書人新版

收藏確認 Dixit 為 Owned，實體版次未核；採 Libellud 2021 法文新版。公開代次 1，5 規則與 2 FAQ，匿名獨立讀回 PASS。Chrome 驗證全錯誘答計分與原書第 2 頁。證據 tmp/dixit-public-release.json。查找 Avalon 時未取得出版社直鏈，轉用同屬收藏且可核對的 Dixit。以出版社法文版直接查核，省去等待英譯 PDF，保持正式來源。

### 拉密 Classic

收藏確認 Rummikub 為 Owned；實體版未確認。本次採 Lemada 2025 英文 106 牌標準版，未合併 XP 或 Twist。公開 5 規則、2 FAQ，代次 1。來源、格式與獨立訪客讀回 PASS，公開 39 款。Chrome 核對鬼牌當回合重用問答與 PDF 第 3 頁。證據 tmp/rummikub-public-release.json。原書同時列 XP 配件，先以 106 牌範圍核對，避免把兩種人數混進同一條目；本次不需讀取其他版手冊。

### 拉密 Twist

正式收藏 API 確認 Rummikub Twist 為 Owned。Lemada 官方八頁、112 牌版，6 規則、2 FAQ，代次 1。來源及格式 PASS。Chrome 核對雙重鬼牌的三張實體下限及官方第 6 頁。證據 tmp/rummikub-twist-public-release.json，公開共 40 款。沿用 Classic 章節結構，先讀 Twist 的鬼牌差異，再核對共通回合，最後把 Classic 與 Twist 放進同一個訪客驗證命令。

### Forest Shuffle 基本版

正式站收藏確認 Owned，採 Lookout 2026 英文八頁。來源及格式 PASS，正式代次 1，5 規則、2 FAQ。匿名獨立讀回 PASS，公開共 41 款。Chrome 驗證分割牌支付加成及 PDF 第 6 頁。證據 tmp/forest-shuffle-public-release.json。先讀每頁文字摘要，再針對樹苗、分割放置與效果順序擷取第 5 頁全文，降低重複讀取。個別物種和擴充尚未整理。

### Res Arcana 基本版

正式收藏確認 Owned，採 Sand Castle Games 2020-10-03 英文 PDF，共 12 頁。代次 1，5 規則及 2 FAQ，匿名與獨立讀回通過，公開 42 款。Chrome 核對橫置與反應問答、官方第 7 頁連結。證據 tmp/res-arcana-public-release.json。以原書目錄及回合速查定位正文，用術語表核對橫置、反應及過牌例外；個別卡牌說明與選秀變體留待補齊。

### Living Forest 基本版

收藏確認 Owned。官方 Ludonaute 英文 16 頁，正式代次 1，5 規則與 2 FAQ。來源與格式、獨立匿名讀回 PASS，公開 43 款。Chrome 核對第十二枚火與官方第 15 頁連結。證據 tmp/living-forest-public-release.json。

61 MB 官方 PDF 下載期間，用較小的參照檔定位及起稿；官方下載完成後比較正文，發現移除樹的總數及加成行動用語差異，已按官方 PDF 修訂並用官方檔檢驗後發布。另已取得並確認 Forest Shuffle: Exploration 的官方英文 PDF 有文字層。

### Forest Shuffle: Exploration

收藏 API 確認 Owned。Lookout 2025 EN V7 十二頁，六條規則與兩則 FAQ，涵蓋三個模組並保留個別挑戰在卡面。發布代次 1，與基本版合併做獨立匿名驗證，公開共 44 款。Chrome 核對挑戰目標與最低分問答的第 5 頁官方連結。證據 tmp/forest-shuffle-exploration-public-release.json。沿用上一批下載且已確認有文字層的 PDF，省去本批重找來源與下載；依獨立模組標記人數。

### 中土對決

收藏確認 The Lord of the Rings: Duel for Middle-earth 為 Owned。採 Repos Production 2024 英文八頁，代次 1，5 規則、2 FAQ。來源與格式、匿名讀回 PASS，公開 45 款。Chrome 驗證堡壘與衝突問答及 PDF 第 7 頁定位。證據 tmp/middle-earth-duel-public-release.json。本次先用原書終局頁檢查三條立即勝利，再按其三套機制定位章節，免去最後交叉重找；個別聯盟及地標效果依輔助表。

### Canvas 基本版

收藏 API 確認 Canvas 為 Owned。英文參照檔回應 403，改採出版社可下載的 Engames 日文八頁 PDF。正式代次 1，5 規則、2 FAQ，來源、格式與獨立匿名讀回 PASS，公開 46 款。Chrome 核對被遮住圖示及官方第 5 頁。證據 tmp/canvas-public-release.json。以日版雙語章名定位正文，少一次重找英文鏡像；實體印刷版未核對。計分卡細項及擴充待補。

### Bomb Busters 基本版

收藏 API 確認 Owned。Cocktail Games 官方 2024 英文 v1.0 八頁 PDF，5 規則與 2 FAQ。首輪引文未匹配，以同頁實際文字修正後通過。代次 1，獨立匿名讀回 PASS、公開 47 款。Chrome 確認雙牌架問答與 PDF 第 3 頁連結。證據 tmp/bomb-busters-public-release.json。先用原書末頁速查列出五項核心主題，再查正文補雙架、紅牌及裝備例外；任務卡與驚喜盒依實體配件。

### Scythe 多人基本版

收藏 API 確認 Owned。Stonemaier 網站規則頁回應 502，採 Steam 遊戲官方渠道所附 Stonemaier 桌遊原書，2015 版權標記，英文 32 頁。公開代次 1，6 規則與 2 FAQ；來源、格式及獨立讀回 PASS，公開 48 款。Chrome 核對第六星觸發終局及原書第 28 頁。證據 tmp/scythe-public-release.json。以目錄和兩份原書速查定位戰鬥、星及計分例外。個別陣營、單人與後續勘誤另待整理。

### The White Castle 多人基本版

收藏確認 Owned。採 BRDGMZ 託管的 Devir 二十頁英文原書掃描，未取得出版社直鏈。第一份可下載的掃描無文字層，先檢查兩份 PDF 的文字層，採可逐頁擷取的版本；按回合、輪末、計分三處集中定位。5 規則、2 FAQ，代次 1，獨立訪客讀回通過，共 49 款。Chrome 核對城門庭臣不列武士乘數及原書第 14 頁。證據 tmp/white-castle-public-release.json。單人及抹茶擴充待整理。

### The White Castle: Matcha 抹茶擴充

現行收藏匯出確認 Owned、Expansion。採 iello 法文 V1 官方手冊（16 頁），實體印刷版未核對。來源頁碼、稿件檢查與正式代次 1 發布 PASS，收錄 8 規則、2 FAQ。獨立訪客讀回同時核對基本版和擴充，公開共 50 款。Chrome 展開藝伎移動 FAQ，確認原書入口指向官方 PDF 第 7 頁，並以該頁萃取文字驗證內容。證據 tmp/white-castle-matcha-public-release.json。多人集中整理擴充新增與變更，基本規則沿用現有條目；把兩版讀回合併為一次命令。單人納入核心調整，個別圖示查原書。模型呼叫 0。

### Port Royal: Big Box 皇家港大盒版

收藏匯出確認 Owned。Pegasus 直鏈回應 503，採 1jour-1jeu 保存的 Pegasus 英文二十頁原書，未核對實體印次。正式代次 1，6 規則及 2 FAQ。稿件、來源與發布均 PASS。Chrome 訪客展開爆港 FAQ，確認第 5 頁連結，並核對 PDF 擷取正文。獨立讀回證據 tmp/port-royal-big-box-public-release.json。查詢時同時找出版社與可下載原書備援；依文字層標出核心玩法與獨立模組所在頁，再集中查例外。其餘擴充與個別職業細則仍待補。模型呼叫 0。

### Flip 7: With A Vengeance

收藏匯出確認 Owned，對應獨立版 bgg-463441。採 More Than Meeples 託管的 The Op 英文第一版 14 頁手冊，未核對實體印次。正式代次 1，5 規則、2 FAQ；原書與稿件檢查、公開讀回 PASS。Chrome 核對停牌 FAQ 與 PDF 第 10 頁連結。證據 tmp/flip-7-vengeance-public-release.json。這批以收藏人數欄位一次產生規則與問答共用的人數清單，並保留原書超過 18 人使用第二副牌的建議。模型呼叫 0。

### 7 Wonders Duel: Pantheon 眾神殿

收藏匯出確認 Owned。Repos Production 官方英文 16 頁 PDF，未核對實體印次。正式代次 1，6 規則、2 FAQ，來源與稿件檢查、公開讀回 PASS。Chrome 展開大神廟問答並核對原書第 8 頁。證據 tmp/duel-pantheon-public-release.json。按時代與付費例外索引原書，沿用基本版共通流程。合併讀回的舊基本版報告缺少 game 欄位，本次獨立讀回僅驗證擴充。各神祇能力與 Agora 混用細則待補。模型呼叫 0。

### Earth 地球多人基本版

收藏匯出確認 Owned。使用 BGHub 保存的 Inside Up Games 英文十六頁原書，官方產品頁指向 Drive 資料夾，實體印次未核對。正式代次 1，5 規則與 2 FAQ，來源與稿件檢查及訪客讀回 PASS。Chrome 展開終局問答、確認原書第 14 頁，並依正文核對同回合完成順序。證據 tmp/earth-public-release.json。本批先從第 5 頁總覽一次抽出四種行動，再查例外與終局，省去逐頁重寫共同流程。單人及個別牌面待補，模型呼叫 0。

### Carcassonne: Safari 卡卡頌獵遊

收藏匯出確認 Owned。Z-Man Games 官方英文八頁原書，實體印次未核對。正式代次 1，5 規則、2 FAQ；來源與稿件檢查、獨立訪客讀回 PASS。Chrome 驗證巡邏車問答及原書 PDF 第 5 頁連結。證據 tmp/carcassonne-safari-public-release.json。用第 7 頁總結快速核對回合動作，再並列比對完成與未完成的計分差異；板塊圖鑑留作原書參考。模型呼叫 0。

### Clever Cubed

收藏匯出確認 Owned。英文搜尋主要找到非官方譯本，改從 Schmidt Spiele 產品頁直接取得官方德文十二頁原書；未核對實體印次。正式代次 1，6 規則、2 FAQ；來源與稿件檢查、獨立訪客讀回 PASS。Chrome 確認被動玩家可同選一顆骰的問答，以及原書第 4 頁引文。證據 tmp/clever-cubed-public-release.json。本批用章名與骰區名定位德文原書，省去比對非官方英譯；單人模式和五色區納入首發。模型呼叫 0。

### Kanagawa 神奈川

收藏匯出確認 Owned。採 IELLO 官方英文十六頁原書，未核對實體印次。正式代次 1，5 規則、2 FAQ；來源與稿件檢查、獨立訪客讀回 PASS。Chrome 驗證略過文憑後不能補領的問答及 PDF 第 11 頁連結。證據 tmp/kanagawa-public-release.json。直接用出版社 PDF 的逐頁文字核對等待、移筆與文憑的例外；文憑圖鑑保留原書查閱。模型呼叫 0。

### Detective Club 偵探俱樂部

收藏匯出確認 Owned、4–8 人。Blue Orange 2019 官方英文四頁 PDF，實體印次未核對。正式代次 1，5 規則、2 FAQ，來源與稿件檢查、獨立訪客讀回 PASS。Chrome 核對一票計分問答及 PDF 第 4 頁。證據 tmp/detective-club-public-release.json。將同頁的投票與計分整理時一併核對無討論變體，再用同一頁驗證兩則問答，無需另找變體資料。模型呼叫 0。

### Citadels 富饒之城英文修訂版

收藏匯出確認 Owned、2–8 人；實體印次未核對。舊 CDN 憑證失效，備份查到舊規則，改從 Z-Man 現行產品頁擷取下載網址，取得 16 頁修訂版官方 PDF。正式代次 1，5 規則、2 FAQ，稿件、引文與訪客讀回 PASS。Chrome 核對兩人八區域觸發終局、連到第 7 頁。證據 tmp/citadels-public-release.json。先從產品頁抓下載網址，再以低人數門檻與頁數確認版本；避免把同遊戲名的舊規則誤當修訂版。個別角色、特殊區域及自訂組合待補。模型呼叫 0。

### Horizons of Spirit Island

收藏匯出確認 Owned。出版社產品頁的 Dropbox 官方英文 PDF 共 32 頁，PDF 頁次比書內頁碼大一，實體印次未核對。正式代次 1，6 規則、2 FAQ；稿件及來源檢查、訪客獨立讀回 PASS。Chrome 驗證劫掠零傷害反擊問答及到 Dropbox 的 PDF 第 12 頁連結；Dropbox 預覽本身的自動跳頁未驗證。證據 tmp/horizons-public-release.json。本批先確認 PDF 與印刷頁碼偏移，再用目錄切出五階段與單人章，避免以印刷頁碼逐條返工。神靈與個別能力仍可查原書。模型呼叫 0。

### Inis

收藏匯出確認 Owned。採 1jour-1jeu 保存的 Matagot 2016 英文十二頁原書，實體印次未核對。正式代次 1，5 規則、2 FAQ，稿件、來源及獨立訪客讀回 PASS。Chrome 核對集會勝利問答和 PDF 第 10 頁。證據 tmp/inis-public-release.json。從勝利章回查集會與宣稱者時點，再以雙人例外章核對兩段輪抽；個別卡牌與開局配置依原書。模型呼叫 0。

### Beyond the Sun 太陽之外

收藏匯出確認 Owned，2–4 人。出版社直鏈回應 403，採 1jour-1jeu 保存的 Rio Grande Games 英文 26 頁手冊，實體印次未核對。正式代次 1，5 規則及 2 FAQ，稿件、來源及獨立訪客讀回 PASS。Chrome 核對第四枚成就後完整加一輪的問答與 PDF 第 10 頁連結。證據 tmp/beyond-sun-public-release.json。用原書回合摘要定位行動與生產，合併同一頁的必領與終局例外，減少重複翻查。設置和個別科技仍待補。模型呼叫 0。

### Clans of Caledonia 多人基本版

收藏匯出確認 Owned。出版社英文入口為 Drive，另一鏡像回應 403，採 Meepletron 保存的英文十二頁原書。正式代次 1，5 規則、2 FAQ，稿件來源與訪客讀回 PASS。Chrome 驗證當輪牛奶加工問答與原書第 7 頁連結。證據 tmp/clans-public-release.json。先檢查已有的候選原書是否符合收藏，再用原書生產清單同時核對順序、產量與當輪原料例外。單人、家族、港口、開局配置及實體印次待補，模型呼叫 0。

### Casting Shadows

收藏匯出確認 Owned、2–4 人，目錄識別 bgg-359502。英文官方 Wiki 和圖書館英文備份均回應 403，採 Asmodee Italia 官方義大利文二十頁原書。正式代次 1，5 規則、2 FAQ，稿件、來源及獨立訪客讀回 PASS。Chrome 開啟變身生命值問答及第 12 頁來源連結。證據 tmp/casting-shadows-public-release.json。直接使用可擷取的官方在地版，並維持 PDF 頁次與印刷頁碼偏移核對；個別卡、地塊及實體印次待補。模型呼叫 0。

### Ark Nova 方舟動物園

收藏匯出確認 Owned。Capstone 舊 PDF 404，大型英文鏡像中途逾時，改用 Feuerland 2022 官方英文低容量二十頁 PDF。正式代次 1，5 規則、2 FAQ，稿件、來源及訪客讀回 PASS。Chrome 核對休息期終局 FAQ 與原書第 19 頁連結。證據 tmp/ark-nova-public-release.json。此批直接採出版社低容量版，後續優先找此類檔案以節省下載時間；單人、設置、個別能力及實體印次待補。模型呼叫 0。

### Lords of Waterdeep 深水城領主

收藏匯出確認 Owned。採 Wizards of the Coast 官方英文 PDF 13 頁，PDF 內頁為跨頁版面，實體印次未核對。正式代次 1，5 規則、2 FAQ；稿件來源、公開讀回 PASS。Chrome 查港口重新派遣 FAQ 並核對 PDF 第 6 頁連結。證據 tmp/waterdeep-public-release.json。以末頁快速指南核對人數與起始資源，並一次對照跨頁版面與 PDF 頁碼；本批另將發布輔助的條目註冊改為執行前檢查，重試時不會重複插入對應設定。個別牌面與擴充待補。模型呼叫 0。

### Scoundrels of Skullport 深水城領主擴充

收藏匯出確認 Owned、2–6 人。採 Wizards of the Coast 官方 16 頁英文 PDF，實體印次未核對。正式代次 1，5 規則、2 FAQ；稿件、來源及基本版與擴充一起獨立讀回 PASS。Chrome 對照腐化軌耗盡問答及 PDF 第 8 頁。證據 tmp/skullport-public-release.json。沿用基本版派遣與計分框架，兩模組僅整理新增規則與混用條件，並把兩個版本的匿名讀回合併。個別卡牌、領主與建築效果依原書。模型呼叫 0。

### Orléans 奧爾良

收藏匯出確認 Owned，實體印次未核對。dlp games 2023 德英雙語 24 頁手冊。正式代次 1，5 規則與 2 FAQ，來源檢查和獨立訪客讀回 PASS。Chrome 驗證奧爾良城商站例外至原書第 18 頁。證據 tmp/orleans-public-release.json。從出版社遊戲頁擷取基本版連結，先定位英語區段，避免跨語言頁碼誤引。配置圖、場所、事件及擴充可查原書。模型呼叫 0。

### Keyflower

收藏匯出確認 Owned、2–6 人。FoxMind 託管的第三版英文十二頁原書，實體印次未核對。正式代次 1，5 規則、2 FAQ，稿件來源與公開讀回 PASS。Chrome 核對落敗競標工人不得拆分的問答，連到 PDF 第 4 頁。證據 tmp/keyflower-public-release.json。以原書並排速查定位競標和生產的同色限制，再看冬季例外與終局；運輸、升級及圖鑑待補。模型呼叫 0。

### Black Forest 黑森林

收藏匯出確認 Owned。Feuerland 英文十六頁網路版，實體印次未核對。正式代次 1，5 規則與 2 FAQ；稿件、來源、匿名讀回 PASS。Chrome 核對資源輪自動生產問答及原書第 4 頁連結。證據 tmp/black-forest-public-release.json。以原書搜尋輪盤標誌與終局段落，再讀相鄰正文確認付費例外及最後回合，比逐頁瀏覽更快。單人、設置、個別工作與建築待補。模型呼叫 0。

### Le Havre 勒阿弗爾

收藏匯出確認 Owned。採保存的十六頁英文原書，實體印次未核對。正式代次 1，5 規則與 2 FAQ；稿件、來源與匿名讀回 PASS。Chrome 核對最後行動可進占用建築的第 9 頁引文。證據 tmp/le-havre-public-release.json。從終局章的交叉參照一次定位主要行動、貸款及輪末附則，減少重複略讀。短局配置、個別建築待補。模型呼叫 0。

### Distilled 多人基本版

收藏匯出確認 Owned。Paverson 英文原書備份為十三頁跨頁 PDF，實體印次未核對。正式代次 1，5 規則、2 FAQ，稿件、來源與訪客讀回 PASS。Chrome 驗證最後一輪熟成問答連到 PDF 第 8 頁。證據 tmp/distilled-public-release.json。從末頁的四階段速查定位章節，用 PDF 實際跨頁編號核對引文。單人、起始配置、個別配方與牌面待補。模型呼叫 0。

### Agricola 修訂版

收藏匯出確認 Owned。採 Lookout 12 頁官方英文修訂版，實體印次未核對。正式代次 1，5 規則、2 FAQ，稿件、來源和訪客獨立讀回 PASS。Chrome 核對繁殖例外至 PDF 第 9 頁。證據 tmp/agricola-public-release.json。用收成章一次核對輪次、食物及繁殖，再用同頁支援兩則問答。設置、建房、圍欄及個別牌面待補。模型呼叫 0。

### A Feast for Odin 奧丁的盛宴

收藏匯出確認 Owned。採 Feuerland 官方英文第二版 24 頁，實體印次未核對。正式代次 1，6 規則、2 FAQ，稿件來源與訪客獨立讀回 PASS。Chrome 核對宴席扣分問答與 PDF 第 11 頁連結。證據 tmp/odin-public-release.json。以十二階段章節作頁碼索引，集中核對收入、宴席與單人交替規則。配置、島板、個別行動與挪威人擴充待補。模型呼叫 0。

### A Feast for Odin: The Norwegians

收藏匯出確認 Owned。採滑鐵盧大學代管的 Z-Man 六頁英文原書，實體印次未核對。正式代次 1，4 規則、2 FAQ，來源、稿件及基本版與擴充共同讀回 PASS。Chrome 檢查第五欄問答與 PDF 第 4 頁連結。證據 tmp/norwegians-public-release.json。沿用基本版的階段與計分，集中比對設置、第五欄、繁殖和工匠棚。一併讀回兩條目。個別行動與職業勘誤待補。模型呼叫 0。

### Boonlake

收藏匯出確認 Owned。採 1jour-1jeu 保存的 dlp games 英文 24 頁原書。正式代次 1，5 規則、2 FAQ，來源和訪客讀回 PASS。Chrome 核對第四次中期計分問答連到第 13 頁。證據 tmp/boonlake-public-release.json。對照移船章與計分章，只讀與終局觸發相鄰的段落，清楚區分前三次立即結算與第四次等回合齊平。開局、個別行動、單人及實體印次待補。模型呼叫 0。

### Carnegie

收藏匯出確認 Owned。Quined 直連無法連線，採 1jour-1jeu 保存的 Quined 20 頁英文手冊。正式代次 1，5 規則、2 FAQ，稿件來源與訪客讀回 PASS。Chrome 驗證召回員工問答與第 8 頁連結。證據 tmp/carnegie-public-release.json。由每輪四階段定位時間軸與事件，集中用第 8 頁核對收入、捐贈與部門例外。配置、個別部門、單人及實體印次待補。模型呼叫 0。

### Food Chain Magnate

收藏確認 Owned。SplotterCon 託管英文原書，15 頁。正式代次 1，5 規則、2 FAQ；稿件與來源檢查及訪客讀回 PASS。Chrome 核對第二次銀行耗盡問答與 PDF 第 11 頁連結。證據 tmp/fcm-public-release.json。用晚餐章一次查選店與終局，再按 PDF 實際頁次核對引文。開局、工作階段細則、入門局與實體印次待補。模型呼叫 0。

### Food Chain Magnate: The Ketchup Mechanism & Other Ideas

收藏確認 Owned。SplotterCon 託管英文原書，17 頁。正式代次 1，4 規則、2 FAQ；稿件及來源檢查與基本版、擴充訪客讀回 PASS。Chrome 核對番茄醬里程碑第 12 頁連結。證據 tmp/ketchup-public-release.json。沿用基本版晚餐流程，只核對模組改動，兩版合併讀回。未列出的模組、交互作用及實體印次仍待補。模型呼叫 0。

### Grand Austria Hotel

收藏確認 Owned。Lookout 官方英文零售版 PDF，20 頁。正式代次 1，5 規則、2 FAQ，來源與訪客讀回 PASS。Chrome 展開皇帝計分問答並核對 PDF 第 11 頁。證據 tmp/gah-public-release.json。集中查連續三頁核對跳過重擲、皇帝計分順序及終局，避免重複查頁。開局、個別牌面、擴充及實體印次待補。

### Grand Austria Hotel: Let's Waltz!

收藏確認 Owned。Lookout 官方英文 28 頁原書。正式代次 1，5 規則及 2 FAQ，來源與訪客讀回 PASS。Chrome 核對舞廳扣分問答連到 PDF 第 7 頁。證據 tmp/waltz-public-release.json。依原書五模組直接分條，沿用基本版流程並一次讀回兩條目。個別牌面、單人手冊與實體印次待補。

### Age of Innovation 創新時代

收藏確認 Owned。Feuerland 英文直鏈回應 404，採 BoardGamesBot 保存的 61 頁英文 PDF。正式代次 1，4 規則、2 FAQ；來源、稿件及訪客獨立讀回 PASS。Chrome 驗證大學建城問答至 PDF 第 17 頁。證據 tmp/aoi-public-release.json。此 PDF 重排後頁數不同，直接用 PDF 物理頁碼索引，避免把書內頁碼當網站跳頁。配置、個別行動、派系與實體印次仍待補。

### Lorenzo il Magnifico

收藏確認 Owned。CMON 官方英文原書十二頁。正式代次 1，4 規則、2 FAQ，來源與獨立訪客讀回 PASS。Chrome 核對教廷報告問答及第 10 頁連結。證據 tmp/lorenzo-public-release.json。先讀第 4 頁的回合摘要，再用第 7、10、11 頁核對費用、信仰及排名例外。初始配置、詳細行動、進階規則與實體印次待補。

### Bitoku

收藏確認 Owned。Devir 英文 32 頁原書備份。正式代次 1，4 規則、2 FAQ，來源、稿件與獨立訪客讀回 PASS。Chrome 核對六點骰渡河問答與 PDF 第 10 頁。證據 tmp/bitoku-public-release.json。用夏季四種行動作索引，再直讀渡河、秋季順位與終局。開局、春冬、個別行動、單人及實體印次待補。

### Bitoku: Resutoran

收藏確認 Owned。IELLO 官方法文八頁原書。正式代次 1，4 規則、2 FAQ，基本版與擴充讀回 PASS。Chrome 核對祭典抽牌與 PDF 第 8 頁連結。證據 tmp/resutoran-public-release.json。排除商品型錄和第三方重排稿後使用發行商手冊，按三個菜單索引並合併讀回。個別牌面及實體印次待補。

### Escape Plan

收藏確認 Owned。Skellig 託管英文二十四頁手冊。正式代次 1，4 規則與 2 FAQ，來源及訪客讀回 PASS。Chrome 核對逃出資格及 PDF 第 21 頁連結。證據 tmp/escape-plan-public-release.json。用第 21 頁同時核對兩種費用、逃出資格及終局排名。單人、雙人中立角色、完整設置與實體印次待補。

### Evenfall

收藏確認 Owned。dlp games 官方英文 V13 原書二十頁。正式代次 1，5 規則與 2 FAQ，來源、稿件和獨立訪客讀回 PASS，公開目錄 87 款。Chrome 展開外圈計分問答，開啟引用頁並核對 PDF 第 7 頁連結。證據 tmp/evenfall-public-release.json。先擷取全文定位，再一次渲染缺少文字層的第 12–14 頁，逐頁核對戰鬥、重置與終局。設置、詳細行動、氏族、單人及實體印次待補。

### Intarsia

收藏確認 Owned，發布前以 BGG ID 核對公開目錄未收錄。英文 A 面，正式代次 1，4 規則與 2 FAQ，稿件與獨立訪客讀回 PASS。Chrome 確認保留手牌問答標示第 9 頁並可開啟來源頁，來源頁只顯示原書入口，直接跳第 9 頁未通過。證據 tmp/intarsia-public-release.json。設置、詳細建造、B 面與實體印次待補。來源下載先驗證 PDF 頁數與文字量，排除回傳驗證頁的 Men-Nefer 來源後續行，避免把搜尋快取當作可讀原書。

### Kanban EV

收藏確認 Owned，發布前按 BGG ID 查無公開版本。Skellig 託管英文 v10，24 頁。正式代次 1，4 規則、2 FAQ，稿件與訪客獨立讀回 PASS。Chrome 展開會議跳過問答，確認第 20 頁入口連到官方版本 PDF 的頁碼。證據 tmp/kanban-ev-public-release.json。發行商商品頁回傳 429 後，改用發行商 Skellig 的規則站，並以 PDF 實頁標記定位第 7–8 與 20–21 頁。詳細部門、Sandra 評核、終局計分表、單人與實體印次待補。

### Lisboa

收藏確認 Owned，公開目錄未見該 BGG ID。正式代次 1，5 規則、2 FAQ，來源、稿件與訪客讀回 PASS。Chrome 核對最終回合問答與第 22 頁連結。證據 tmp/lisboa-public-release.json。Skellig 英文連結 404，採用 TLAMA Games 託管的 24 頁原書，核對版權頁後標記 2017 年英文版。利用原書目錄及第 8 頁摘要快速定位第 9、22、23 頁細節。開局、細部行動、逐項計分、單人及實體印次待補。

### Maracaibo

收藏確認 Owned，公開目錄未見該 BGG ID。Games Up 官網英文手冊 24 頁。正式代次 1，4 規則、2 FAQ，稿件及獨立訪客讀回 PASS。Chrome 核對 21b 和 22 的終局差異及第 10 頁連結。證據 tmp/maracaibo-public-release.json。舊 Capstone 網址 404，第三方下載回傳網頁列印文件。改從發行商產品頁讀取現行下載連結，核對封面、頁數與內容後使用。戰役、詳細行動、完整計分、單人與實體印次待補。

### Gùgōng

收藏確認 Owned，發布前以 BGG ID 查無公開版本。Game Brewer 英文零售原書 20 頁，由 1jour-1jeu 託管。正式代次 1，4 規則、2 FAQ，稿件與獨立訪客讀回 PASS。Chrome 展開終局入宮資格問答並確認原書第 14 頁連結。證據 tmp/gugong-public-release.json。利用第 4 頁流程索引，集中核對第 5 頁交換例外及第 14 頁夜間與計分的不同時點。詳細設置、地點、夜晚船隻、單人和實體印次待補。

### Dominant Species

收藏確認 Owned，按 BGG ID 查無前版。GMT 2012 年英文第三次印刷 20 頁。正式代次 1，5 規則、2 FAQ，稿件及獨立訪客讀回 PASS。Chrome 核對冰河期問答及第 20 頁來源連結。證據 tmp/dominant-species-public-release.json。依原書第 7、16 頁對照支配權及地塊計分的不同條件，同時用第 20 頁完成重置、終局及平手核對。設置、逐項行動、卡片、實體印次待補。

### Dwellings of Eldervale

收藏確認 Owned，公開目錄未見 BGG 271055。Breaking Games 英文第二版 24 頁，零售商連結指向 Dropbox 檔案。完成稿件 4 規則及 2 FAQ，對照渲染的原書第 9、10、19 頁。第二版 PDF 無文字層，逐頁原文比對門檻 FAIL，稿件格式檢查通過。暫緩發布，待有可驗證文字層或受支援的 OCR 流程。證據 tmp/dwellings-preflight.txt。進件先檢查文字層，對純圖檔只渲染相關頁面，保留可複核的草稿與原書。

後續發布 PASS。原始 PDF 使用 Windows PowerShell 的 en-US OCR，2.8 倍渲染第 9、10、19 頁，建立本機驗證副本，原本四條引文和正式稿格式核對全通過；原始 PDF 與驗證副本雜湊各自保留。公開仍引用原始 PDF。正式代次 1，4 規則、2 FAQ，獨立訪客讀回 PASS。Chrome 展開終局問答並確認原書第 19 頁網址。證據 tmp/dwellings-public-release.json。較低解析度 OCR 有三條比對失敗，放大原頁後修正，未改動引用文字。

### La Granja: Deluxe Master Set

收藏確認 Owned，以 BGG 341945 核對未上架。Board&Dice 英文基本規則 28 頁，正式代次 1，4 規則、2 FAQ，出版預檢及獨立訪客讀回 PASS。Chrome 核對剩餘收入骰問答及第 18 頁 PDF 連結。證據 tmp/lagranja-public-release.json。直接從發行商資源頁辨識基本規則 PDF，與另冊的模組和單人規則確認版別，並以頁碼索引快速核對第 12、18、19、25 頁。詳細設置、運輸、市場、模組、單人及實體印次待補。

### Inferno

收藏確認 Owned，發布前 BGG 393165 未上架。Red Mojo 官方英文玩家輔助 4 頁，正式代次 1，4 規則、2 FAQ，預檢及獨立訪客讀回 PASS。Chrome 核對但丁終局問答與第 3 頁連結。證據 tmp/inferno-public-release.json。Formosa Tea 英文鏡像 403，先切換到可直接核對的官方玩家輔助，正文標記來源範圍。Inferno 完整手冊、設置、地獄移動細節、個別卡牌及實體印次待補。Formosa Tea 待可下載並確認版本的手冊。

### Clinic: Deluxe Edition

收藏確認 Owned，發布前 BGG 272739 未上架。AVStudioGames 官方英文版 13 個 PDF 頁，採 PDF 實頁而非跨頁內印頁碼。正式代次 1，4 規則、2 FAQ，稿件預檢及獨立訪客讀回 PASS。Chrome 核對預先收治區扣分問答指向原書 PDF 第 10 頁。證據 tmp/clinic-public-release.json。官方大檔首次下載逾時，續傳後完成，避免重抓已下載的部分。Agra 官方連線失敗，保留為後續候選。詳細設置、營運、單人、擴充及實體印次待補。

### Clinic: Deluxe Edition – 4th Extension

收藏確認 Owned，按 BGG 320003 查無前版。以已公開基本版確認對應作品，直接從發行商對應產品找兩頁擴充手冊，核對單人設置與三個模組再發布。正式代次 1，4 規則、2 FAQ，預檢與獨立訪客讀回 PASS。Chrome 核對鍋爐房花園費用問答及 PDF 第 2 頁連結。證據 tmp/clinic4-public-release.json。其他擴充及實體印次待補。

### Clinic: Deluxe Edition – 69th Pink Extension

收藏確認 Owned，BGG 419073 未上架。AVStudioGames 英文 09 八頁，正式代次 1，4 規則、2 FAQ，出版預檢及獨立訪客讀回 PASS。Chrome 核對重抽模組卡問答與第 5 頁連結。證據 tmp/clinic-pink-public-release.json。先按 BGG ID 配對 Pink 和 Blue，再選同色英文 09 文件，直接以模組標題定位相關章節。其他模組、完整管理流程、單人目標及實體印次待補。

### Clinic: Deluxe Edition – 69th Blue Extension

收藏確認 Owned，BGG 419071 未上架。AVStudioGames 英文 09 八頁，正式代次 1、4 規則、2 FAQ，預檢與獨立訪客讀回 PASS。Chrome 展開冷凍艙費用問答並核對 PDF 第 6 頁連結。證據 tmp/clinic-blue-public-release.json。沿用 Pink 的發行商目錄和版次辨識方式，下載逾時後續傳，完成後才擷取正文。其他模組、完整冷凍計分、實體印次待補。

### Clinic: Deluxe Edition – 6th Extension

收藏確認 Owned，BGG 400184 未上架。AVStudioGames 英文 Final 01 八頁，正式代次 1，4 規則、2 FAQ，預檢和獨立訪客讀回 PASS。Chrome 核對手術室快速治療例外及第 5 頁連結。證據 tmp/clinic6-public-release.json。下載直接啟用續傳並以成功結束作為擷取前提；先用模組標題定位再核對移動、治療與供應限制。其他模組、逐級治療細節和實體印次待補。

### Clinic: Deluxe Edition – 5th Extension

收藏確認 Owned，BGG 347869 未上架。AVStudioGames 英文四頁，正式代次 1，4 規則、2 FAQ。初次預檢發現大項分類無效，修正後預檢及獨立訪客讀回 PASS。Chrome 核對他人回合可建雙格板塊的第 2 頁連結。證據 tmp/clinic5-public-release.json。沿用發行商與遊戲 ID 配對，集中讀取兩個核心章節，後續稿件使用現行分類。其餘雙格元件及實體印次待補。

### Clinic: Deluxe Edition – Biohazard

收藏確認 Owned，BGG 370556 上架前無公開稿。官方英文兩頁，正式代次 1，4 規則、2 FAQ，預檢及獨立訪客讀回 PASS。Chrome 核對 A 面二十五人氣問答與 PDF 第 2 頁連結。證據 tmp/clinic-bh-public-release.json。把基本版員工和擴充清潔工對照與 A/B 面門檻合併核查，並沿用已驗證分類，首輪稿件通過。注射器自訂用途與實體印次待核。

### Clinic: Deluxe Edition – The Extension

收藏確認 Owned，BGG 279547 未上架。AVStudioGames 英文 v12，7 個 PDF 實頁。正式代次 1、4 規則、2 FAQ，預檢及訪客獨立讀回 PASS。Chrome 核對輸送帶跨棟問答和 PDF 第 3 頁連結。證據 tmp/clinic1-public-release.json。以 Biohazard 已核對的清潔工依賴直接定位本擴充的雇用與維護，減少全書搜尋。其他模組與實體印次待補。

### Clinic: Deluxe Edition – 2nd Extension

收藏確認 Owned，BGG 330565 無公開前版。Gamers HQ 託管英文原書 12 頁。正式代次 1、4 規則、2 FAQ，預檢與獨立訪客讀回 PASS；Chrome 已核對擔架隊耗時問答與 PDF 第 2 頁連結。證據 tmp/clinic2-public-release.json。搜尋用擴充全名與 PDF 格式直接找原檔，排除合集通用連結；集中核對雇用、移動、第七輪與新預約。詳細模組、回程、設置表及實體印次待補。

### Clinic: Deluxe Edition – 3rd Extension

收藏確認 Owned，BGG 330566 無公開前版。Gamers HQ 託管英文原書 12 頁。正式代次 1，4 規則、2 FAQ，預檢及獨立訪客讀回 PASS。Chrome 核對都市設計混用問答與第 11 頁連結。證據 tmp/clinic3-public-release.json。沿用第二擴充已知的手冊託管來源，並把第一擴充都市設計作為交叉索引；其他模組、完整直升機流程和實體印次待補。

### Clinic: Deluxe Edition – Campaign Book

確認收藏 Owned，公開目錄仍 106 筆且未收錄 BGG 330567。兩個 PDF 下載入口回 403，Capstone 產品頁請求回 429。網路索引可讀取 Spiele-Offensive 九頁 PDF，封面明示 DRAFT。已在 docs/knowledge-drafts/clinic-campaign-draft-notes.md 保存三模式、主題順序與獨立劇本例外的頁碼索引。提前核對封面版本，避免在草案上完成後重做。零售定稿引文檢查與發布未執行。

### Hegemony: Crisis & Control

收藏確認 Owned，BGG 374250 無公開前版，基本版已上架。官方英文 v1.2，16 頁。正式代次 1，4 規則、2 FAQ，預檢及獨立訪客讀回 PASS。Chrome 核對政策解鎖及 PDF 第 14 頁連結。證據 tmp/crisis-public-release.json。先檢查封面、擴充 ID 與版次；Alias 下載為 Junior 手冊，因此轉用本擴充官方定稿，集中索引第 3、14、16 頁。角色自動玩家細則、進階模式、替代事件及實體印次待補。

### Lifeboat

收藏確認 Owned，BGG 4174 無公開前版。採滑鐵盧大學網域託管、標示 Jeff Siadek 2001 的兩頁早期英文規則。正式代次 1，4 規則、2 FAQ，預檢及獨立訪客讀回 PASS。Chrome 核對第四鳥問答與 PDF 第 2 頁連結。證據 tmp/lifeboat-public-release.json。近 492 MB 豪華版下載逾時；改找可驗證的早期基本規則並明示版本。詳細打鬥、角色與卡牌例外、後續版及實體印次待核。

### Gloomhaven: Jaws of the Lion

收藏確認 Owned，BGG 291457 未見公開前版。Cephalofair 英文 Learn to Play 32 頁，1jour-1jeu 託管。正式代次 1，4 規則、2 FAQ，預檢與獨立訪客讀回 PASS。Chrome 核對劇本結束問答指向 PDF 第 12 頁。證據 tmp/jaws-public-release.json。依教學目錄按先攻、劇本結算及長休分別定位，並標註長休須先解鎖。怪物焦點、角色成長、戰役及實體印次待補。

### Darwin's Journey

收藏確認 Owned，BGG 322289 未見公開前版。Thundergryph Games 官方英文 36 頁。正式代次 1、4 規則、2 FAQ，預檢及獨立訪客讀回 PASS。Chrome 核對信封並列問答及 PDF 第 23 頁連結。證據 tmp/darwin-public-release.json。以手冊可搜尋頁碼定位放置費、並列及終局，不必逐頁來回翻找；設置、詳細行動、單人、逐項計分及實體印次待補。

### Great Western Trail

收藏確認 Owned，BGG 193738 未見公開前版。採 2016 初版英文手冊 16 頁，1jour-1jeu 託管。正式代次 1，4 規則、2 FAQ，預檢及獨立訪客讀回 PASS。Chrome 核對終局回合問答與 PDF 第 15 頁連結。證據 tmp/gwt-public-release.json。以 BGG 編號限定初版搜尋，再集中查第 6、8、15、16 頁，減少與第二版混用。完整設置、各地點、交付與逐項計分、實體印次待補。

### Great Western Trail: Rails to the North

收藏確認 Owned，BGG 236677 未上架，對應初版基本遊戲 BGG 193738。2018 英文手冊 12 頁，1jour-1jeu 託管。正式代次 1，4 規則、2 FAQ，預檢與獨立訪客讀回 PASS。Chrome 核對轉轍器直連及第 5 頁連結。證據 tmp/rails-public-release.json。先對照基本版 BGG 編號與擴充 PDF 版權年份，再從第 5–7 頁集中核對新增支線及交付規則。詳盡設置、交換標記、逐項計分及實體印次待補。

### Inventions: Evolution of Ideas

收藏確認 Owned，公開前檢查 BGG 347305。Gamers HQ 託管 28 頁英文手冊。正式代次 1，4 規則、2 FAQ，預檢及獨立訪客讀回 PASS。Chrome 核對私人目標計分及 PDF 第 23 頁連結。證據 tmp/inventions-public-release.json。以手冊頁尾的終局摘要交叉定位正文章節，並隔離雙人 Chronos 特例。完整設置、逐項行動、單雙人規則、實體印次待補。

### Die Kutschfahrt zur Teufelsburg

收藏確認 Owned，三至十人對應 BGG 168839。德文手冊 23 個 PDF 實頁，正式代次 1，4 規則、2 FAQ。預檢及獨立訪客讀回 PASS，Chrome 核對宣告錯誤及 PDF 第 6 頁連結。證據 tmp/kutsch-public-release.json。以收藏人數及手冊元件確認版本，按 PDF 實頁定位第 4–6 頁。完整攻擊、設置、特殊牌及實體印次待補。

### Ra

收藏確認 Owned，BGG 12 無公開前版。Meepletron 託管八頁 2025 英文手冊。正式代次 1，4 規則、2 FAQ，預檢及獨立訪客讀回 PASS。Chrome 核對時代即時計分問答及 PDF 第 5 頁連結。證據 tmp/ra-public-release.json。比對兩份規則的元件和版權行後採標記 2025 的版本，並用第 8 頁速查表核對三類拍賣的全員跳過例外。詳盡設置、拍賣程序、其餘計分及使用者實體印次待核。

### 現行 116 款原書對照

部署 dpl_9T1vpnsTz3c4D9sao16dwo7c61GP。驗收：現行版本與 PDF 指紋一致，玩家可打開對應頁、縮放、返回，無頁碼時不猜圖。116 款共 630 張原頁，63 款另有 122 張根據引用定位的局部圖，未逐張人工判讀局部圖意。946 則正式條目及 72 則補充 FAQ 有來源定位，另 7 則未配圖。正式站 Chromium 390/1440 像素交錯抽查，每款一則，116/116 PASS（載入、圖檔版本路徑、選頁、150% 放大、PDF 連結來源網域、關閉）。證據 tmp/all-picture-live-results.json。374 單元、24 fixture E2E、4 PDF、4 properties 及隔離整合 smoke PASS。check:knowledge-quality FAIL：來源稿已變更，80 題題庫紀錄待核對，本次未評估模型答案。

### 2026-11-27 公開規則自動產生原書頁圖

正式部署 dpl_HDCKigc1EBJ79Nz2PTRk86EPZkCt，私有發布服務已更新。桌面 Chromium 實測管理登入、選來源、損壞 PDF 失敗、換正確 PDF 重送、兩個獨立 FastAPI / SQLite 庫同步、訪客開啟第二頁 PNG 與 PDF 頁碼連結，PASS（tmp/auto-pages-browser2.log）。後端測試另驗證兩代不同原件、過時版本無法讀圖、錯誤雜湊遭拒。正式站使用 Ra 現有核對原件測試分段上傳與私有服務產圖，匯出三張，未重發既有公開版（tmp/auto-pages-production.log）。374 單元、24 fixture E2E、4 真实整合 E2E、4 PDF、4 properties、後端發布模組 7 測試、lint、隔離 HTTP smoke、正式 build PASS。首輪同時啟動共用 3027/8027 的兩組服務撞埠，分開重跑通過；首次全量單元測試曾有一個對局並行測試回傳 409，單檔與全量重跑通過。既有 80 題題庫品質檢查仍提示來源版本不一致，未評估答案品質。自動產物為引用整頁，人工精選裁圖可並存。
2026-11-27　SETI: Space Agencies（BGG 445048），已核對 Owned 與 CGE 2025 英文 8 頁手冊。第一代正式版 8 則核心規則、2 則 FAQ、6 張原頁。訪客手機 Chromium 開啟掃描規則、載入原頁及 PDF 第 8 頁連結 PASS。證據 tmp/seti-space-agencies-public-release.json。擴充內個別外星物種另附規則卡。收藏盤點 177 筆，原有 91 筆按名稱或版本別名配對，發布後仍有 85 筆待逐款核實。
2026-11-27　Terraforming Mars: Venus Next（收藏名稱「殖民火星-金星」，BGG 231965）已上線第一代，6 規則、2 FAQ、2 張原頁。FryxGames 英文手冊共 4 頁；玩家端手機實測政府改造條文、原圖與第 3 頁 PDF 連結 PASS。見 tmp/venus-next-public-release.json。
2026-11-27　Terraforming Mars（殖民火星本體，BGG 167791）第一代，9 條核心規則、3 FAQ、7 張原書頁圖。16 頁 FryxGames 英文手冊預檢及訪客讀回 PASS。手機 Chromium 開啟 RULE-008 最後世代、放大圖片、PDF 第 12 頁連結 PASS。證據 tmp/terraforming-mars-public-release.json。
2026-11-27　Terraforming Mars: Turmoil（殖民火星-動盪，BGG 273473）第一代，10 條核心規則、3 FAQ、6 張原書頁圖。FryxGames 官方英文手冊 8 頁。手機訪客開啟 RULE-006、放大頁圖、核對來源 PDF 第 7 頁連結 PASS。證據 tmp/turmoil-public-release.json。
2026-11-27　The Resistance: Avalon（BGG 128882）第一代 7 條核心規則、3 FAQ、7 張原頁。八頁英文手冊為掃描版，逐頁 OCR 用於引文預檢，發布使用原始 PDF。手機訪客開啟 RULE-004 放大原圖與核對 PDF 第 5 頁連結 PASS。見 tmp/avalon-public-release.json。
2026-11-27　Unlock! 收藏五盒 Escape（213460）、Mystery（228867）、Secret（239307）、Heroic（266121）、Legendary（330084）逐盒核對來源，每盒第一代正式版 6 則通則、2 FAQ。Heroic 與 Legendary 採 Asmodee 託管的原書；其餘採 1jour-1jeu 託管的版本。Escape 採 16 頁手冊，保留其不同機器規則。所有發布及獨立訪客讀回 PASS；390px Chromium 檢查 Escape 終局第 11 頁，其餘四盒機器第 5 頁，原圖載入與原 PDF 頁碼連結 PASS。證據 tmp/unlock-*-public-release.json。
2026-11-27　推理事件簿 1400／1900／2400（BGG 300300／302098／302312）各 6 條規則、2 FAQ。1400 原廠檔超過 50 MB，核對引頁後改用八頁英文手冊鏡像，第一代發布。1900／2400 第一代官方附件 URL 缺少頁碼跳轉，第二代改用逐頁比對的 PDF 鏡像。手機 Chromium 驗證各盒 RULE-003 的原圖、PDF 第 5／4／7 頁連結 PASS。證據 tmp/coc-{1400,1900,2400}-public-release.json。Chronicles of Time 擴充僅核對官方劇本所需本體，尚缺可引用原件，未發布。
2026-11-27　Party Alias（BGG 43530）第一代 6 條核心規則、2 FAQ、2 張原頁。來源為 Tactic 02677 英文轉盤版；手機訪客開啟 RULE-004 放大原圖與 PDF 第 2 頁連結 PASS。證據 tmp/party-alias-public-release.json。另查 Alias: Travel（BGG 229624），目前找到的英文 PDF 01789 是 Junior 版本，不能作為原版旅行盒依據，未發布。
2026-11-27　Twice as Clever!（雙倍聰明，BGG 269210）第一代，9 條規則、3 FAQ、7 張原頁。Schmidt Spiele 英文手冊 88234，共 8 頁。手機訪客開啟銀骰規則、放大原圖與核對 PDF 第 4 頁連結 PASS。證據 tmp/twice-clever-public-release.json。

### Guess Club 繁中說明書
正式站 bgg-234452 generation 1，版本 188f314b3b189301067a293a99c29844837ead475c217fa939f08f8e9d80d9c6。4 頁來源，7 條規則、3 題 FAQ，逐頁引文與正式發布後讀回 PASS。390×844 匿名 Chromium 開啟 RULE-004、放大原書圖並確認圖片已載入 PASS。來源 PDF 頁碼連結 FAIL：Google 文件 export URL 提供完整 PDF，但正式站未附加 #page=3。保留 tmp/check-guess-club.mjs 回歸案例。庫存依前次盤點加此筆為 107/177。
後續核驗：本機辨識 Google Docs PDF 匯出 URL 並附頁碼，editorial-reader 與 properties 共 9 個測試 PASS，verify:pdf 隔離桌機／手機既有案例 4 PASS。實際 Google 匯出端回應 Content-Disposition: attachment，瀏覽器可能直接下載；附頁碼不代表原生檢視器已跳頁。正式站仍未驗證修復。
下一款 Torres（塔）：本地 tmp/torres.pdf 已開啟，為 HUCH! 多語規則書共 36 頁，英文章節在實體 PDF 第 11–18 頁，來源 https://www.spielezar.ch/modules/genzo_zar/views/pdf/spielregeln-torres.pdf 。尚未發布。
Torres（塔，BGG 88）HUCH! 2017，正式版 d23c404ef559cea3e4333f097ab906a68a634157386b8d573d018afd598fa7fe。11 條規則、3 FAQ；PDF 第 12–18 頁逐條核對，正式讀回 PASS。390×844 匿名 Chromium 開啟 RULE-004、放大原書圖、核對來源連結第 14 頁 PASS。證據 tmp/torres-result.log、tmp/check-torres.mjs。依累計盤點 108/177。
沉睡的神祇：地城（BGG 287670）正式版 0b0009270a6ab6563eb48a092f6b7f2ecfa1a81727175af4fb7c107ab7e9451c。DV Games 義文 4 頁規則節錄；7 條規則、3 FAQ。逐頁引文、發布讀回 PASS；390×844 匿名 Chromium 開啟 RULE-007、放大原書圖、核對 PDF 第 4 頁連結 PASS。證據 tmp/sg-dungeons-result.log 及 tmp/check-sg-dungeons.mjs。累計 109/177。
沉睡的神祇：潮汐（BGG 283766）正式版 61f606afa8cc368f48102d6d8ddae5696d1e3c6dabf13045fc0260afcb8563da。義大利文 7 頁 PDF，依實體 PDF 頁序校正引文後，9 條規則、3 FAQ 發布並讀回 PASS；390×844 匿名 Chromium 開啟 RULE-007、放大原書圖、核對第 6 頁來源連結 PASS。證據 tmp/sg-tides-result.log、tmp/check-sg-tides.mjs。累計 110/177。
沉睡的神祇基本版（BGG 255984）正式版 c143cff3980088052e40f07766ca0b22e0f18d9d590abe2bbc771e4cfdb5d25e。Red Raven Games 英文規則書 40 頁，11 條規則與 3 FAQ。逐頁引文與發布後讀回 PASS。390×844 匿名 Chromium 開啟 RULE-009、放大原書圖、核對第 23 頁 PDF 連結 PASS。證據 tmp/sg-base-result.log、tmp/check-sg-base.mjs。累計 111/177。
Power Grid（BGG 2651）來源核對：出版社將首版 RIO240 與 Recharged RIO559 分列。首版官方 PDF https://www.riograndegames.com/wp-content/uploads/2022/11/PowerGrid.pdf 可由網頁索引讀到 8 頁，著作權標示 2004、2010。已核對實體第 3 頁回合與拍賣、第 7 頁人數表；首版兩人終局門檻為 21 城，不能沿用 Recharged 的 18 城。直接下載官方檔與 Tesera 舊版鏡像均回 HTTP 403。原檔頁圖與發布驗證未執行，尚未上架。
靈跡島（Spirit Island）來源預檢 PASS：tmp/spirit-island.pdf 已從 https://cdn.meepletron.com/rulebooks/spirit-island/spirit_island-rulebook.pdf 取得，PyMuPDF 成功讀取 32 頁；館藏名稱已核對。實體第 8 頁列回合順序與同階段協作，第 12 頁列恐懼等級勝利與三種落敗條件。Branch & Claw 的 S3 來源下載未成功。基本版尚未發布。
靈跡島（BGG 162886）正式版 4d20394e45c2b9b7a332d7b2c6234589401e8a940f93009310b1d59cda0f6e3f，9 條規則與 3 FAQ。32 頁英文規則書，逐頁引用驗證與發布讀回 PASS。390×844 匿名 Chromium 開啟 RULE-003、放大原書圖並核對第 9 頁 PDF 連結 PASS。證據 tmp/spirit-island-result.log、tmp/check-spirit-island.mjs。累計 112/177。
靈跡島：利爪（BGG 193065）6 規則、2 FAQ，官方 Dropbox 23.09 原檔 51,192,422 bytes，逐頁引用 PASS。管理版候選 086ab1245e816880523f25754c4a94e826f3b4aff8fe47571256683bf39ef8f7 已寫入，公開基線 0；發布在 PDF 50 MB 門檻失敗。tmp/branch-claw-300dpi.pdf 為 49,472,714 bytes，24 頁文字及尺寸與原檔一致，引用 PASS；待核對頁圖並用指定候選和代次續行。證據 tmp/branch-claw-result.log。
靈跡島：利爪續行完成。沿用已核准管理版，公開代次由 0 至 1，正式版 91d05dcd74d54b23b2c1031181167c02c79af6030a2afd434a514e60710b324d，公開讀回 6 規則、2 FAQ PASS。匿名 Chromium 390×844 開啟 RULE-003 並放大頁圖，核對 PDF 連結 #page=24 PASS。證據 tmp/branch-claw-recovery.log、tmp/check-branch-claw.mjs。館藏 113/177。
Underwater Cities: New Discoveries（BGG 276104）正式版 fdf7e5a381b7a7c105c8bc74bb746b5c60569cb08757aa548e43b61d08e520fe，公開讀回 6 規則、2 FAQ PASS。Delicious Games 英文 PDF 8 頁，引用 PASS。匿名 Chromium 390×844 開啟 RULE-003、放大原書圖與核對第 4 頁 PDF 連結 PASS。證據 tmp/uc-new-result.log、tmp/check-uc-new.mjs。累計 114/177。
Underwater Cities 基本版（BGG 247763）正式版 cadd3b831d38e0c93bd4d69cbfc153315542e4e96b0f271e0ff7666341e5f9b5，發布與匿名讀回 6 規則、2 FAQ PASS。Delicious Games 英文 PDF 20 頁，引文 PASS。390×844 匿名 Chromium 開啟 RULE-004 放大原書圖，核對第 16 頁 PDF 連結 PASS。證據 tmp/uc-base-result.log、tmp/check-uc-base.mjs。累計 115/177。
Woodcraft（BGG 355093）正式版 d4db61b8df6796e610d9c8dea96a761bdf3688e93ad74115106d6290ffee3bca，5 規則、2 FAQ；英文跨頁 PDF 11 頁，引文核對與匿名讀回 PASS。匿名 Chromium 390×844 開啟 RULE-002、放大原書圖與核對第 5 頁 PDF 連結 PASS。證據 tmp/woodcraft-result.log、tmp/check-woodcraft.mjs。館藏 116/177。電力公司首版官方下載重試仍回 HTTP 403。
核子激盪（BGG 396790）正式版 156e34bb7f799ebb60bd010c55cbf659647d6bf81c4bb4ea21f6415c4c1d1253，公開讀回 5 規則、2 FAQ PASS。28 頁 Board & Dice 英文 PDF，引用驗證 PASS。匿名 Chromium 390×844 開啟 RULE-004、放大原圖與核對第 20 頁連結 PASS。證據 tmp/nucleum-result.log、tmp/check-nucleum.mjs。館藏累計 117/177。
Revive（BGG 332772）正式版 d5891638921cc6cbf3a9a4a78606a3a90581aa64789e75aba03ab083a822c646，公開讀回 5 規則、2 FAQ PASS。24 頁 Aporta Games 英文 PDF，引文 PASS。匿名 Chromium 390×844 開啟 RULE-004、放大原圖及核對第 17 頁連結 PASS，測試輸出頁數文案沿用 20，實際斷言為 17。證據 tmp/revive-result.log、tmp/check-revive.mjs。館藏 118/177。
Troyes: The Ladies of Troyes（BGG 127061）正式版 b85d12ff2ac5d1040ff07414c2bfacbbebd732c3c030d35b4f58f25468f4c317。6 頁 2012 英文規則，引文及公開讀回 5 條、2 FAQ PASS。匿名 Chromium 390×844 開啟 RULE-003、放大原書圖及 PDF 連結第 2 頁 PASS。證據 tmp/ladies-troyes-result.log、tmp/check-ladies-troyes.mjs。館藏 119/177。
Troyes（BGG 73439）公開版本 2a5c09527ae135461c658d238f334e0373e3736fdbc6b4246ebfdb258b6aae1a。10 頁英文 PDF 引用與公開讀回 5 條、2 FAQ PASS。匿名手機 Chromium 放大 RULE-003 頁圖並檢查 PDF 第 5 頁連結 PASS。證據 tmp/troyes-result.log、tmp/check-troyes.mjs。館藏 120/177。
Trajan BGG 102680，Ammonit 2011 英文 PDF 12 頁，5 條規則、2 FAQ。引文與公開讀回 PASS；匿名手機 Chromium 驗證 RULE-003 放大圖片和 PDF 第 5 頁 PASS。證據 tmp/trajan-public-release.json 和 tmp/check-trajan.mjs。累計 121/177。
Yokohama BGG 196340，Tasty Minstrel Games 英文 PDF 20 頁，5 條及 2 FAQ。引文、正式讀回與匿名手機 Chromium RULE-003 放大原圖、PDF 第 7 頁連結 PASS。證據 tmp/yokohama-public-release.json 與 tmp/check-yokohama.mjs。累計 122/177。
Terra Mystica: Merchants of the Seas BGG 280885，12 頁英文版，6 條與 2 FAQ。正式讀回、引文、匿名手機 Chromium RULE-003 原圖放大及第 6 頁 PDF 連結 PASS。證據 tmp/terra-merchants-public-release.json、tmp/check-terra-merchants.mjs。館藏 123/177。基本版第一次下載檔無可讀頁。
Terra Mystica 基本版 BGG 120677，Feuerland 英文 PDF 20 頁，5 條與 2 FAQ。引文、正式讀回、匿名手機 Chromium RULE-003 放大原圖與第 12 頁 PDF 連結 PASS。證據 tmp/terra-base-public-release.json、tmp/check-terra-base.mjs。館藏 124/177。
The Artemis Project BGG 254713，16 頁英文規則，5 條與 2 FAQ。原頁引文、公開讀回及匿名手機 Chromium RULE-003 來源圖片與 PDF 第 9 頁連結 PASS。證據 tmp/artemis-public-release.json、tmp/check-artemis.mjs。累計 125/177。
The Artemis Project: Satellites & Commanders（BGG 356578）已確認擴充識別及英文規則存檔，BGG 檔案頁及 Spiele-Offensive 的 TAPSC_Rules_EN.pdf 為候選。後者索引回報 10,631,262 bytes，直接取檔 HTTP 403，索引亦因大小無法開啟。原檔、頁碼、圖片與發布均待驗證；未以預覽版解說代替正式來源。
Tigris & Euphrates BGG 42，FFG 英文 PDF 16 頁，4 條與 2 FAQ。引文、公開讀回、匿名手機 Chromium RULE-003 放大原圖及第 14 頁 PDF 連結 PASS。證據 tmp/tigris-public-release.json、tmp/check-tigris.mjs。累計 126/177。
Vinhos Deluxe BGG 175640，2016 Special Vintage 英文 16 頁與 4 條、2 FAQ。公開讀回與匿名手機 Chromium RULE-003 原圖放大、第 2 頁 PDF 連結 PASS。2010 Reserve 未整理。證據 tmp/vinhos-2016-public-release.json、tmp/check-vinhos-2016.mjs。累計 127/177。
Vinhos 2010 Reserve：已取得 20 頁英文 PDF，3 條與 1 FAQ 獨立稿件及引文頁碼檢查 PASS。來源檔名標 Preview，仍待核對印刷版及與目前 2016 公開版本合併的多來源發布，無公開異動。
Vinhos 2010 Reserve 來源已由 Eagle-Gryphon 商品頁連出的公開資料夾驗證：同名 Preview PDF 與鏡像 SHA-256 完全相同（5f955d…e3224）。原始 50,022,445 bytes；無損最佳化後 44,648,233 bytes，20 頁文字與渲染像素逐頁一致，引用 PASS。vinhos-deluxe-core-v1.md 保留 2016 的條文 ID，新增一個來源及 2010 的三條與一 FAQ；解析 19 blocks、零錯誤。多來源正式發布及兩玩法匿名瀏覽器驗證未執行。
Vinhos Deluxe 雙玩法公開代次 2，版本 072ba787f09d510df0538083189f6a2e0adeaea69d9091a6b50c5342787d4f0a，讀回 7 規則與 3 FAQ PASS。匿名手機 Chromium 分別放大 RULE-003（2016 第 2 頁）與 RULE-007（2010 第 20 頁）並核對 PDF 連結 PASS。證據 tmp/vinhos-deluxe-result.log 與兩份 check-vinhos 腳本。館藏 127/177。
Weather Machine BGG 237179，英文 v7 PDF 24 頁，5 規則與 2 FAQ。引文、公開讀回、匿名手機 RULE-003 放大原圖及第 9 頁 PDF 連結 PASS。證據 tmp/weather-v7-public-release.json、tmp/check-weather-v7.mjs。累計 128/177。
On Mars BGG 184267，24 頁英文 PDF，4 條與 2 FAQ，正式版本 ccbf58de84d1c517e536d01408a78a02ba81f958ddfe3fac730dac418acd366a。引文與匿名讀回 PASS。初次手機圖片檢查逾時 FAIL；同斷言診斷重測，確認公開圖片 URL、放大成功與 PDF 第 19 頁連結 PASS，初次逾時原因未確認。證據 tmp/on-mars-public-release.json、tmp/check-on-mars-diagnostic.mjs。累計 129/177。
The Gallerist BGG 125153，2022 英文 PDF 20 頁，5 規則、2 FAQ。引文、正式讀回與手機匿名 Chromium RULE-003 放大原圖及第 6 頁連結 PASS。證據 tmp/gallerist-public-release.json、tmp/check-gallerist.mjs。累計 130/177。
Snow Planner（BGG 394094）已從 14games 官方資料夾取得英文基本版 EN_SnowPlanner_Rulebook.pdf（16 頁掃描）；全 16 頁已渲染且 OCR 產出非空文字。原檔 tmp/snow-planner.pdf，逐頁 OCR tmp/snow-planner-ocr-p*.txt。待人工核對原頁、整理及發布。

### 2026-11-29 Spirit Island 從原書起步：隔離探索
範圍：工作流 2，固定 tmp/spirit-island.pdf（32 頁，SHA-256 a982f48962049fc496c084b8002990fe48f9938118474288a60ec080b0cbab3e）；假設隔離服務能接受原書並在重新載入後讀回原文。預期未登入被拒、登入後上傳、取得任務及原文、重載仍可讀；中文整理與語意品質另判，不以原文擷取代替。上限 0 模型派送、0 雲端費用、0 策略修改、90 分鐘；只使用隔離測試資料及服務，不發布。無 worker、上傳或儲存保障時停止並記錄，不啟動日常服務或既有工作。
結果：瀏覽器隔離測試於 3013/8013 執行，前端與後端為目前工作樹；PDF 上傳後建立任務 2e7e6d1697804150a3342efd5567727e，顯示等待本機電腦處理、0/32 頁，重新整理後相同任務仍在（PASS：任務持久化及重讀）。來源擷取及中文內容 NOT_RUN：integration_server 僅啟 API，未啟動 CPU 來源 worker 或模型 worker；本次未改用日常服務。匿名上傳拒絕、來源取回及原文閱讀尚未驗證。隔離瀏覽器畫面 tmp/spirit-import-isolated.png；程式探針 tmp/spirit-import-probe.cjs（重讀版本）。首次沙箱 Chrome 遇 loopback timeout，經授權於沙箱外執行後完成；瀏覽器下載版本未安裝，採既有 Chrome。模型呼叫 0、雲端 0、策略修改 0。決策：未完成，下一步需在同一隔離資料庫以受控且可終止的來源 worker 執行，再設有限且可中止的中文整理預算；不能把上傳 PASS 當作內容品質 PASS。

同日續測：以 tmp/spirit-local-source-test.py 將原件重新匯入獨立本機根目錄 tmp/spirit-local-test，使用實際 local_source_worker 逐頁處理；隔離 DB knowledge-integration-xmvamawq/rules.db，任務 2922d6a703fe4b449df152dc05567b66。來源狀態 done，31/32 頁可讀；第 1 頁 PDF 無文字層，未以 OCR 處理。此為 Python worker 與 SQLite 真實執行及讀回，不是網頁全流程或翻譯品質驗收。查本機 Ollama 模型清單，qwen3:8b 與 qwen3-vl:4b-instruct 已安裝；未派送模型。現有匯入呼叫的 HTTP timeout=240 秒僅限制客戶端等待，尚無已驗證會終止 Ollama 底層工作的保障；依工作包停止條件，本次不啟動無硬截止整本推論。原本任務重載 PASS，翻譯、跨重啟讀回及語意品質 NOT_RUN。不得據此宣稱完整流程通過。

### Spirit Island 隔離模型終止保障（2026-11-29）
範圍：獨立工作流 2 的執行保障，先驗證新啟動且可確認身分的隔離 Ollama 服務及其子程序可被終止；不用既有 11434 服務承擔硬中止。假設 Windows Job Object 可限制新啟服務程序樹及阻止殘留。來源為上列原件和隔離 DB；本保障測試模型派送上限 0、雲端 0，工程策略最多 2 輪、90 分鐘。未證明完整程序樹結束即停止，不派送翻譯；保留失敗。保障完成後，另記有限翻譯預算及品質案例；不重置或擴大原 0 派送來源工作包。
保障測試結果：tmp/spirit-job-guard.py 以獨立連接埠 11445 啟動自有 Ollama 0.34.0，Windows Job Object 開啟 KILL_ON_JOB_CLOSE，驗證受控子程序繼承工作物件並隨關閉結束；服務 PID 7188 已結束、連接埠關閉，證據 tmp/spirit-model-guard/result.json。這證明控制性程序樹與閒置服務，不單獨證明實際模型 runner 在推論中可終止。未派送模型。

### Spirit Island 單段本機翻譯探索（2026-11-29）
新工作包僅測 PDF 實體第 8 頁文字段落與繁中翻譯及保存，來源 SHA-256 a982f48962049fc496c084b8002990fe48f9938118474288a60ec080b0cbab3e；假設現有 local_chat 能在自有隔離模型服務產出忠實繁中。模型派送最多 1 次、生成最多 4096 tokens、單次牆鐘上限 120 秒，0 雲端、0 下載、0 重試；獨立進程及服務均納入受控工作物件，逾時關閉進程樹並保留失敗與帳本。先查 runner 是否仍在工作物件；無法確認即終止並不再派送。完成後檢查關鍵順序、立即付款、元素與慢速能力之限定詞，原文和譯文均保存並重新讀取。單段不能表示整書或品質門檻通過。
結果：隔離 qwen3:8b 實際完成 1 次文字派送，input 392／output 272，共 664 Token、18.515 秒；隔離帳本記為 measured。第 8 頁精靈階段原文與 JSON 譯文已寫入並讀回 tmp/spirit-model-guard/translation.json；生成程序與 Ollama 均被自有工作物件管理，實測觀察模型 runner 為成員，正常完成後服務及連接埠已關閉，見 translation-run.json。順序、每個選項全部執行、能量軌上限、即時付款、即時獲得元素及暫不結算能力均有對應；但 Spirit 被譯「靈魂」、Power Card 譯「法術卡」，與既有網站「精靈」「能力牌」不一致，術語一致性 FAIL，不能直接採為正式規則。這是單段人工檢查，不是完整語意驗收。實際推論途中強制中止尚未驗證；中文稿尚未進入網站草稿及重讀。此包上限 1 次已用完，不自動重試或追加整書推論。下步：另行校驗實際推論中途終止，再檢查現有術語資料與匯入使用方式，設計不同的術語固定策略並先評估；未部署、未公開、雲端 0。

### 實際推論中止校驗（2026-11-29）
獨立執行保障測試，不重試上列翻譯品質：在自有 11445 服務以同一第 8 頁短段至多派送 1 次 qwen3:8b，監測 runner 已接收任務後刻意關閉自有 Job Object；上限 120 秒、0 雲端、0 下載、0 重試。接受條件：觀察 runner 在自有 job 且任務開始，關閉後 worker／server／當時觀察到的 runner PID 均終止、連接埠關閉，並保留隔離帳本中的未完成預留。不能將此刻意中斷記成成功翻譯；未觀察到任務開始或任一程序仍存活皆為 FAIL，不重派。
中止校驗首次結果 FAIL：已觀察模型 runner 在自有 job 且開始 processing task，刻意關閉後服務／worker 結束、11445 已關，但立即查核有一個受控子程序仍回報存在；隨後只讀程序清單已無 PID 53612。原始證據 tmp/spirit-model-guard/cancellation-run.json 保留失敗，帳本新增 spirit-cancel-calibration reserved 12288 tokens／240 秒（未知實際用量，未虛報已消耗），沒有中文結果；雲端0。測試器已改為持有程序 handle 並等待最多10秒確認退出，此改動尚未用真實模型重新校驗；本工作包上限已用完，不再派送。

讀回續測：以 tmp/spirit-resume-api.py 和 Next.js 3013 在原隔離資料庫重新啟動，瀏覽器登入後同一原件可讀31/32頁、661條原文；搜尋 Each Spirit does three things 命中 PDF 第8頁原文5，重新整理仍命中相同來源（tmp/spirit-read-resume.cjs，Chrome）。首次探針錯用 placeholder、第二次錯誤假定重載後清空搜尋而超時，修正為可見標籤及保留搜尋後通過；上述均為測試器問題，沒有改產品。此為來源閱讀與重載 PASS，非中文翻譯匯入／模型品質 PASS。

### Spirit Island 已存模型輸出之網站草稿讀回（2026-11-29）
工作流 2：固定上列第8頁原始模型輸出，假設既有整理稿管理可保存一則明示待核對的繁中草稿，重新登入讀回同一版本並保留原文。只測單段，不稱整本整理；不得改成已確認或公開。前置：原稿及模型逐字結果存 tmp/spirit-model-guard/translation.json，僅把換行整理成欄位文字；沿用隔離測試資料，不修改正式資料或直接寫 SQLite。上限模型呼叫0、雲端0、策略最多2輪、90分鐘。驗收包含登入、保存草稿、獨立頁面／工作階段讀回、原文與譯文不變、草稿狀態及未發布；真實來源核對仍另評。
結果（2026-11-30）：PASS，隔離 Chromium → Next 3013 webpack → FastAPI 8013 → 原隔離 SQLite。以固定保存結果生成 tmp/spirit-model-guard/partial-draft.md；parseEditorial 草稿 issues 0、發布 issues 5。經管理登入、匯入及明確套用、預覽、儲存伺服器草稿；關閉瀏覽器工作階段後新工作階段登入，版本紀錄顯示草稿，預覽及 API 讀回版本 fa53f74aa61860e561dc22cd7d8ae5e7f73785ab31edd4e95d3896f861437a53；原文與譯文除換行轉空白外相同、PDF第8頁、待確認，公開版本不變。證據 tmp/spirit-model-guard/draft-readback.json、draft-readback.png 和 tmp/spirit-draft-persistence.cjs。這是已保存模型輸出手動轉整理稿的單段真實儲存讀回，並非 PDF 自動整理一體化，也非正式版或整書品質驗收；新增模型0、雲端0。首次 Turbopack 開發站路由回 HTML 404，webpack 啟動同一路由後正常；保留此環境差異，尚未定位。

術語離線診斷：既有 local_glossary.matches 使用字詞邊界，Power Card 可匹配單數但無法匹配 Power Cards，Spirit 亦不匹配 Spirits；本段術語審核只指出 Spirit 的譯名問題，漏掉複數 Power Cards。這是需處理的字形匹配缺口，不建立此前暫緩的遊戲術語管理；未修改引擎、未新增模型呼叫。

### 英文複數術語漏檢修正（2026-11-30）
範圍：既有 local_glossary 的來源術語比對，不建立遊戲術語管理、不改問答或發布；基線為前段 Spirit Island 實際模型輸出和 test_local_glossary.py。假設對純英文字母結尾的單數詞提供保守複數 s 比對，可讓 Spirit/Spirits、Power Card/Power Cards 同時進入既有提示與審核，並保留單字邊界；不猜 ies、es、不改現有已以 s 結尾之詞，不將 Spiritual 或 Cardboard 視為符合。驗收：現有單數／別名及非英文比對不退步，前述複數在 prompt 與 audit 都可見；聚焦及完整後端規則套件，無模型或雲端推論。最多兩策略／90分鐘、模型0、費用0；失敗保留，超過停止。此修正只改善手動提供的現有 glossary，不代表日常網站自動配置或整書翻譯品質達標。
結果：D:/BoardGameRules/src/local_glossary.py 對英文術語增加保守字尾 s，單複數共用來源比對；不嘗試 es／ies／不規則變形。先以既存失敗建立回歸，baseline 1 FAIL／2 PASS，修改後聚焦3 PASS；完整 tests/rule_knowledge 510 PASS、865既有相依套件棄用警告。以真實保存的第8頁單段譯文和暫定雙詞表，執行既有 python -m src.local_review_plan，報告 tmp/spirit-model-guard/glossary-review.json 在同一規則列出 Spirit 及 Power Card 兩項待核對，並附兩詞提示；實際推論0。工作樹基底 c797fbb235071eeffde68363a6ab003d73e5cc22，上述兩個後端檔案是既有未追蹤檔內修改；未提交、未部署。適用範圍僅已有明確提供的詞表；無自動產生詞表，未達整書處理條件。獨立瀏覽器草稿手動匯入驗證見上一節，與本次 CLI 改動分開；實際模型重新翻譯、整書品質與硬中止複驗均 NOT_RUN。策略1輪，本機模型0，Codex用量未知。

2026-11-30 中止檢查離線校驗：tmp/spirit-handle-calibration.py 使用受控長駐子程序；保留程序 handle 後，活著時 WaitForSingleObject(0) 正確回 WAIT_TIMEOUT，關閉所屬 job 後在10秒內回已退出，兩個控制 PASS，結果 tmp/spirit-model-guard/handle-calibration.json。沒有呼叫模型。這只驗證判定器和受控子程序，不能回填 11-29 真實推論強制中止 FAIL，也不證明共享服務或新 runner 不會逸出。

### 本機隔離啟動路由檢查（2026-11-30）
目標：確認 npm run dev:knowledge／test:knowledge-integration 能以專案既有指令啟動可用的本機規則管理服務。基線為上次 Turbopack 回 HTML 404、同一版本 webpack 讀回成功；可否證假設為開發伺服器路由載入而非後端資料。先執行原有隔離整合命令、保留輸出；若失敗先查路由載入及配置，不動使用者資料。成功條件：管理 session、來源及草稿跨隔離 Next/FastAPI/SQLite 正常，並執行受影響瀏覽器 F05，不以建置替代。上限2策略、90分鐘、模型0、雲端0；只使用隔離服務與資料；若原命令已通過則不改設定。
結果：使用原 npm run test:knowledge-integration，Next 16.2.7 Turbopack／FastAPI／新隔離 SQLite smoke PASS，含管理登入、草稿、來源頁及版本衝突，0 模型；上次 404 本輪無法重現，原因仍未知，不改開發伺服器配置、不宣稱已修復。此為 HTTP 整合，沒有在本輪另做瀏覽器 F05；先前以 webpack 的隔離瀏覽器草稿讀回獨立保留。策略修改0、雲端0。

### 長段重試中斷後避免重複翻譯（2026-11-30）
工作流2／4，目標：長段落局部重試拆成多段時，若模型服務失敗或預算停止，已完成片段可續用，不重複推論且原文／區塊識別不變。基線 D:/BoardGameRules/src/local_import_worker.py 的 split_retry 只有全部片段結束才寫整段快取，故中途失敗後前面已成功片段會重做；既有 test_long_retry 僅測全部成功的整段快取。驗收：固定三片段，在第二片故障後保留第一片，續跑只派送未完成片段；片段及父段快取必須依模型／引擎／術語／來源與位置隔離，不改原文、不污染其他遊戲或文件、不偽稱片段完成等於全頁完成；保留原測試及全部後端規則套件。受控替身測試，不呼叫真實模型，0雲端、0模型；最多2策略／90分鐘。測試資料及模型替身均使用 tmp_path，第一輪失敗保留；成本及結果記本節。此範圍不等同實際模型硬終止或整書品質通過。
續驗：以新建隔離測試文件走真實 Next／FastAPI／SQLite 與瀏覽器，只有模型傳輸替換為可控輸出；模擬局部重試第二片中斷，瀏覽器看到暫停並續跑，完成後讀回原文、待確認譯文與來源頁。此為故障注入，不計真實模型品質，不執行原書整批；0派送／0雲端。不得用瀏覽器 route.fulfill 取代 API 或 SQLite。
結果（2026-11-30）：D:/BoardGameRules/src/local_import_worker.py 對 split_retry 在每個成功片段原子寫入以父快取鍵及片段序號區分的檔案，整段成功後維持既有整段快取和原來源／區塊契約；重用片段沿既有 cache_hit 記錄。新增 test_interrupted_long_retry_reuses_completed_fragments 與 test_interrupted_fragment_cache_is_isolated_by_glossary：修改前故障案例 FAIL（5次替身呼叫而非4次），修改後局部15 PASS；後端完整512 PASS／865既有棄用警告。固定相同來源切分、術語和模型的控制；改術語不重用。此為替身，不代表真實模型生成品質。

瀏覽器隔離驗收：Next 3013／FastAPI 8013／新 SQLite，已登入管理介面上傳自製1頁英文PDF（2379字元），種入明示未辨識區塊，透過 UI 觸發局部重試；受控 worker 第一片成功、第二片故意中斷並呼叫暫停。UI 顯示暫停，從同一 job 4be1999c5cbc4347aa1e33d3f1c27bf0 續跑，僅執行剩餘2片；瀏覽器搜尋、重載並經 API 讀回3片譯文、原文與待確認狀態 PASS。瀏覽器和 API／SQLite真實，模型傳輸為替身，不能視為實際模型中斷或答案品質。證據 tmp/spirit-retry-e2e/{interrupt.json,resume.json,result.json,reader.png} 及 tmp/retry-browser-{e2e,resume,readback}.cjs。首次嘗試登入後立即 setInputFiles 上傳回401（原因未確認；Playwright 可對尚未完成登入的輸入程式化操作），等待登入後清單回應再次送出成功；第一版測試對兩個已暫停文字定位不唯一而停下，續跑後首次原文斷言因 Windows CRLF／Python文字讀取LF不一致 FAIL，依實際種入的LF唯讀重驗 PASS，沒有重做或覆蓋工作。npm run verify 40 PASS（fixture 瀏覽器）；npm run verify:integration 4 PASS（隔離真實前後端管理）；本包本機／雲端實際模型呼叫0，策略1輪，Codex用量未知。前述真實 Ollama 執行中止仍未通過，整本書生成及內容品質 NOT_RUN。
知識品質門檻另測：npm run check:knowledge-quality FAIL；80題人工完成0、待核對80，來源稿與題庫版本不一致。此為既有品質缺口，不能作模型答案品質通過，也不因上述程式／受控流程通過而忽略。

### 題庫來源快照復原（2026-11-30）
唯讀比較發現題庫 source_sha256 e4e915…dd4b01 對應的原稿仍在 tmp/full-e2e-20261122/prod-relation-release；現行 hegemony-local-review.md 為 dc73d6…556018。兩份內容差異集中 RULE-087 和 FAQ-001～003，包含罷工標記移除條件／頁碼與狀態，屬語意差異，不是只有換行或格式。已將原版逐位元保存到 docs/knowledge-quality/hegemony-reference-e4e915.md 並確認 SHA-256 與題庫相同；README 記錄它只是歷史來源，不更新題庫 source_manuscript、hash、預期答案或人工狀態。只統計候選引用 metadata，直接引用 RULE-087 者2題（開發1、保留1）；其他可能間接受影響項未審查，保留題內容未進入模型。80題均 pending、20保留，check:knowledge-quality 仍按預期 FAIL；不能視為已適用新版或品質通過。文件快照 hash、目前 hash 及候選數以離線 Node 重新核對；沒有推論、費用或部署。下一步需要以原書／兩版來源重新核對受影響候選並維持保留集隔離，不能只更換hash。

### 匯入批次工作預算邊界（2026-11-30）
範圍：local_import_worker.local_chat 及既有 local_import_budget.work_scope。假設外層明確宣告同一匯入批次 scope 時，work_calls／tokens／seconds 應跨該批不同片段累計；目前 local_chat 將每個輸入獨立 attempt hash 當 work_id 顯式傳入 reserve，可能覆蓋外層 scope。來源測試以隔離 SQLite、不同片段、工作上限1、受控transport，驗證第二片在呼叫transport前遭拒，同一scope跨重新建立context仍不重置；新scope與其他文件分離，沒有scope時保留原本每輸入attempt重試識別及預算行為。工作識別與輸入attempt識別分開，既有記帳不丟失；不更動現有每日／文件額度及歷史資料。必要聚焦與完整後端測試，模型0、雲端0、最多2策略／90分鐘，任何預算超出立即停止。僅補程式保護，非實際 runner 硬中止或整書品質驗收。
補充範圍：為指定遊戲的匯入工作程式新增可選 --work-id，讓受控執行者跨同一份文件的不同頁／片段及程序重啟沿用一個批次識別；不改預設全遊戲worker行為，不允許 --all-games 共用該識別。新旗標不授權藉更換識別重設已用額度；每日及文件上限仍同時生效。這只提供可執行的預算邊界，不能替代硬中止。
另發現既有暫停狀態將 work_*_limit 誤顯示為「此文件」；此旗標令批次上限可實際觸發，故同包修正為「此工作」，維持其他等待及授權契約。先加受控API斷言重現 FAIL，再修正；以瀏覽器／隔離前後端驗證工作上限提示與保留原件，不呼叫真實模型。

### Colab 批次匯入前置驗證（2026-12-08）

維護者回報 Le Havre 第 16 頁已在 Colab L4 試跑並回匯，16／16 頁待審，前 15 頁逐位元組一致。下一批選 Mobile Markets（bgg-344768，任務 01a8f17e5ac540eeb95ff3326ccefe86），本機 SQLite 唯讀確認暫停於 3／28 頁。固定原件 SHA-256 99fdf03a6101d4c5744d3686a32eb7f59a028e1f9fd3730987b8d72f65680d21，只驗 PDF 第 4、5 頁。

本機 Windows，前端基底 1a7bdf7、後端基底 c797fbb，使用當前後端工作樹的 page_work(inspect_only=True)。執行 tmp/colab-mobile-preflight.py，第一次在第 4 頁寫入後結束，第二次另啟程序以相同目錄續跑。PASS：跳過第 4 頁，SHA-256 未變，補寫第 5 頁。第 4、5 頁分別有 17、31 個候選區塊，各 1 個文字區塊。PASS：錯誤 PDF 在處理前遭拒，兩份 JSON 不變。輸出在 tmp/colab-mobile-preflight/。模型派送 0，任務唯讀。

NOT_RUN：Colab 重啟及持久儲存讀回、兩頁翻譯與原文校對、匯入 API 回匯及前 3 頁位元組比對。此紀錄只證實本機檢查點可跨程序續跑。後續驗收以相同來源與頁碼為準，於新 Colab runtime 讀回第 4 頁結果並只補第 5 頁，對照 PDF 檢查漏譯、數字與重複圖文，再以匯入 API 回匯兩頁並確認 5／28 頁及前 3 頁不變。

### Colab 匯入與網站串接目標

驗收條件：免費 Colab 依指定來源與頁碼保存模型結果；重連後讀回已保存頁、只補缺頁，額度或工作預算到限時保留成果。由本機使用既有驗證與匯入租約 API 回匯，Colab 不持有網站管理憑證。錯誤來源及衝突應在寫入前被拒，重送不得覆寫既有頁面。隔離真實網站須能登入、讀回待審頁面與對應原頁，並核對前 3 頁位元組不變。

本輪新增 scripts/colab-rulebook-batch.py。Windows 現有匯入器 inspect-only，Mobile Markets 第 4、5 頁以固定 PDF SHA-256 和任務 ID，第一程序只做一頁，第二程序確實重用未變的第 4 頁並補第 5 頁。證據 tmp/colab-batch-verification-cc6a19540fbd4aaeb26dba63e35084a9。未派送模型。後續要完成本機交接命令、隔離網站瀏覽器實跑，再驗證 Colab 真實模型與 Drive 跨 runtime 續跑。

#### Colab 回匯 CLI 與隔離驗證

新增 scripts/colab-rulebook-return.py。先比對任務、預期頁次與 API 下載的原始 PDF 雜湊，再使用既有租約逐頁寫入。全書齊全時進入待審，部分頁完成時暫停，保留下一批續跑入口。管理憑證從本機環境讀取。現有 API 只支援按遊戲領取，執行前需確認同遊戲無其他活動任務或消費者，避免搶到其他租約。

本機命令：python scripts/colab-rulebook-return.py --server http://127.0.0.1:8014 --game <遊戲ID> --job <任務ID> <已校對逐頁JSON>。請將 URL 換成現有私有 FastAPI；在本機環境準備 KNOWLEDGE_ADMIN_KEY 及服務要求的 RULES_API_KEY。重送碰到已存在頁面會拒絕，保留先前版本。

PASS：Le Havre 已校對第 16 頁真實 FastAPI TestClient 與隔離 SQLite 回放，未登入 401、不同來源拒絕、重送拒絕。讀回 16／16 待審，儲存內容等於回匯負載，前 15 頁位元組一致，草稿出現第 16 頁。證據 tmp/colab-return-5n0vxwjc。既有 npm run verify:integration 4／4 PASS（獨立桌面及行動瀏覽器管理驗證）。模型派送 0。

PASS：額外用真實 HTTP 執行回匯 CLI，隔離 Next 3087／FastAPI 8087／SQLite。合成第 2 頁回匯後 API 為 paused 2／3。管理登入後瀏覽器顯示新譯文，點擊「查看原書第 2 頁」到來源頁，來源圖片 200，草稿欄位仍為待確認，匿名草稿 401。證據 tmp/colab-return-browser.png、tmp/verify-colab-return-browser.cjs、tmp/verification/colab-return/version.json。保留先前失敗 tmp/colab-return-browser-failed-reader-progress，原因是讀者預設頁顯示條文與原書連結，未顯示測試原先選定的進度文案。修正後以讀者可見譯文、來源連結及 API 的精確頁數共同驗證。Colab 新工作階段從 Drive 續跑以及 Mobile Markets 產出仍為 NOT_RUN。

#### Mobile Markets 雲端續跑交接

已組裝 tmp/colab-mobile-markets-input.zip（SHA-256 8518d57e81b17f2204ce5abbf549838d571d3633f736f9aeaf6b103f8b00f4be），內容是 13 個既有匯入器模組、批次腳本、原始 PDF、固定任務清單。ZIP 完整性與內含 PDF 雜湊相符；從獨立解壓目錄實跑 inspect-only，兩頁 JSON 都成功輸出。新增本機 tmp/colab-mobile-markets.ipynb，編譯檢查通過，預設只跑 CPU 檢查。Drive 掛載、寫入、跨 runtime 讀回尚未實測。

瀏覽器看到既有 Colab 筆記本因閒置斷線，畫面識別帳號為 Pro。未重連 GPU 或派送模型，待決用量為現有 Pro Compute Units 或只用免費額度。另有工作預算差距：既有預設 8 次模型呼叫，而第 4、5 頁共有 48 個候選區塊。後續須先確認有限派送上限與到限處理，再在同一批識別下執行，不改工作 ID 規避累計。

#### 官方 Colab API 連線

維護者核准使用現有 Pro 額度並啟用專案 Colab API。獨立 OAuth 設定以忽略的 tmp 目錄保存。驗證 Google API 返回 Pro、GPU 可用規格，重用既有 T4 並開獨立 session，經 runtime proxy 上傳固定輸入包 HTTP 201。實測 T4 15360 MiB。首次 Ollama 安裝失敗，第二次補 zstd 並保留安裝錯誤輸出。正式本機 8014 已唯讀確認 Mobile Markets 暫停於 3／28，並保存前三頁的 SHA-256 於 tmp/colab-mobile-before-hashes.json。

2026-12-09 真實批次 PASS。官方 Pro OAuth／Colab REST＋MCP，全程 CLI，重用 T4（15360 MiB）。補安裝 zstd 後 Ollama 0.40.21 與 qwen3:8b、qwen3-vl:4b-instruct 就緒。第 4 頁遇到重複 Token HTTP 500；重送確認可重現，保留已完成快取，僅將明確的重複 Token 中止映射到既有待辨識輸出，其他錯誤仍中止。第 4 頁輸出 17 區塊、1 待辨識。第 5 頁重新啟動批次時確認跳過已完成第 4 頁，達工作上限 48 次即停止模型派送；快取組裝首輪因匯入環境設定順序無法開 SQLite，先設隔離根目錄後成功，新增模型 0，輸出 31 區塊、3 待辨識。合計 44 次有量測（358.69 秒），4 次保留原預約、未量到最終時間。Drive 兩個原始 JSON 已讀回 SHA-256 與本機一致（第 4 頁 1H-DA1w4PqH1_R8F3iq8uSmLX0FMrqQrx；第 5 頁 1f8vRxmjybZPiziV08YEqg6C-r8Vpul4L）。此輪驗證同 runtime 重新執行及外部備份，新 runtime 從 Drive 還原 NOT_RUN。

對照兩張真實 PDF 頁面，保留各 1 個正式配件條文區塊，修正配件用途配對及卡牌數量文字，示意圖與重複 OCR 留在原始 JSON 及原頁。既有私有 FastAPI 回匯後 Mobile Markets paused 5／28，前 3 頁 SQLite 逐位元組一致，第 4、5 頁等於校對稿。正式網站管理 session 實際登入後經 Next.js API 讀回兩頁為待確認，兩頁對應 PDF 原圖 PNG 皆 200。證據 tmp/colab-mobile-*-000[45].json、tmp/colab-mobile-before-hashes.json、tmp/colab-mobile-return-check.py。正式站為 HTTP 驗證，同流程實際瀏覽器另有前述隔離驗收。工作專用 Ollama 已停止，關閉自己建立的 session。共用 runtime 保留。沒有發布規則或部署程式。

#### Mobile Markets 流程優化與第 6～28 頁全書匯入（2026-12-09）

優化項目（0 模型呼叫、離線驗證 PASS）：D:/BoardGameRules/src/local_import_worker.py 內建 Ollama HTTP 500 重複 Token 映射為單區塊待辨識，並為 page_work 新增 skip_images=False（僅略過文字頁嵌入式圖片，保留掃描／低文字頁 OCR）；scripts/colab-rulebook-batch.py 新增 --glossary（含每頁 audit_rules）、--skip-images、--cache-only 與 --work-id；新增 scripts/colab-rulebook-bundle.py 與 Python 版 scripts/colab-rulebook-cli.py（取代會卡 SSE 串流的 PowerShell 5.1 Invoke-WebRequest）；建立 37 詞固定術語表 docs/knowledge-drafts/mobile-markets-glossary.md。後端聚焦 pytest 25 PASS（含新單元測試）；完整 tests/rule_knowledge 531 PASS／1 無關 FAIL（test_storage.py 缺少本機未裝的 google-cloud-storage）。

全書第 6～28 頁實跑 PASS：輸入包 tmp/colab-mobile-markets-p06-28.zip（SHA-256 0ac4475c98bb80101bf9b953a093ff036e444a12ff2c67a3e00f14a1c4d5bce7），新開 Colab T4（runtimes/r-78ad3bfb-d0ca-4017-a9e8-1cda94956334，15360 MiB），僅拉取 qwen3:8b，啟用 --glossary 與 --skip-images，將剩餘 23 頁由 249 次呼叫降至 23 次文字推論。MCP 長執行 5 分鐘閘道回 502，核心內批次仍持續保存全部 23 頁（page-0006.json～page-0028.json）並全數下載至 tmp/mm-raw/；作業結束後已停止 Ollama 並關閉 session。人工校對修正第 20 頁平手規則誤譯（起始功能卡→起始科技卡）、清除第 22/23/25/26 頁模型回吐的術語提示尾段、修正第 11/13 頁「細胞→格子」、第 18 頁術語與第 27 頁製作團隊補譯，並統一六大分類；重跑 glossary 稽核剩餘 0 項。

回匯與讀回驗證 PASS：經 scripts/colab-rulebook-return.py 回匯至既有私有 FastAPI（127.0.0.1:8014），任務 01a8f17e5ac540eeb95ff3326ccefe86 進入 review 狀態 28／28 頁。SQLite 唯讀確認前 5 頁與回匯前（tmp/colab-mobile-before-p06-hashes.json）逐位元組一致，第 6～28 頁等於校對稿（tmp/mm-reviewed/）；私有 API /draft 讀回 28／28 頁且第 6～28 頁均標示待確認；原書 PNG 端點（?digest=99fdf03a...）抽查第 6、20、28 頁皆回傳 HTTP 200。證據 tmp/colab-mobile-p06-28-return-check.py。

正式整理稿驗證 PASS：新增 docs/knowledge-drafts/mobile-markets-core-v1.md（規則整理稿 v2，共 43 區塊：10 術語、14 規則、5 FAQ、1 流程含 4 節點 4 連線、3 涵蓋區段完整交代第 1～28 頁，含單人變體與附錄卡牌澄清，來源網址 https://www.arcanewonders.com/wp-content/uploads/2022/03/MobileMarkets-Rules.pdf）。執行 python scripts/verify-editorial-source.py --publication docs/knowledge-drafts/mobile-markets-core-v1.md tmp/MobileMarkets-Rules.pdf 通過（0 引文錯誤、0 發布格式錯誤，SHA-256 99fdf03a6101d4c5744d3686a32eb7f59a028e1f9fd3730987b8d72f65680d21）。

正式區同步與上架 PASS（2026-12-09）：經 tmp/publish-mobile-markets.py 登入正式站管理工作階段、保存草稿（版本 52851728e439f0b825ac1fcf3590522baaa30b52586626fcbc5562820915a32b）、核准全部 4 章、發布管理版、透過 stage_release_pdf 分段上傳原件 PDF 並同步公開版與原書頁圖。公開代次 1，公開版本 9d69bdba3c8cc38bbf6e7fa0afa96731d2942245df62a62162a9cafd31cf49e3，公開區塊 67（14 條規則、5 則 FAQ 及同步頁圖），報告 tmp/mobile-markets-public-release.json，模型呼叫 0。獨立匿名驗證 python scripts/verify-public-rulebooks.py --report bgg-344768=tmp/mobile-markets-public-release.json PASS（公開清單總計 156 款）。Headless Chromium（tmp/verify-mm-public-browser.cjs）匿名實測正式閱讀頁 https://boardgame-olive.vercel.app/knowledge/bgg-344768/reader PASS：顯示 Mobile Markets、展開 FAQ-005「第 5 輪結束時金錢平手怎麼決定勝負？」顯示「起始科技卡」、0 頁錯，截圖 tmp/mobile-markets-public-reader.png（本機 Chrome DevTools 未開啟故改用 Playwright Chromium，原書連結抽屜未另點開）。程式碼與稿件尚未 git commit／push。

### Teotihuacan: City of Gods 新流程直通試跑（2026-12-09）

館藏 Owned／BGG 229853 未公開款，實測新版文字層直通與參數化上架 CLI（scripts/publish-editorial.py＋scripts/verify-public-browser.cjs）。Board & Dice 官方英文 13 頁 PDF（SHA-256 cabb252730569226591698c1360c7535d821873f2c921aa3fff95b531ef31567），CLI 自動判讀 12／13 文字頁 → direct-text-editorial，略過 Colab。整理稿 docs/knowledge-drafts/teotihuacan-core-v1.md（33 區塊：7 術語、9 規則、3 FAQ、1 流程、3 涵蓋區段含單人 Teotibot 與附錄），首輪攔截 4 處原書項目符號斷句，修正後引文與格式全過。正式公開代次 1，公開版本 e44463f929518ff8f037abc224bc5d8e3ee55e55fb0f6feb7a3f40c42d7df4de，公開區塊 45（9 規則、3 FAQ 及同步原書頁圖），報告 tmp/teotihuacan-public-release.json。首次緊接同步後匿名讀回遇目錄快取延遲，數秒後重跑 verify-public-rulebooks.py PASS（公開清單總計 157 款）。Playwright Chromium（scripts/verify-public-browser.cjs bgg-229853）匿名實測正式閱讀頁 https://boardgame-olive.vercel.app/knowledge/bgg-229853/reader PASS：展開 FAQ-003 顯示「每少付 1 可可扣 3 勝利分」、0 頁錯，截圖 tmp/bgg-229853-public-reader.png。全程自下載 PDF 至上架驗收約 6.5 分鐘，模型呼叫 0、Colab GPU 0。同批另檢出 Smartphone Inc.（bgg-246684）官方 PDF 24 頁皆 0 文字層，留待後續 Colab OCR 管線。

### A 類第一批：Trismegistus 與 Mage Knight: Ultimate Edition（2026-12-09）

- **Trismegistus: The Ultimate Formula（bgg-281442）**：Board & Dice 官方英文 28 頁 PDF（SHA-256 831037567c45285d5474aba41a287c71882e4cabbb55fd0106844cb331292036，27／28 文字頁 → direct-text-editorial）。整理稿 docs/knowledge-drafts/trismegistus-core-v1.md（31 區塊：7 術語、7 規則、3 FAQ、1 流程、3 涵蓋區段含成就變體與單人 Botmegistus）。一次通過引文與格式檢查，正式公開代次 1，公開版本 a252208241e520a27d756bda85e31055582f305c1777e52a7f059cb5c5564223，公開區塊 54，報告 tmp/trismegistus-public-release.json。Playwright Chromium 匿名實測 https://boardgame-olive.vercel.app/knowledge/bgg-281442/reader PASS（展開 FAQ-001 顯示「精煉材料（方格）永遠可以替代同名原料」、0 頁錯，截圖 tmp/bgg-281442-public-reader.png）。
- **Mage Knight: Ultimate Edition（bgg-248562）**：WizKids 官方英文 24 頁主規則書（SHA-256 664ab0e5405d821be665178f2e325205cfbccbc3d1723b07fe3ff261f6c835bd，24／24 文字頁 → direct-text-editorial）。整理稿 docs/knowledge-drafts/mage-knight-ue-core-v1.md（29 區塊：5 術語、7 規則、3 FAQ、1 流程、3 涵蓋區段含 PvP、合作攻城與虛擬玩家）。修正連字空白引文後全過，正式公開代次 1，公開版本 0ecad2d28e17509dddb733932dd01bf135c1fde2c21837a15ec1ed7dd102bdde，公開區塊 44，報告 tmp/mage-knight-ue-public-release.json。Playwright Chromium 匿名實測 https://boardgame-olive.vercel.app/knowledge/bgg-248562/reader PASS（展開 FAQ-002 顯示「格擋必須等於或大於敵人攻擊力」、0 頁錯，截圖 tmp/bgg-248562-public-reader.png）。
- **批次匿名讀回**：python scripts/verify-public-rulebooks.py 同時驗證兩款 PASS，公開清單總數增至 159 款；模型呼叫 0、Colab GPU 0。本批兩份新整理稿尚未 git commit／push。

## BOARD-18｜Colab 教學稿（2026-12-14）
基準 1a7bdf7 含既有未追蹤 scripts/colab-rulebook-*，保存 tmp/queue-results/72d451* 英文版 Smartphone Inc. 24 頁。假設分章與術語審核能比逐頁稿更容易核對配件和行動。修改 scripts 下 Colab 批次、打包、教學稿工具與測試及編輯文件。僅離線，不改影像、網站、後端、發布、既有資料。$0，單策略、修正至多 3 輪，同策略兩輪無改善即停，主動 45 分鐘，翻譯派送 0，無 GPU，審查用既有 agy 額度。證據 tmp/board18 及本節。
TC1 指定遊戲、工作、PDF 版本，按來源保留所有段落及頁碼，分目標、配件、設置、流程、行動、範例、計分、例外，缺內容提示，不補造規則。TC2 開篇分類中英表含辨認及用途，正文首次中英並列。TC3 跨頁別名、缺譯、歧義、標題及圖說定位，Action Token 與 Action 分開。TC4 混版、缺頁、續跑及原始內容保護。TC5 真實保存結果回讀，檢查設置、回合、計分、時序與數值，另標未核實項。離線 Python 測試、ci:gate、verify:properties，無產品 UI 改動。需獨立審核，未獲發布許可。

BOARD-18 第一次送審，Windows Python 3.12，1a7bdf7 工作樹（以 tmp/handoff/LATEST.md 的送審指紋為準）。TC1–4 離線 PASS，python -m unittest discover -s scripts -p test_colab_teaching.py 共 5 例含異譯、歧義、來源混用、缺頁與校訂原句漂移。tmp/board18/tests.txt、batch.log、before.json、after.json。原書 SHA256 1ed5a5b439f508d69ee27f4ec995bac3ea448a22c0c4d7582cfcfd24742e9567，打包解壓後以 --inspect-only --cache-only 跑 7/10/17 頁，三頁讀回重用。TC5 局部 PASS：舊稿 24 頁 96 段全數輸出 tmp/board18/smartphone.md，輸入 SHA256 逐檔不變；對照原頁 tmp/board18/{7,10,17}.png，校訂 5 片改善、規劃墊重疊 1–4 格、第 5 輪第 8 階段後計分；平手依科技、專利、共享。全文 OCR、玩家獨立操作、雲端 Colab 與新翻譯品質 NOT_RUN。影片僅查公開章節，未取得逐字內容。未付費或部署。
npm run ci:gate 已確認 FAIL，見 tmp/board18/gate.log：lint、299 UT、build、37 SIT、4 真實整合、properties、differential PASS。桌機及手機 PDF 上傳找不到選擇規則書或圖片，聚會 E2E 亦失敗。未改相關頁面或檢查，不據此推論原因。不可放行。

BOARD-18 修正送審。Antigravity 初審 CHANGES_REQUESTED（tmp/board18/review-peer.txt，5 分鐘截斷，已有明確裁定）。修正跨批全目錄版本檢查、舊新稿混用、分章與翻譯版本解耦、英文殘留及單複數、回合歧義和章節誤分。tmp/board18/r2：tests.txt 8/8 PASS，batch.log 原書打包檢查及續跑 PASS，resume.log/reject.log 模擬已綁定第7頁續跑成功，加入舊第8頁後只要求第7頁仍拒絕。smartphone.md 96段，before/after SHA256 一致；p.4 §3 配件、p.7 §4 設置、p.18 §1 與 p.20 §1 特例。原圖未核對的技術及 FAQ 保留待核對。網站 CI 9/11，PDF 2例、聚會4例 FAIL，兩組校準 PASS（tmp/ci-gate/latest.md）。僅 Python 與稿件修正，未重跑不受影響的網站套件。仍不可發布。

BOARD-18 驗證修復複驗 2026-12-15｜本機 PASS，仍待發布審查
Windows 工作樹 1a7bdf7（含未提交檔案），隔離後端 c797fbb。TC1 PDF 4/4，匿名禁用、登入、422、503 重試、重複上傳、SHA256 及原生閱讀器第 2 頁。TC2–3 聚會 4/4，桌機 1440×900、手機 390×844 建立、報名、讀回、玩家管理拒絕、503 重試。現行 Next 快照、FastAPI 登入與團務 HTTP handler，本機條件式檔案寫入、模擬收藏與 503，未驗雲端 Blob。測試範圍變更詳 scripts/meeting/README.md。
TC4 npm run ci:gate 11/11 PASS（VERIFICATION_INTEGRATION_PORT_OFFSET=10000，13027/18027），另 npm run verify 58/58 PASS。聚會校準正常組 2/2、注入玩家越權於 create 命中。SIT 拒絕占用中的 3026，瀏覽器校準動態分配連接埠。歷次衝突與失敗見 tmp/board18/serial-gate.log、final-gate.log、isolated-gate.log、sit-conflict.log。最終證據 tmp/board18/offset-report.md、offset-verify.log、tmp/meeting-verification/calibration/summary.json。Antigravity 唯讀覆核 APPROVED，見 tmp/board18/repair-peer.txt、sit-peer.txt、ports-peer.txt。
修改 scripts/meeting 的 server、playwright.config、meeting.e2e、calibrate 與 README，以及 scripts/verification 的 pdf.e2e、integration-server、integration-ports、integration.config、integration.e2e、sit-runner、sit.config、server、calibrate、playwright.config、flows.e2e 與 README。未改產品頁面、未部署。Colab 全書翻譯與實際玩家驗收仍未跑。
