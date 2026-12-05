# MHN 配裝模擬器

線上版本：<https://taishihwei.github.io/mhn-set-builder/>

以《Monster Hunter Now》官方繁中網站（monsterhunternow.com/zh）的魔物、武器、防具、技能資料為基礎的配裝模擬器。可自由組合武器與頭、身、腕、腰、腳五部位防具，即時計算防禦力、攻擊力、屬性攻擊、會心率與技能總等級，並查詢魔物弱點作為配裝參考。

## 功能

- **武器選擇**：14 種武器類型、735 把武器，可依類型、系列、屬性與關鍵字篩選，並調整 G1–G10 級別與 Lv1–Lv5 強化等級。
- **五部位配裝**：360 件防具，每件可獨立設定級別與等級，並顯示該級別的防禦力、技能與漂移鑲嵌槽。
- **能力值總覽**：即時結算總防禦力、攻擊力、屬性值、會心率與 SP 技能。
- **技能統計**：彙整武器、防具與漂移鑲嵌的技能，標示上限並顯示各等級效果說明。
- **多技能搜尋**：可複選技能並以最高等級為預設目標，切換是否納入武器技能／漂流石技能後，搜尋 5 組完成率最高的防具組合；完成率為各目標技能實際達成等級（上限計算）除以目標等級總和。
- **漂移鑲嵌**：選擇漂流石種類後鑲嵌技能，並依官方權重顯示抽取機率。
- **魔物圖鑑**：70 隻魔物的弱點、屬性攻擊、棲息地、可破壞部位、狩獵提示與素材。
- **技能一覽**：141 個技能的等級效果，以及可習得該技能的防具來源。
- **儲存與分享**：配裝存於瀏覽器本機，並可透過網址分享同一套配裝。

## 資料來源與更新

所有數值皆來自官方繁中網站的攻略頁面。官方頁面把完整資料內嵌在 HTML 的 `<root-island>` 元素中，因此抓取腳本只需一般 HTTP 請求即可取得。

```bash
python3 scripts/scrape.py        # 魔物、武器、防具、技能清單 + 魔物詳情
python3 scripts/scrape_sp.py     # 各武器類型的 SP 技能名稱
python3 scripts/build_data.py    # 產生 public/data/game.json
```

`scripts/raw/` 是抓取結果快取（未納入版本控制），`public/data/game.json` 是網站實際載入的資料檔。

## 開發

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm build      # 產生 dist/
pnpm preview    # 預覽正式建置
```

技術：React 18、TypeScript、Vite。網站為純靜態輸出，可部署在任何靜態主機。

## 部署

目前由 `gh-pages` 分支發佈到 GitHub Pages；`main` 保存原始碼，`.github/workflows/deploy.yml` 保留為改用 Actions 時的手動流程。Vite 使用相對路徑（`base: "./"`），因此同時適用於 `https://<帳號>.github.io/<專案>/` 與自訂網域。

## 免責聲明

本專案為玩家自製的非官方工具，與 Capcom、Niantic 無任何隸屬關係。Monster Hunter Now 的名稱、圖像與遊戲資料版權屬原權利人所有。
