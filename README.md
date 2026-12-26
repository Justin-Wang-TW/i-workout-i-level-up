# 我運動，我升級

飲水、走路、運動即是修行：讓修士從練氣一路突破到飛升的健康養成網頁遊戲（PWA）。iPhone 用 Safari 打開後「加入主畫面」，就能像 App 一樣使用。

完整規格請看 [docs/SRS.md](docs/SRS.md)。

## v1.12 更新

- 捷徑設定改成一段描述、一個網址：一個捷徑就送出步數、睡眠和體能訓練，合併與換算由伺服器處理。先前做的捷徑仍可使用。

## v1.11.1 修正

- 點重設密碼信的連結後，會出現「設定新密碼」畫面；連結過期或用過時會說明原因，並可重新寄信。
- 綁定 Email 後還沒設定密碼時，設定頁會提醒。
- 用 Email 登入時，確認載入前不會更換帳號，避免新手機的存檔蓋掉雲端存檔。

## v1.11 更新

- 「睡眠」和「體能訓練」也能一鍵複製捷徑描述，貼給 iOS 27 的捷徑 App 自動產生。
- 按播放鍵測試睡眠捷徑，不會再影響當晚的時數。

## v1.10.1 更新

- 主畫面 App 圖示換成「月下少俠」，使用遊戲裡的立體造型。已加入主畫面的舊圖示不會自動更新，請先確認雲端存檔完成，再刪除並重新「加入主畫面」。

## v1.10 新增

| 功能 | 說明 |
| --- | --- |
| 捷徑設定簡化 | 每人一個專用網址，捷徑只要三個動作；iOS 27 且有 Apple Intelligence 的 iPhone 可貼上描述自動產生捷徑 |
| 自動同步改用「打開 App」觸發 | 手機鎖住時讀不到健康資料，所以不再建議固定時間 |
| 睡眠、體能訓練 | 睡眠模式開關、體能訓練開始與結束各打開一個網址，伺服器自己算長度 |

舊版捷徑（標頭 `x-sync-token` ＋ JSON）仍可使用。

## v1.9.2 修正

淬體練完後按鈕不再關閉，當天可以無限次再練；修為與累進進度仍是每天只算一次。

## v1.9 新增

| 功能 | 說明 |
| --- | --- |
| 古風配樂 | 一首可循環的國風器樂曲，整個遊戲共用 |
| 開關與音量 | 右上角音符可隨時開關，「設定」可調音量；iPhone 會跟著靜音鍵，也不會打斷自己在聽的音樂 |

配樂是用 vidIQ 的 AI 作曲為本遊戲產生的（`public/bgm/theme.mp3`）。換曲子時，重設 `src/audio/bgm.ts` 的循環區間 `LOOP`，`?v=` 加 1，`public/sw.js` 的 `BGM` 名稱也加 1。

v1.9.1：前奏只播一次，之後在曲子中段無縫循環，不再播到結尾才重來。

## v1.8.1 修正

核心淬煉對照參考影片修正：側撐體改為叉腰、撐體伏地上下改為左右手輪流先撐、伏地轉身手碰腳改為穿腳並打開胸口、伏地膝碰胸碰肘改為膝蓋靠近對側手肘，並調整動作速度；兩組以上時換組休息 60 秒。

## v1.7 新增

| 功能 | 說明 |
| --- | --- |
| 錯誤對比 | 每個動作都能把標準和常見錯誤並排播放，兩邊同步、一起旋轉；錯的部位用紅光標出，下方寫怎麼改正 |
| 循序累進 | 淬體從目標的四成開始，每練 3 次加量一次；次數到頂後才加到 2 組、3 組。完成後可回報太輕鬆／剛剛好／太吃力，停練 10 天以上會先減量 |
| 核心淬煉 | 新的十段核心間歇課程與 6 個新動作：側撐體、側撐體轉身、撐體升降、撐體伏地上下、伏地轉身手碰腳、伏地膝碰胸碰肘 |

錯誤示範是在標準姿勢上改動（`src/demo3d/motion.ts` 的 `faults`）；累進表在 `packages/game-core/bodyweight.ts` 的 `LADDER`。

