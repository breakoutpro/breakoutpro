import { useState, useEffect, useRef } from "react";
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

// Dec 25 (his ask, laptop only): More opens a small two-column menu - TRADE | TOOLS, an icon and
// the name on one line (no description), and one row under it: Scalper Mode | Voice Co-Pilot |
// Theme | Settings | Disclaimer | Logout. Every place of the phone's More menu is here too.
// It closes on a click outside it and on Esc. The phone's side menu is not changed.
export var MORE_COLUMNS = [
  { head:"TRADE", items:[
    { id:"optionsintelpro", label:"Options", icon:"options" },
    { id:"fiidii", label:"FII / DII", icon:"flows" },
    { id:"news", label:"News", icon:"news" },
    { id:"portfolio", label:"Portfolio", icon:"wallet" }
  ] },
  { head:"TOOLS", items:[
    { id:"heatrotation", label:"Heatmap & Sectors", icon:"grid" },
    { id:"calendar", label:"Economic Calendar", icon:"calendar" },
    { id:"calculators", label:"Calculators", icon:"calc" },
    { id:"practice", label:"Paper Trading & Journal", icon:"journal" }
  ] }
];
export var MORE_ROW = [
  { id:"scalper", label:"Scalper Mode" },
  { id:"voice", label:"Voice Co-Pilot" },
  { id:"theme", label:"Theme" },
  { id:"account", label:"Settings" },
  { id:"disclaimer", label:"Disclaimer" },
  { id:"logout", label:"Logout" }
];

var ICON_PATHS = {
  options:"M4 19V5M4 19h16M8 15l3-4 3 2 5-6",
  flows:"M7 4v16M7 4l-3 3M7 4l3 3M17 20V4M17 20l-3-3M17 20l3-3",
  news:"M5 5h11v14H5zM16 9h3v8a2 2 0 01-2 2M8 9h5M8 12h5M8 15h3",
  wallet:"M4 7h14a2 2 0 012 2v8a2 2 0 01-2 2H4zM4 7l11-3v3M16 13h2",
  grid:"M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  calendar:"M5 6h14v14H5zM5 10h14M9 3v5M15 3v5",
  calc:"M6 3h12v18H6zM9 7h6M9 12h1M14 12h1M9 16h1M14 16h1",
  journal:"M6 4h11a1 1 0 011 1v15H7a1 1 0 01-1-1zM9 8h6M9 12h6M9 16h3",
  settings:"M12 9a3 3 0 100 6 3 3 0 000-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1",
  logout:"M10 5H5v14h5M14 8l4 4-4 4M18 12H9"
};
function MenuIcon(props){
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{flexShrink:0}}><path d={ICON_PATHS[props.name] || ICON_PATHS.grid}/></svg>;
}

export function navActive(item, tab){ return item.match.indexOf(tab || "home") >= 0; }

// Dec 28 (his ask, laptop only): the menu in one line, nothing hidden that has room -
//   Home | Markets | Scanner | Watchlist | Options | Heatmap & Sectors | FII/DII | News | More
// and More keeps only the rarely used: Portfolio, Economic Calendar, Calculators, Paper Trading,
// Settings, Logout. The phone menu is not changed.
export var LAPTOP_EXTRA = [
  { id:"optionsintelpro", label:"Options", match:["optionsintelpro", "oi", "optsellhub", "optsell", "expiryalerts"] },
  { id:"heatrotation", label:"Heatmap & Sectors", match:["heatrotation", "marketheatmap"] },
  { id:"fiidii", label:"FII/DII", match:["fiidii", "fiidiipro"] },
  { id:"news", label:"News", match:["news", "newsstudio"] }
];
export var LAPTOP_MORE = [
  { id:"portfolio", label:"Portfolio", icon:"wallet" },
  { id:"calendar", label:"Economic Calendar", icon:"calendar" },
  { id:"calculators", label:"Calculators", icon:"calc" },
  { id:"practice", label:"Paper Trading", icon:"journal" },
  { id:"account", label:"Settings", icon:"settings" },
  { id:"logout", label:"Logout", icon:"logout" }
];

