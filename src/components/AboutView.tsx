import { formatDate } from "../lib/ui";
import type { GameData } from "../types";

interface Props {
  data: GameData;
  counts: Record<string, number>;
}

export default function AboutView({ data, counts }: Props) {
  return (
    <div>
      <div className="page-intro">
        <h1>資料來源與說明</h1>
        <p>本站的每一筆數值都來自 Monster Hunter Now 官方繁中網站的攻略資料，並在離線階段轉換成結構化資料。</p>
      </div>

      <div className="about-grid">
        <section className="card panel">
          <div className="panel-head">
            <h3>資料概況</h3>
          </div>
          <div className="panel-body">
            <ul className="fact-list">
              <li>
                <span>資料來源</span>
                <b>
                  <a href="https://monsterhunternow.com/zh" target="_blank" rel="noreferrer">
                    monsterhunternow.com/zh
                  </a>
                </b>
              </li>
              <li>
                <span>資料更新</span>
                <b>{formatDate(data.meta.generatedAt)}</b>
              </li>
              <li>
                <span>網站原始碼</span>
                <b>
                  <a href="https://github.com/taishihwei/mhn-set-builder" target="_blank" rel="noreferrer">
                    GitHub・mhn-set-builder
                  </a>
                </b>
              </li>
              <li>
                <span>防具</span>
                <b>{counts.armor ?? 0} 件</b>
              </li>
              <li>
                <span>武器</span>
                <b>{counts.weapons ?? 0} 把</b>
              </li>
              <li>
                <span>技能</span>
                <b>{counts.skills ?? 0} 個</b>
              </li>
              <li>
                <span>魔物</span>
                <b>{counts.monsters ?? 0} 隻</b>
              </li>
              <li>
                <span>漂流石</span>
                <b>{counts.driftstones ?? 0} 種</b>
              </li>
            </ul>
          </div>
        </section>

        <section className="card panel">
          <div className="panel-head">
            <h3>計算方式</h3>
          </div>
          <div className="panel-body prose" style={{ margin: 0 }}>
            <p style={{ marginTop: 0 }}>
              防禦力為五部位防具在目前級別與強化等級下的數值總和；攻擊力、屬性值與會心率取自武器該級別與等級的資料。
            </p>
            <p>
              技能合計會累加武器、五部位防具與漂移鑲嵌所提供的能力，超過上限時以綠色標示超額部分；技能效果文字取自官方網站各等級說明。
            </p>
            <p style={{ marginBottom: 0 }}>
              漂移鑲嵌的機率依官方漂流石權重換算，僅供參考，實際結果仍以遊戲內為準。
            </p>
          </div>
        </section>

        <section className="card panel">
          <div className="panel-head">
            <h3>資料更新流程</h3>
          </div>
          <div className="panel-body prose" style={{ margin: 0 }}>
            <p style={{ marginTop: 0 }}>
              官方網站改版時，只要重新執行專案內的抓取腳本，就會再次解析魔物、武器、防具、技能與漂流石資料，並重新產生網站使用的資料檔。
            </p>
            <p style={{ marginBottom: 0 }}>
              本站為玩家自製的非官方工具，與 Capcom、Niantic 無任何隸屬關係；遊戲名稱、圖像與資料版權屬原權利人所有。
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
