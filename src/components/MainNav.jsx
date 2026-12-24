import { useState } from "react";
import { useTheme } from "../theme/ThemeProvider";

// BreakoutPro - components/MainNav.jsx
// ONE top navigation row for the whole app (Dec 18, his ask). It replaces
// the two bars that showed the same places twice ("Home, Markets, Scanner,
// Options, Portfolio, More" in the header and "Overview, Indices, FII/DII,
// Options, News" under it) and the phone's bottom bar.
// Order: Home | Markets | Scanner | Options | FII/DII | News | More
// Dec 24 (his ask, Bloomberg India look): exactly Home | Markets | Scanner | Options | FII/DII |
// News in a clean white (Light) / charcoal (Dark) tab row: bold dark active label with an underline,
// grey inactive labels, no pill boxes. Portfolio moved into More (laptop dropdown, phone menu);
// the phone's 5-icon bottom bar (BottomNav.jsx) carries Watchlist and More.
//  - variant "header": laptop / desktop, inside the top header; More opens a
//    dropdown with the secondary tools.
//  - variant "row": phone / tablet, a slim row under the header that scrolls
//    sideways; More opens the side menu (props.onMore).
// props: tab, setTab, variant, onMore, isAdmin, pad / font (header button size, from GlobalHeader)
// Rules: no backtick, no triple-equals, ASCII only, theme via useTheme().

// Dec 24 follow-up (his ask: "paina tabs, kindha tabs rendu" was confusing): ONE set of places
// everywhere, the same as the phone's bottom bar: Home | Markets | Scanner | Watchlist | More.
// Phone and tablet show only the bottom bar (BottomNav.jsx); laptop shows these in the header row.
// Options, FII/DII and News moved into More (and sit as quick links on Home).
export var MAIN_NAV = [
  { id:"home", label:"Home", match:["home"] },
  { id:"markets", label:"Markets", match:["markets", "indices", "heatmap", "sector", "rotation", "globalmarketspro", "global"] },
  { id:"scan", label:"Scanner", match:["scan", "scanner", "breakoutscan", "signals"] },
  { id:"watchlist", label:"Watchlist", match:["watchlist", "smartwatch"] }
];

// Places in the More menu before the 5 tools: the three that left the top row, and Portfolio.
export var MORE_EXTRA = [
  { label:"Options", id:"optionsintelpro", sub:"OI buildup, payoff and Max Pain in one place" },
  { label:"FII / DII", id:"fiidii", sub:"Daily cash flows of FIIs and DIIs" },
  { label:"News", id:"news", sub:"Indian market headlines with Good / Bad filter" },
  { label:"Portfolio", id:"portfolio", sub:"Your holdings with live prices" }
];

export var MORE_ITEMS = [
  { label:"Paper Trading & Journal", id:"practice", sub:"Practice trades and your trade log in one place" },
  { label:"Market Heatmap & Sector Rotation", id:"heatrotation", sub:"Who is moving, and which sectors lead" },
  { label:"Economic Calendar & Corporate Actions", id:"calendar", sub:"Results, RBI and Fed dates, dividends" },
  { label:"Trading Calculators", id:"calculators", sub:"Position size, brokerage and margin" },
  { label:"Settings & Subscription", id:"account", sub:"Preferences, plan and all tools" },
  { label:"Disclaimer", id:"disclaimer", sub:"Full SEBI disclaimer" }
];

export function moreItemsFor(){
  return MORE_EXTRA.concat(MORE_ITEMS);
}

export function navActive(item, tab){ return item.match.indexOf(tab || "home") >= 0; }

export default function MainNav(props){
  var c = useTheme().c;
  var tab = props.tab || "home";
  var setTab = props.setTab || function(){};
  var header = props.variant == "header";
  var [moreOpen, setMoreOpen] = useState(false);
  var font = props.font || (header ? 14 : 14.5);
  var all = moreItemsFor();
  var moreAct = all.some(function(m){ return m.id == tab; });
  // header = laptop / desktop tab row (More opens a dropdown); row = phone / tablet (More opens
  // the side menu through props.onMore, or is left out when the bottom bar carries More).
  function tabBtn(id, label, act, onClick, extra){
    return (
      <button key={id} type="button" aria-current={act ? "page" : undefined} onClick={onClick} {...(extra || {})}
        style={{flex:"0 0 auto",background:"none",border:"none",borderBottom:"2.5px solid " + (act ? c.text1 : "transparent"),marginBottom:-1,padding:header ? "11px 14px 10px" : "12px 11px 10px",
          cursor:"pointer",fontFamily:"inherit",fontSize:font,fontWeight:act ? 800 : 600,color:act ? c.text1 : c.text3,whiteSpace:"nowrap",letterSpacing:-0.1}}>{label}</button>
    );
  }
  return (
    <nav data-testid="main-nav" aria-label="Main" style={{display:"flex",alignItems:"stretch",gap:header ? 4 : 0,overflowX:header ? "visible" : "auto",scrollbarWidth:"none",WebkitOverflowScrolling:"touch",
      borderBottom:"1px solid " + c.border,background:c.bg,padding:header ? "0 " + (props.padX || 16) + "px" : "0 4px",boxSizing:"border-box",flexShrink:0,position:"relative"}}>
      {MAIN_NAV.map(function(n){
        var act = navActive(n, tab);
        return tabBtn(n.id, n.label, act, function(){ if(!act || header) setTab(n.id); });
      })}
      {header ? (
        <div style={{position:"relative",display:"flex"}}>
          {tabBtn("more", "More \u25BE", moreAct, function(){ setMoreOpen(function(p){ return !p; }); },
            { onBlur:function(){ setTimeout(function(){ setMoreOpen(false); }, 150); }, "aria-haspopup":"menu", "aria-expanded":moreOpen })}
          {moreOpen ? (
            <div role="menu" style={{position:"absolute",top:"100%",left:0,width:300,background:c.card,border:"1px solid " + c.border,borderRadius:8,overflow:"hidden",zIndex:30,boxShadow:"0 8px 24px rgba(0,0,0,0.25)",padding:"4px 0"}}>
              {all.map(function(n){
                var on = tab == n.id;
                return <button key={n.id} type="button" role="menuitem" onMouseDown={function(){ setTab(n.id); }}
                  style={{width:"100%",boxSizing:"border-box",background:on ? c.blueSoft : "none",border:"none",textAlign:"left",padding:"9px 14px",cursor:"pointer",fontFamily:"inherit",display:"block"}}>
                  <span style={{display:"block",fontSize:13,fontWeight:700,color:on ? c.blue : c.text1}}>{n.label}</span>
                  <span style={{display:"block",fontSize:11,color:c.text3,marginTop:2}}>{n.sub}</span>
                </button>;
              })}
            </div>
          ) : null}
        </div>
      ) : null}
      {!header && props.onMore ? tabBtn("more", "More \u25BE", moreAct, props.onMore) : null}
    </nav>
  );
}
