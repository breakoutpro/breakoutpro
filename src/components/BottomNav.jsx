import { useTheme } from "../theme/ThemeProvider";
import { moreItemsFor } from "./MainNav";

// BreakoutPro - components/BottomNav.jsx
// Dec 24 (his ask, like Bloomberg / Investing.com): a clean fixed 5-icon bottom bar on phones,
// shown after login: Home | Markets | Scanner | Watchlist | More.
// Dec 24 follow-up (his ask): this is the ONLY navigation on phone and tablet (the top tab row is
// gone). More is marked active on the places it holds (Options, FII/DII, News, Portfolio, tools). The active item is dark and
// bold, the rest grey. More opens the side menu (the 5 tools, Portfolio and quick actions).
// props: tab, setTab, onMore
// Rules: no backtick, no triple-equals, ASCII only.

export var BOTTOM_NAV = [
  { id:"home", label:"Home", match:["home"] },
  { id:"markets", label:"Markets", match:["markets", "indices", "heatmap", "sector", "globalmarketspro", "global"] },
  { id:"scan", label:"Scanner", match:["scan", "scanner", "breakoutscan", "signals"] },
  { id:"watchlist", label:"Watchlist", match:["watchlist", "smartwatch"] },
  { id:"more", label:"More", match:moreItemsFor().map(function(m){ return m.id; }).concat(["fiidiipro", "oi", "optsellhub", "more"]) }
];

export var BOTTOM_NAV_H = 58;

function Icon(props){
  var col = props.color, id = props.id;
  var a = { width:22, height:22, viewBox:"0 0 24 24", fill:"none", stroke:col, strokeWidth:2, strokeLinecap:"round", strokeLinejoin:"round", "aria-hidden":true };
  if(id == "home") return <svg {...a}><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h5v-6h4v6h5V9.5"/></svg>;
  if(id == "markets") return <svg {...a}><path d="M4 20V11"/><path d="M10 20V5"/><path d="M16 20v-7"/><path d="M22 20H2"/></svg>;
  if(id == "scan") return <svg {...a}><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/><path d="M8 12.5l2-2.5 2 1.5 2-3"/></svg>;
  if(id == "watchlist") return <svg {...a}><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.5 9.7l5.9-.9z"/></svg>;
  return <svg {...a}><path d="M4 6h16M4 12h16M4 18h16"/></svg>;
}

export default function BottomNav(props){
  var c = useTheme().c;
  var tab = props.tab || "home";
  var setTab = props.setTab || function(){};
  return (
    <nav data-testid="bottom-nav" aria-label="Bottom" style={{flexShrink:0,height:BOTTOM_NAV_H,display:"flex",alignItems:"stretch",background:c.bg,borderTop:"1px solid " + c.border,
      paddingBottom:"env(safe-area-inset-bottom)",boxSizing:"content-box"}}>
      {BOTTOM_NAV.map(function(n){
        var act = n.match.indexOf(tab) >= 0;
        var col = act ? c.text1 : c.text3;
        return (
          <button key={n.id} type="button" aria-current={act ? "page" : undefined} aria-label={n.label}
            onClick={function(){ if(n.id == "more"){ if(props.onMore) props.onMore(); return; } if(!act) setTab(n.id); }}
            style={{flex:1,minWidth:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:3,background:"none",border:"none",cursor:"pointer",fontFamily:"inherit",padding:"4px 0"}}>
            <Icon id={n.id} color={col}/>
            <span style={{fontSize:11,fontWeight:act ? 800 : 600,color:col,letterSpacing:0.1}}>{n.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
