# MHN 配裝模擬器

線上版本：<https://mhnice.pages.dev>（鏡像：<https://taishihwei.github.io/mhn-set-builder/>）

以《Monster Hunter Now》官方繁中網站（monsterhunternow.com/zh）的魔物、武器、防具、技能資料為基礎的配裝模擬器。可自由組合武器與頭、身、腕、腰、腳五部位防具，即時計算防禦力、攻擊力、屬性攻擊、會心率與技能總等級，並查詢魔物弱點作為配裝參考。

## 功能

- **武器選擇**：14 種武器類型、827 把武器，可依類型、系列、屬性與關鍵字篩選，並調整 G1–G10 級別與 Lv1–Lv5 強化等級；可風格強化的武器（355 把）可篩選並選擇風格（每種武器類型 2 種，如威合／氣刃無雙斬），風格會記錄在配裝與分享網址中（風格強化數值尚未納入能力計算）。
- **五部位配裝**：技能搜尋會從 400 件防具中產生五部位最佳組合，並將套用結果帶入能力值、技能與漂移鑲嵌統計。
- **能力值總覽**：即時結算總防禦力、攻擊力、屬性值、會心率與 SP 技能。
- **技能統計**：彙整武器、防具與漂移鑲嵌的技能，標示上限並顯示各等級效果說明。
- **多技能搜尋**：可複選技能並以最高等級為預設目標；勾選「包含武器技能」後，必須先選定武器，搜尋結果會固定使用該武器，再切換是否納入漂流石技能，最後搜尋 5 組完成率最高的防具組合。完成率為各目標技能實際達成等級（上限計算）除以目標等級總和。
- **漂移鑲嵌**：選擇漂流石種類後鑲嵌技能，並依官方權重顯示抽取機率。
- **魔物圖鑑**：73 隻魔物的弱點、屬性攻擊、棲息地、可破壞部位、狩獵提示與素材。
- **技能一覽**：155 個技能的等級效果，以及可習得該技能的防具來源。
- **漂流石圖鑑＋期望值**：39 種漂流石（彩色漂流石 6 種、漂流純石 33 種）的技能池與機率；可複選目標技能，計算各石頭的單次機率、期望熔鍊次數、熔 N 次至少抽中一次的機率，以及 95% 把握所需的熔鍊次數。
- **儲存與分享**：配裝存於瀏覽器本機，並可透過網址分享同一套配裝。
- **從圖片匯入**：手動配裝可上傳繁中配裝圖卡截圖（mhnow.me／mhn.quest 等），以裝置端 OCR（Tesseract.js，圖片不上傳；首次需下載約 14MB 繁中語言包）＋裝備字典比對解析，確認後填入武器、防具、Grade、風格與漂流石技能。
- **社群配裝**：玩家分享的配裝資料庫（Cloudflare Pages Functions + D1），可依武器種類／關鍵字篩選、按讚、一鍵套用到手動配裝；免註冊發布（暱稱可匿名），憑本機保存的刪除權杖刪自己的配裝，檢舉達門檻自動隱藏。架構與管理方式見 [docs/community-builds.md](docs/community-builds.md)。
- **多語系**：繁體中文／English／日本語 介面切換（標題列右側下拉，支援 `?lang=en`／`?lang=ja`）；英文／日文裝備／技能／魔物名稱取自官方攻略站的名稱對照表（`public/data/locale-en.json`／`locale-ja.json`，活動裝備日文名全數查證、英文少數無官方名者 fallback 繁中），搜尋可同時用該語言或繁中名稱。

## 資料來源與更新

所有數值皆來自官方繁中網站的攻略頁面。官方頁面把完整資料內嵌在 HTML 的 `<root-island>` 元素中，因此抓取腳本只需一般 HTTP 請求即可取得。

```bash
python3 scripts/scrape.py        # 魔物、武器、防具、技能清單 + 魔物詳情
python3 scripts/scrape_sp.py     # 各武器類型的 SP 技能名稱
python3 scripts/build_data.py    # 產生 public/data/game.json
```

`scripts/raw/` 是抓取結果快取（未納入版本控制），`public/data/game.json` 是網站實際載入的資料檔。完整更新流程與檢查清單見 [docs/data-update.md](docs/data-update.md)。

## 開發

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm test       # 核心邏輯與資料完整性測試（Vitest）
pnpm build      # 產生 dist/
pnpm preview    # 預覽正式建置
```

技術：React 18、TypeScript、Vite。網站為純靜態輸出，可部署在任何靜態主機。

## 部署

主要站台部署在 **Cloudflare Pages**（<https://mhnice.pages.dev>），GitHub Pages（<https://taishihwei.github.io/mhn-set-builder/>）為並行鏡像。推送到 `main` 後兩邊都會自動建置部署：Cloudflare Pages 執行 `pnpm test && pnpm build` 後發佈 `dist/`；GitHub Pages 由 `.github/workflows/deploy.yml`（GitHub Actions）執行測試與建置，再透過 `actions/upload-pages-artifact` 與 `actions/deploy-pages` 發佈，不需手動推送任何分支。

舊的 `gh-pages` 分支已不再使用（最後更新於 2026-12-05），保留僅供歷史參考。Vite 使用相對路徑（`base: "./"`），因此同時適用於根目錄（pages.dev／自訂網域）與 `https://<帳號>.github.io/<專案>/` 子路徑。

## 免責聲明

本專案為玩家自製的非官方工具，與 Capcom、Niantic 無任何隸屬關係。Monster Hunter Now 的名稱、圖像與遊戲資料版權屬原權利人所有。