## v1.6 新增

| 功能 | 說明 |
| --- | --- |
| 立體動作示範 | 淬體功法的 10 個動作改由 3D 練功人偶示範，可拖曳旋轉、切換側面／正面／背面、暫停與慢放 |
| 要點同步 | 字幕跟著動作顯示要點，點數字會停在那個姿勢；鍛鍊到的部位會發光 |

動作數據在 `src/demo3d/motion.ts`（姿勢＋反向運動學），人偶在 `src/demo3d/puppet.ts`，全部原創，沒有使用外部模型或動作捕捉檔。裝置不支援 WebGL 時會自動改用平面火柴人。

## v1.5 新增

| 功能 | 說明 |
| --- | --- |
| 人物攻擊動畫 | 降妖時修士會蓄力、出招、收招，每個姿勢都穿著目前的裝備。青衫劍修三連劍、素衣丹修火球、紫袍符修引雷、赤袍體修震地 |
| 立體妖物 | 降妖的 8 種妖物（小妖與頭目兩種造型）和 6 隻秘境首領，與修士用同一套立體畫法，打到時會換成吃痛的表情。造型在 `src/figure/monsters.ts` |
| 打擊感 | 命中瞬間畫面停頓、震動，妖物閃白後退；血量與傷害數字在打到的那一刻才變動 |
| 裝備影響特效 | 劍修的劍光跟著法衣變色；葫蘆、雷鈴、雷角號、墨蛟珠讓每套連招的最後一擊帶上火、雷、水 |

