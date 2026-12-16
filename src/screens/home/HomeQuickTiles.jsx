import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { hubText } from "./homeHubLang";

// BreakoutPro - home/HomeQuickTiles.jsx
// Quick Access Suite of the Market Intelligence Home: 6 crisp tiles, each
// opening Breakout Pro's own screen (no other brands' names or logos):
//   Pro Screener         -> "scan"      (Signal Matrix scanner)
//   Options Lab          -> Options Intelligence Pro (onOptions)
//   Sector & FII/DII     -> "fiidii"    (FII / DII + Sector Rotation)
//   Market News          -> "news"
//   Chart & R:R Terminal -> "chart"     (small R:R chip -> "tools")
//   Trading Academy      -> "academy"
// props: setTab, onOptions, cols (grid columns, default 6)
// Rules: no backtick, no triple-equals, ASCII only.

var ICONS = {
  scan:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM17.5 14v7M14 17.5h7",
  options:"M4 19V5M4 19h16M8 15l4-6 3 4 4-7",
  flow:"M3 12h4l3-8 4 16 3-8h4",
  news:"M4 5h13v14H4zM17 8h3v9a2 2 0 0 1-2 2M7 9h7M7 13h7M7 16h4",
  chart:"M7 4v16M17 4v16M5 8h4v6H5zM15 10h4v5h-4z",
  academy:"M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5"
};

export default function HomeQuickTiles(props){
  var c = useTheme().c;
  var tx = hubText(useLang());
  var go = props.setTab || function(){};
  var cols = props.cols || 6;
  var tiles = [
    { id:"scan", icon:"scan", t:tx.tScreener, s:tx.tScreenerSub, col:c.up, act:function(){ go("scan"); } },
    { id:"options", icon:"options", t:tx.tOptions, s:tx.tOptionsSub, col:c.blue, act:function(){ if(props.onOptions) props.onOptions(null); } },
    { id:"fiidii", icon:"flow", t:tx.tSector, s:tx.tSectorSub, col:"#8B5CF6", act:function(){ go("fiidii"); } },
    { id:"news", icon:"news", t:tx.tNews, s:tx.tNewsSub, col:c.warn, act:function(){ go("news"); } },
    { id:"chart", icon:"chart", t:tx.tChart, s:tx.tChartSub, col:"#06B6D4", act:function(){ go("chart"); }, extra:{ t:tx.tRr, act:function(){ go("tools"); } } },
    { id:"academy", icon:"academy", t:tx.tAcademy, s:tx.tAcademySub, col:"#EAB308", act:function(){ go("academy"); } }
  ];
  return (
    <div data-testid="home-quick-tiles">
      <div style={{fontSize:13,fontWeight:800,color:c.text1,margin:"2px 2px 8px"}}>{tx.tilesTitle}</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(" + cols + ", minmax(0, 1fr))",gap:10}}>
        {tiles.map(function(t){
          return (
            <div key={t.id} role="button" tabIndex={0} onClick={t.act}
              onKeyDown={function(e){ if(e.key == "Enter" || e.key == " "){ e.preventDefault(); t.act(); } }}
              style={{display:"flex",flexDirection:"column",gap:6,padding:"12px 12px",background:c.card,border:"1px solid "+c.border,borderRadius:12,cursor:"pointer",minWidth:0,boxSizing:"border-box",outline:"none"}}>
              <span style={{width:32,height:32,borderRadius:9,display:"flex",alignItems:"center",justifyContent:"center",border:"1px solid "+t.col}}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={t.col} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[t.icon]}/></svg>
              </span>
              <span style={{fontSize:13,fontWeight:800,color:c.text1,lineHeight:1.25}}>{t.t}</span>
              <span style={{fontSize:11,color:c.text2,lineHeight:1.35}}>{t.s}</span>
              {t.extra ? (
                <button type="button" onClick={function(e){ e.stopPropagation(); t.extra.act(); }}
                  style={{alignSelf:"flex-start",background:"none",border:"1px solid "+c.border,borderRadius:12,padding:"2px 8px",fontSize:10,fontWeight:800,color:c.blue,cursor:"pointer",fontFamily:"inherit"}}>{t.extra.t} &#8250;</button>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
