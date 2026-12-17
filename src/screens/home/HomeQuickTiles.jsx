import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { hubText } from "./homeHubLang";
import { MONO, amber } from "./HomeUi";

// BreakoutPro - home/HomeQuickTiles.jsx
// Quick Access Suite of the Market Intelligence Home: 6 slim terminal keys
// (icon, short amber code, name; the one-line description is the tooltip),
// each opening Breakout Pro's own screen (no other brands' names or logos):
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
    { id:"scan", code:"SCR", icon:"scan", t:tx.tScreener, s:tx.tScreenerSub, col:c.up, act:function(){ go("scan"); } },
    { id:"options", code:"OPL", icon:"options", t:tx.tOptions, s:tx.tOptionsSub, col:c.blue, act:function(){ if(props.onOptions) props.onOptions(null); } },
    { id:"fiidii", code:"FLW", icon:"flow", t:tx.tSector, s:tx.tSectorSub, col:"#8B5CF6", act:function(){ go("fiidii"); } },
    { id:"news", code:"NWS", icon:"news", t:tx.tNews, s:tx.tNewsSub, col:c.warn, act:function(){ go("news"); } },
    { id:"chart", code:"CHT", icon:"chart", t:tx.tChart, s:tx.tChartSub, col:"#06B6D4", act:function(){ go("chart"); }, extra:{ t:"R:R", title:tx.tRr, act:function(){ go("tools"); } } },
    { id:"academy", code:"ACD", icon:"academy", t:tx.tAcademy, s:tx.tAcademySub, col:"#EAB308", act:function(){ go("academy"); } }
  ];
  var am = amber(c);
  return (
    <div data-testid="home-quick-tiles" aria-label={tx.tilesTitle} style={{minWidth:0}}>
      <div style={{display:"grid",gridTemplateColumns:"repeat(" + cols + ", minmax(0, 1fr))",gap:6}}>
        {tiles.map(function(t){
          return (
            <div key={t.id} role="button" tabIndex={0} onClick={t.act} title={t.t + " - " + t.s}
              onKeyDown={function(e){ if(e.key == "Enter" || e.key == " "){ e.preventDefault(); t.act(); } }}
              style={{display:"flex",alignItems:"center",gap:8,padding:"6px 8px",minHeight:42,background:c.card,border:"1px solid "+c.border,borderBottom:"2px solid "+t.col,borderRadius:4,cursor:"pointer",minWidth:0,boxSizing:"border-box",outline:"none"}}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={t.col} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0}}><path d={ICONS[t.icon]}/></svg>
              <span style={{display:"flex",flexDirection:"column",minWidth:0,flex:1}}>
                <span style={{fontFamily:MONO,fontSize:9,fontWeight:800,letterSpacing:0.6,color:am}}>{t.code}</span>
                <span style={{fontSize:12,fontWeight:800,color:c.text1,lineHeight:1.2,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{t.t}</span>
              </span>
              {t.extra ? (
                <button type="button" title={t.extra.title} onClick={function(e){ e.stopPropagation(); t.extra.act(); }}
                  style={{flexShrink:0,background:"none",border:"1px solid "+c.border,borderRadius:3,padding:"0 5px",fontSize:10,fontWeight:800,color:c.blue,cursor:"pointer",fontFamily:MONO,lineHeight:"16px"}}>{t.extra.t}</button>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
