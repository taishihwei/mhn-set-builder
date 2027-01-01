# MHNice — Monster Hunter Now 社群配裝與配裝模擬器

線上版本：<https://mhnice.pages.dev>（鏡像：<https://taishihwei.github.io/mhn-set-builder/>）

收錄台灣玩家《Monster Hunter Now》實戰配裝並提供配裝模擬、魔物圖鑑、武器操作、技能一覽與漂流石期望值計算，手機優先設計。開啟網站預設進入「社群配裝」，重新載入會回到最後停留的頁籤；別人分享的 `#b=` 配裝連結則直接開啟配裝模擬，各頁籤也有可分享的 `?view=` 網址。

頁籤順序：社群配裝／配裝模擬／魔物圖鑑／武器操作／技能一覽／漂流石／資料來源。

## 功能

- **社群配裝**（預設首頁）：玩家分享的配裝資料庫（Cloudflare Pages Functions + D1），可依武器種類／關鍵字篩選、依最新或最多讚排序、按讚、一鍵套用到手動配裝；免註冊發布（暱稱可匿名），憑本機保存的刪除權杖刪自己的配裝，檢舉達門檻自動隱藏。站方整理收錄的配裝會以「FB社團」超連結連回原發文。架構與管理方式見 [docs/community-builds.md](docs/community-builds.md)。
- **技能搜尋**：複選目標技能（預設最高等級，可用 −／＋ 調整），勾選「包含漂流石技能」／「包含武器技能」（須先選定武器）後，搜尋 5 組完成率最高的防具組合；完成率為各目標技能實際達成等級（上限計算）除以目標等級總和。結果可一鍵「套用這組並手動調整」。
- **手動配裝**：緊湊列表版面，一張手機截圖即可看懂配裝＋漂流石＋技能合計。每列顯示裝備名稱與該件在目前級別的技能小字行；點裝備列換裝備，點風格標籤循環切換無風格／風格①／風格②，點漂流石標籤換鑲嵌技能。配裝可命名儲存於瀏覽器本機，也可透過網址（`#b=`）分享同一套配裝。
- **武器選擇**：14 種武器類型、827 把武器（含活動與希望系列武器，以 G10-5 名稱收錄），可依類型、系列、屬性、關鍵字篩選，操蟲棍另有獵蟲加成篩選；武器／防具清單依系列登場順序排列。可風格強化的武器（355 把）可選擇風格（每種武器類型 2 種，如威合／氣刃無雙斬），風格會記錄在配裝與分享網址中（風格強化數值尚未納入能力計算）。裝備名稱保留官方各級別名稱（含字尾數字）。
- **技能合計與詳情**：彙整武器、防具與漂流石的技能等級，以分段條區分裝備（金）與漂流石（藍）來源，標示目前／上限與超上限；排序為實際等級高到低、同級已滿等優先、再依技能名稱。點任一技能（手動配裝、搜尋結果、社群配裝卡片皆可）開啟底部詳情面板，顯示來源拆分與各等級效果說明。
- **魔物圖鑑**：73 隻魔物的弱點、屬性攻擊、棲息地、可破壞部位、狩獵提示與素材；手機版雙欄小卡、預設最新登場優先（可切換登場順序），上方有最新 8 隻魔物的快速列。素材區有「重點部位（破壞掉落）」：標出各稀有度素材可由破壞哪個部位取得（RARE6／RARE5 金色標示），資料彙整自 GameWith 與社群驗證，官方未公開掉落機率。
- **武器操作**：14 種武器類型的無風格／風格①／風格② 操作說明（官方 Helpshift 繁中／English／日本語原文），含主要動作、戰鬥訣竅與官方 YouTube 教學影片（點縮圖才載入播放）；主要動作卡附按法動畫圖示（點擊／長按蓄力／滑動方向／迴避／防禦／SP 按鈕逐步亮起），之後可逐段換成自錄 WebM 循環片段。
- **技能一覽**：156 個技能的分類、等級效果，以及可習得該技能的防具／武器／漂流石來源。
- **漂流石圖鑑＋期望值**：63 種漂流石（彩色 6 種、漂流純石 33 種、神秘漂流石 A–X 24 種）的技能池與機率；可複選目標技能，計算各石頭的單次機率、期望熔鍊次數、熔 N 次至少抽中一次的機率，以及 95% 把握所需的熔鍊次數。神秘漂流石僅列官方公布的注目技能，機率未公開，不估算期望值。
- **資料來源**：資料概況（武器／防具／技能／魔物／漂流石數量）、資料來源連結與資料更新日期。
- **多語系**：繁體中文／English／日本語 介面切換（標題列右側下拉，支援 `?lang=en`／`?lang=ja`，選擇會記住）；英文／日文裝備／技能／魔物名稱取自官方攻略站的名稱對照表（`public/data/locale-en.json`／`locale-ja.json`，活動裝備日文名全數查證、英文少數無官方名者 fallback 繁中），搜尋可同時用該語言或繁中名稱。
- **加入主畫面**：支援加到手機主畫面（名稱 MHNice、專屬圖示、獨立視窗開啟）。
- **SEO 與流量量測**：三語頁籤各自有 canonical／hreflang／社群預覽 metadata、robots 與 sitemap；build 時另預渲染 1002 個實體落地頁（魔物／武器操作／技能／漂流石 × 三語，`scripts/prerender.mjs`）供搜尋收錄，sitemap 共 1023 個 URL；Cloudflare Web Analytics 量測流量，站內關鍵動作另以不含個資的每日彙總事件記錄。設定與檢視方式見 [docs/seo-analytics.md](docs/seo-analytics.md)。