export default function MainNav(props){
  var c = useTheme().c;
  var tab = props.tab || "home";
  var setTab = props.setTab || function(){};
  var header = props.variant == "header";
  var [moreOpen, setMoreOpen] = useState(false);
  var theme = useTheme();
  var boxRef = useRef(null);
  // Laptop More menu: a click outside it or Esc closes it.
  useEffect(function(){
    if(!moreOpen) return undefined;
    function onDown(e){ if(boxRef.current && !boxRef.current.contains(e.target)) setMoreOpen(false); }
    function onKey(e){ if(e.key == "Escape") setMoreOpen(false); }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return function(){ document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [moreOpen]);
  function pick(id){
    setMoreOpen(false);
    if(id == "theme"){ theme.setTheme(theme.c.scheme == "dark" ? "light" : "dark"); return; }
    if(id == "logout"){ if(props.onLogout) props.onLogout(); return; }
    setTab(id);
  }
  var font = props.font || (header ? 14 : 14.5);
  var all = moreItemsFor();
  var moreAct = header ? LAPTOP_MORE.some(function(m){ return m.id == tab; }) : all.some(function(m){ return m.id == tab; });
  var tabs = header ? MAIN_NAV.concat(LAPTOP_EXTRA) : MAIN_NAV;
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
      {tabs.map(function(n){
        var act = navActive(n, tab);
        return tabBtn(n.id, n.label, act, function(){ if(!act || header) setTab(n.id); });
      })}
      {header ? (
        <div ref={boxRef} style={{position:"relative",display:"flex"}}>
          {tabBtn("more", "More \u25BE", moreAct, function(){ setMoreOpen(function(p){ return !p; }); },
            { "aria-haspopup":"menu", "aria-expanded":moreOpen })}
          {moreOpen ? <LaptopMore c={c} tab={tab} pick={pick}/> : null}
        </div>
      ) : null}
      {!header && props.onMore ? tabBtn("more", "More \u25BE", moreAct, props.onMore) : null}
    </nav>
  );
}

// Laptop More: one short list (his Dec 28 six).
function LaptopMore(props){
  var c = props.c, tab = props.tab;
  return (
    <div role="menu" data-testid="more-menu" style={{position:"absolute",top:"calc(100% + 6px)",right:0,width:230,boxSizing:"border-box",background:c.card,border:"1px solid " + c.border,borderRadius:12,zIndex:40,boxShadow:"0 12px 32px rgba(15,23,42,0.18)",padding:"8px"}}>
      {LAPTOP_MORE.map(function(n){
        var on = tab == n.id;
        var col = n.id == "logout" ? c.down : (on ? c.blue : c.text1);
        return (
          <button key={n.id} type="button" role="menuitem" data-testid={"more-" + n.id} onClick={function(){ props.pick(n.id); }}
            style={{display:"flex",alignItems:"center",gap:9,width:"100%",boxSizing:"border-box",background:on ? c.blueSoft : "none",border:"none",borderTop:n.id == "account" ? "1px solid " + c.border2 : "none",borderRadius:n.id == "account" ? 0 : 8,textAlign:"left",padding:"8px 8px",cursor:"pointer",fontFamily:"inherit"}}>
            <MenuIcon name={n.icon}/>
            <span style={{fontSize:13.5,fontWeight:700,color:col,whiteSpace:"nowrap"}}>{n.label}</span>
          </button>
        );
      })}
    </div>
  );
}

// Dec 25 two-column menu (no longer opened on the laptop since Dec 28; kept for reference).
export function MoreMenu(props){
  var c = props.c, tab = props.tab;
  return (
    <div role="menu" data-testid="more-menu" style={{position:"absolute",top:"calc(100% + 6px)",left:0,width:500,boxSizing:"border-box",background:c.card,border:"1px solid " + c.border,borderRadius:12,zIndex:40,boxShadow:"0 12px 32px rgba(15,23,42,0.18)",padding:"14px 14px 10px"}}>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2, minmax(0, 1fr))",columnGap:14}}>
        {MORE_COLUMNS.map(function(col){
          return (
            <div key={col.head}>
              <div style={{fontSize:10.5,fontWeight:800,letterSpacing:0.6,color:c.text3,padding:"0 8px 6px"}}>{col.head}</div>
              {col.items.map(function(n){
                var on = tab == n.id;
                return (
                  <button key={n.id} type="button" role="menuitem" data-testid={"more-" + n.id} onClick={function(){ props.pick(n.id); }}
                    style={{display:"flex",alignItems:"center",gap:9,width:"100%",boxSizing:"border-box",background:on ? c.blueSoft : "none",border:"none",borderRadius:8,textAlign:"left",padding:"8px 8px",cursor:"pointer",fontFamily:"inherit"}}>
                    <MenuIcon name={n.icon}/>
                    <span style={{fontSize:13.5,fontWeight:700,color:on ? c.blue : c.text1,whiteSpace:"nowrap"}}>{n.label}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
      <div style={{display:"flex",alignItems:"center",flexWrap:"nowrap",marginTop:10,paddingTop:8,borderTop:"1px solid " + c.border2}}>
        {MORE_ROW.map(function(r, i){
          var col = r.id == "logout" ? c.down : c.text2;
          return [
            i ? <span key={r.id + "-sep"} aria-hidden="true" style={{color:c.border,padding:"0 2px"}}>|</span> : null,
            <button key={r.id} type="button" role="menuitem" data-testid={"more-row-" + r.id} onClick={function(){ props.pick(r.id); }}
              style={{background:"none",border:"none",padding:"4px 6px",cursor:"pointer",fontFamily:"inherit",fontSize:12,fontWeight:700,color:col,whiteSpace:"nowrap"}}>{r.label}</button>
          ];
        })}
      </div>
    </div>
  );
}