招式的時間、姿勢與特效都在 `src/battle/moves.ts`；姿勢本身在 `src/figure/strike.ts`（改了姿勢要把 `FIGURE_VERSION` 加 1）。特效取自 [pixelfx](https://github.com/patch-gg/pixelfx)（MIT 授權），放在 `src/vendor/pixelfx/`。

## v1.4 新增

| 功能 | 說明 |
| --- | --- |
| 立體國風修士 | Q版修士改為原創 3D 造型，由 `src/figure/` 的程式零件組成，沒有使用外部圖庫素材 |
| 衣櫥（紙娃娃） | 髮型、髮色、表情、衣裝、衣色、頭飾、背飾、靈寵與 18 件法寶都能即時試穿；還沒取得的法寶只能試穿，儲存時不會穿上 |
| 法寶圖示 | 與穿在身上的是同一組造型 |

每個造型只在第一次出現時用 WebGL 畫成圖片並存進手機快取，之後動畫只移動圖片。裝置不支援 WebGL 時會自動改用平面版修士。修改造型後，把 `src/figure/spec.ts` 的 `FIGURE_VERSION` 加 1，舊圖才會更新。

## v1.0 新增

| 功能 | 說明 |
| --- | --- |
| 雲端存檔 | 存檔有變動 15 秒後自動備份到 Supabase；綁定 Email＋密碼後可換手機登入接回修為；兩支手機都有存檔時會詢問以哪支為準 |
| 傳音提醒（推播） | 喝水（自訂時間）、三餐時段、19:00 未收到捷徑資料、歷練歸來、週日首領未除；已做完的不再提醒。iPhone 需 iOS 16.4 以上、從主畫面圖示開啟 |
| 靈脈健檢 | 設定頁顯示近 7 天同步紀錄、最後收到時間、欄位對應異常與缺漏日期 |
| 步數推算運動分鐘 | 沒有 Apple Watch 時，超過 5,000 步後每 100 步算 1 分鐘快走（8,000 步 ≈ 30 分鐘），可完成「兩刻苦修」 |
| 秘境首領 | 每週一隻原創妖獸，用一週的步數、喝水、淬體、運動、用膳、入定打倒；首次擊敗掉落專屬法寶 |
| 修行報告 | 紀錄頁的週報、月報、年度修行錄，與上一期比較 |
| 子午入定 | 新每日功課：前一晚睡滿 7 小時（捷徑可選擇同步睡眠，或手動記錄） |
| 節氣與節日 | 二十四節氣與春節、元宵、端午、七夕、中秋、重陽、除夕當天的限定功課與印記收集 |
| 自動調整目標 | 「踏雲初行」改為個人步數目標，每週一依上週達標天數自動 ±500 步 |

### v1.0 的一次性雲端更新

雲端存檔、推播、睡眠需要更新 Supabase（新資料表與 push 函式）。設定一次之後，每次推送到 `main` 都會自動部署：

1. supabase.com › 右上頭像 › Account preferences › **Access Tokens** › Generate new token，複製產生的權杖。
2. GitHub 儲存庫 › Settings › Secrets and variables › Actions：
   - **Secrets** › New repository secret：名稱 `SUPABASE_ACCESS_TOKEN`，值貼上權杖。
   - **Variables** › New repository variable：名稱 `SUPABASE_PROJECT_REF`，值 `mkpiijqcwfjazdxxqbti`。
3. Actions › **Deploy Supabase** › Run workflow，等綠色勾勾。
4. （建議）Supabase › Authentication › URL Configuration › Site URL 改成 `https://justin-wang-tw.github.io/i-workout-i-level-up/`，Email 驗證信的連結才會回到遊戲。

還沒做這一步時，遊戲照常可玩，設定頁會顯示「雲端存檔還沒啟用」，資料仍在手機裡。

## v0.9 修行版

| 功能 | 狀態 |
| --- | --- |
| 4 位原創修士：青衫劍修、素衣丹修、紫袍符修、赤袍體修 | ✅ |
| 打坐吐納動畫：靈氣上升、法陣旋轉，外觀隨境界變化（法寶、金丹、光環、雷劫、金光） | ✅ |
| 七大境界：練氣（一～九層）、築基、金丹、元嬰、化神、渡劫（初期／中期／後期／大圓滿）、飛升 | ✅ |
| 修為精進動畫、跨境界「渡劫突破」動畫 | ✅ |
| 靈泉（喝水）記錄，每杯 +5 修為與吸納特效 | ✅ |
| 每日功課 5 項、宗門週課 4 項（門檻參考運動部「揮汗有禮」） | ✅ |
| 淬體功法（徒手訓練）：每日功法、計時、調息、安全提醒 | ✅ |
| 連續修煉加成、休養符（修為無每日上限） | ✅ |
| 體魄／身法／根骨／神識四項屬性 | ✅ |
| 手動輸入步數與運動（修為減半） | ✅ |
| 紀錄頁、修為明細、備份與還原、加入主畫面、離線開啟 | ✅ |
| iPhone 捷徑自動同步步數、睡眠、體能訓練（需設定 Supabase） | ✅ |
| 行功：GPS 記錄健走／跑步路線並畫在地圖上（軌跡只存在手機） | ✅ |
| 匯入 GPX 路線：用 Open GPX Tracker、Strava 等 App 在螢幕關閉時錄製，再匯入遊戲 | ✅ v0.6 |
| 按時用膳：早 08:00–09:00、午 11:30–12:30、晚 18:00–19:00 打卡各 +10 修為 | ✅ v0.4 |
| 六十六日築基：66 格路線圖、三階段、每日心法、5 個里程碑獎勵 | ✅ v0.7 |
| 測靈根：五道問心題 → 靈根、長處、盲點、起步建議與淬體難度 | ✅ v0.7 |
| 本命丹火（連修火焰）與「今日功課圓滿」慶祝動畫 | ✅ v0.7 |
| 道心籤（每日一抽，勇力律慧定五類）與修行日誌（心境＋一句話） | ✅ v0.7 |
| 功法五門：日常習慣自動修練，提供歷練與煉丹加成 | ✅ v0.7 |
| 出門歷練：消耗精力，關掉 App 也繼續，歸來得靈石、靈草、種子 | ✅ v0.7 |
| 靈石、法寶（8 件，穿戴後顯示在修士身上）、靈田與丹房 | ✅ v0.7 |
| 逆天模式：缺席一天道基崩毀重頭（洗髓丹可護道），里程碑 ×1.5 | ✅ v0.7 |
| 餐點紀錄：拍餐點或營養標示由 AI 估算熱量與五大營養素，也可手動輸入 | ✅ v0.7（AI 需設定金鑰） |
| 閉關：休假、生病時暫停 1–14 天，連修凍結、築基不前進也不算缺席 | ✅ v0.8 |
| 修行日誌每日問心（30 題反思提示）與私人日誌簿 | ✅ v0.8 |
| 煉器：用靈田種的靈草打造法寶；新增「足履」欄位（踏雲靴、赤焰靴等） | ✅ v0.8 |
| 原創 Q版修士：髮型 5 種、髮色 5 種、衣色 8 種、表情 3 種、頭飾 5 種、靈寵 4 種，可切回寫意版 | ✅ v0.9 |
| 原創水墨場景 6 個：雲海仙山、竹林幽境、月下靈湖、丹霞洞府、雷劫荒原、天外仙宮（依境界解鎖） | ✅ v0.9 |
| 洞府改版：修士坐在場景石台上，羊皮紙卡顯示「目前境界 ≫ 下一境界」與修煉狀態 | ✅ v0.9 |
| Email 登入、遊戲存檔雲端同步 | 之後版本 |
| 徽章牆、達標卡片 | 第 4–5 階段 |

> 遊戲存檔（修為、境界）目前存在手機瀏覽器；捷徑同步的只有步數與運動資料。清除 Safari 網站資料會一併刪除，請用「設定 › 備份」定期保存。

## 上線步驟（不需要 Mac，也不用安裝任何程式）

1. **建立 GitHub 帳號**：到 <https://github.com/signup> 註冊。
2. **建立儲存庫**：右上角「+」›「New repository」
   - Repository name：`i-workout-i-level-up`
   - 選 **Public**（GitHub Pages 免費方案需要公開）
   - 其他保持預設，按「Create repository」。
3. **上傳程式碼**：在新儲存庫頁面點「uploading an existing file」，把解壓縮後資料夾裡的**所有檔案與資料夾**（包含 `.github`）拖進去，按「Commit changes」。
   - 如果 `.github` 資料夾沒有被上傳，可改用 [GitHub Desktop](https://desktop.github.com/) 上傳。
4. **開啟 GitHub Pages**：儲存庫 › Settings › Pages › Source 選 **GitHub Actions**。
5. **等待自動發佈**：到 Actions 分頁，等「Deploy to GitHub Pages」出現綠色勾勾（約 1–2 分鐘）。
   - 若是第一次上傳時 Pages 還沒開，可在 Actions 分頁選該流程按「Run workflow」重跑。
6. **在 iPhone 打開**：Safari 開 `https://<你的帳號>.github.io/i-workout-i-level-up/` › 分享按鈕 ›「加入主畫面」。

之後每次修改並 push 到 `main`，網站就會自動更新。

## 啟用 iPhone 捷徑同步（約 15 分鐘，免費）

完成上面的上線步驟後再做。全部在瀏覽器操作。

1. **建立 Supabase 專案**：到 <https://supabase.com> 用 GitHub 帳號登入 › New project
   - Name：`i-workout-i-level-up`；Region：Northeast Asia (Tokyo)
   - 設一組資料庫密碼（記下來即可，之後不會用到）
2. **建立資料表**：左側 SQL Editor › New query › 貼上 `supabase/migrations/0001_init.sql` 全部內容 › Run。
3. **開啟匿名登入**：Authentication › Sign In / Providers › 打開「Allow anonymous sign-ins」› Save。
4. **抄下三個值**（Project Settings › API / API Keys）：
   - Project URL，例如 `https://abcdefghijklmnopqrst.supabase.co`
   - anon（或 publishable）公開金鑰
   - Project ref：網址中間那 20 個字母，例如 `abcdefghijklmnopqrst`
5. **建立部署用權杖**：<https://supabase.com/dashboard/account/tokens> › Generate new token，複製起來。
6. **填進 GitHub**：儲存庫 › Settings › Secrets and variables › Actions
   - Variables 分頁 › New repository variable：`SUPABASE_URL`、`SUPABASE_ANON_KEY`、`SUPABASE_PROJECT_REF`
   - Secrets 分頁 › New repository secret：`SUPABASE_ACCESS_TOKEN`（第 5 步的權杖）
7. **部署**：Actions › 「Deploy Supabase functions」› Run workflow；完成後再執行「Deploy to GitHub Pages」› Run workflow。
8. **設定捷徑**：打開遊戲 › 設定 › 連結 iPhone 健康 › 產生網址，照畫面上的步驟製作捷徑（詳見 [shortcuts/README.md](shortcuts/README.md)）。

> 公開金鑰（anon / publishable）本來就會放在網頁裡，可以公開；`SUPABASE_ACCESS_TOKEN` 與 service role 金鑰絕對不要放進程式碼。
> Supabase 免費專案長時間沒有任何使用可能被暫停，每天的捷徑同步通常就能維持運作；若被暫停，到 Supabase 儀表板按恢復即可。

## 啟用餐點照片 AI 估算（選用）

餐點照片由雲端函式 `analyze-meal` 交給 Claude 視覺模型估算；照片只用在當次估算、不會儲存，每人每天最多 20 次。

1. 到 [console.anthropic.com](https://console.anthropic.com) 建立 API 金鑰並儲值（按用量計費，一張照片約新台幣 0.1–0.5 元）。
2. Supabase › Edge Functions › **Secrets** › 新增 `ANTHROPIC_API_KEY`，值貼上金鑰。
3. （選用）新增 `ANTHROPIC_MODEL` 可改用其他模型，預設 `claude-haiku-5-5`。

沒有設定金鑰時，遊戲會自動改為手動輸入。

## 在電腦上開發（選用）

需要 [Node.js](https://nodejs.org/) 22 LTS。

```bash
npm install
npm run dev      # 開發伺服器；同一個 Wi-Fi 的 iPhone 可用終端機顯示的 Network 網址測試
npm test         # 執行遊戲規則測試
npm run build    # 產生正式版到 dist/
```

## 專案結構

```
packages/game-core/   遊戲規則（境界、任務判定、連續天數、徒手菜單）＋ 測試
                      之後網頁與 Supabase 函式共用同一份
src/                  React 網頁
  state/              存檔與遊戲動作
  screens/            洞府、任務、淬體功法、紀錄、設定、入門
  components/         修士人物（Chibi、Cultivator）、突破動畫（Breakthrough）
  figure/             立體修士的造型零件與繪製（three.js）
public/               manifest、service worker、圖示
src/cloud/            Supabase 連線、自動抓取同步資料
supabase/migrations/  雲端資料表與權限
supabase/functions/   sync-health（接收捷徑資料）、create-sync-token（產生金鑰）
shortcuts/            iPhone 捷徑製作教學與傳送格式
.github/workflows/    自動測試與部署
```

## 調整遊戲數值

所有數值與名稱（升級公式、境界、功課修為、門檻、每日上限、連續加成）都在
`packages/game-core/config.ts`，改完執行 `npm test` 確認沒有破壞規則。

## 行功地圖說明

- 地圖底圖使用 OpenStreetMap 官方免費圖磚（tile.openstreetmap.org），需遵守其使用政策：保留出處標示、不預先下載或離線快取；使用者變多時請改用自架或付費圖磚，網址集中在 `src/gps/TrackMap.tsx` 的 `TILE_URL`。
- iPhone 鎖定螢幕後網頁會暫停定位，行功時請讓螢幕保持亮著（遊戲會嘗試自動防止螢幕變暗）。
- 想鎖螢幕走路：用可背景錄製的 App（例如免費的 Open GPX Tracker）錄路線，結束後「儲存到檔案」，再到遊戲「紀錄 › 匯入 GPX 路線」。Strava 的 GPX 需從 strava.com 網頁版活動頁「⋯ › Export GPX」下載。
- 匯入時會濾掉訊號跳點、扣掉停留時間；同一條路線不能重複匯入。
- 軌跡只存在手機的瀏覽器，最多保留 30 筆。

## 安全提醒

本遊戲鼓勵日常活動，不提供醫療建議。運動中如有不適請立即停止；有疾病、懷孕或受傷者請先詢問醫師。