## 資料來源與更新

官方數值來自官方攻略站（繁中／英文／日文）的攻略頁面，頁面把完整資料內嵌在 HTML 的 `<root-island>` 元素中，抓取腳本只需一般 HTTP 請求。官方攻略站未收錄的活動／希望裝備、重盾擊技能與神秘漂流石，則由 `scripts/event_gear.json` 手動維護（數值以 GameWith 等來源查證，估計值與未查證名稱皆有標記），更新官方資料時會一併刷新 GameWith 活動裝備資料再合併，不會被官方更新洗掉。

```bash
python3 scripts/scrape.py        # 魔物、武器、防具、技能清單 + 魔物詳情（--locale en/ja 抓對照表）
python3 scripts/scrape_sp.py     # 各武器類型的 SP 技能名稱
python3 scripts/scrape_gamewith.py  # 活動裝備數值（GameWith）
python3 scripts/build_data.py    # 合併官方 + 活動裝備，產生 public/data/game.json
python3 scripts/build_locale.py  # 產生 public/data/locale-en.json／locale-ja.json
```

`scripts/raw/` 是抓取結果快取（未納入版本控制），`public/data/game.json` 是網站實際載入的資料檔；武器操作資料在 `public/data/weapon-guide.json`。完整更新流程與檢查清單見 [docs/data-update.md](docs/data-update.md)。

## 開發

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm test       # 核心邏輯與資料完整性測試（Vitest，117 項）
pnpm build      # 產生 dist/（含主畫面圖示產生）
pnpm preview    # 預覽正式建置
```

技術：React 18、TypeScript、Vite；社群配裝後端為 Cloudflare Pages Functions + D1（`functions/`）。前端為純靜態輸出，可部署在任何靜態主機（社群配裝 API 需 Pages Functions 或連回主站）。

## 部署

主要站台部署在 **Cloudflare Pages**（<https://mhnice.pages.dev>），GitHub Pages（<https://taishihwei.github.io/mhn-set-builder/>）為並行鏡像。推送到 `main` 後兩邊都會自動建置部署：Cloudflare Pages 執行 `pnpm test && pnpm build` 後發佈 `dist/`；GitHub Pages 由 `.github/workflows/deploy.yml`（GitHub Actions）執行測試與建置，再透過 `actions/upload-pages-artifact` 與 `actions/deploy-pages` 發佈，不需手動推送任何分支。

舊的 `gh-pages` 分支已不再使用（最後更新於 2026-12-05），保留僅供歷史參考。Vite 使用相對路徑（`base: "./"`），因此同時適用於根目錄（pages.dev／自訂網域）與 `https://<帳號>.github.io/<專案>/` 子路徑。

## 免責聲明

本專案為玩家自製的非官方工具，與 Capcom、Niantic 無任何隸屬關係。Monster Hunter Now 的名稱、圖像與遊戲資料版權屬原權利人所有。
