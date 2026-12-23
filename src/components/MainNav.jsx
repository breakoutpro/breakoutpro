import { useState } from "react";
import { useTheme } from "../theme/ThemeProvider";

// BreakoutPro - components/MainNav.jsx
// ONE top navigation row for the whole app (Dec 18, his ask). It replaces
// the two bars that showed the same places twice ("Home, Markets, Scanner,
// Options, Portfolio, More" in the header and "Overview, Indices, FII/DII,
// Options, News" under it) and the phone's bottom bar.
// Order: Home | Markets | Scanner | Options | FII/DII | News | Portfolio | More
//  - variant "header": laptop / desktop, inside the top header; More opens a
//    dropdown with the secondary tools.
//  - variant "row": phone / tablet, a slim row under the header that scrolls
//    sideways; More opens the side menu (props.onMore).
// props: tab, setTab, variant, onMore, isAdmin, pad / font (header button size, from GlobalHeader)
// Rules: no backtick, no triple-equals, ASCII only, theme via useTheme().

export var MAIN_NAV = [
  { id:"home", label:"Home", match:["home"] },
  { id:"markets", label:"Markets", match:["markets", "indices", "heatmap", "sector", "rotation", "globalmarketspro", "global"] },
  { id:"scan", label:"Scanner", match:["scan", "scanner", "breakoutscan", "signals"] },
  { id:"optionsintelpro", label:"Options", match:["optionsintelpro", "oi", "optsellhub"] },
  { id:"fiidii", label:"FII/DII", match:["fiidii", "fiidiipro"] },
  { id:"news", label:"News", match:["news"] },
  { id:"portfolio", label:"Portfolio", match:["portfolio"] }
];

// Secondary tools behind "More" (laptop dropdown; the phone side menu lists the same five).
// Dec 23 audit (his ask): only 5 clear tools, each a workspace with its parts as tabs
// (screens/Workspaces.jsx). Everything else that used to sit here is still one tap away:
// Watchlist in Portfolio, Voice and Alerts in the header, Momentum in Scanner, Learn,
// AI Chat, Pro Trader Desk and the rest under Settings & Subscription > All tools.
export var MORE_ITEMS = [
  { label:"Paper Trading & Journal", id:"practice", sub:"Practice trades and your trade log in one place" },
  { label:"Market Heatmap & Sector Rotation", id:"heatrotation", sub:"Who is moving, and which sectors lead" },
  { label:"Economic Calendar & Corporate Actions", id:"calendar", sub:"Results, RBI and Fed dates, dividends" },
  { label:"Trading Calculators", id:"calculators", sub:"Position size, brokerage and margin" },
  { label:"Settings & Subscription", id:"account", sub:"Preferences, plan and all tools" }
];

export function moreItemsFor(){
  return MORE_ITEMS.slice();
}

export function navActive(item, tab){ return item.match.indexOf(tab || "home") >= 0; }

export default function MainNav(props){
  var c = useTheme().c;
  var tab = props.tab || "home";
  var setTab = props.setTab || function(){};
  var header = props.variant == "header";
  var [moreOpen, setMoreOpen] = useState(false);
  var pad = props.pad || "7px 10px";
  var font = props.font || 13;
  var moreAct = MORE_ITEMS.some(function(m){ return m.id == tab; });

  if(header){
    return (
      <nav data-testid="main-nav" aria-label="Main" style={{display:"flex",alignItems:"center",gap:2,flexShrink:0}}>
        {MAIN_NAV.map(function(n){
          var act = navActive(n, tab);
          return <button key={n.id} type="button" aria-current={act ? "page" : undefined} onClick={function(){ setTab(n.id); }}
            style={{background:act ? c.blueSoft : "none",border:"none",borderRadius:8,padding:pad,cursor:"pointer",color:act ? c.blue : c.text2,fontSize:font,fontWeight:act ? 800 : 600,fontFamily:"inherit",whiteSpace:"nowrap"}}>{n.label}</button>;
        })}
        <div style={{position:"relative"}}>
          <button type="button" onClick={function(){ setMoreOpen(function(p){ return !p; }); }} onBlur={function(){ setTimeout(function(){ setMoreOpen(false); }, 150); }}
            aria-haspopup="menu" aria-expanded={moreOpen}
            style={{background:moreAct ? c.blueSoft : "none",border:"none",borderRadius:8,padding:pad,cursor:"pointer",color:moreAct ? c.blue : c.text2,fontSize:font,fontWeight:moreAct ? 800 : 600,fontFamily:"inherit",whiteSpace:"nowrap"}}>More &#9662;</button>
          {moreOpen ? (
            <div role="menu" style={{position:"absolute",top:"130%",right:0,width:300,background:c.card,border:"1px solid " + c.border,borderRadius:10,overflow:"hidden",zIndex:30,boxShadow:"0 8px 24px rgba(0,0,0,0.25)",padding:"4px 0"}}>
              {moreItemsFor().map(function(n){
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
      </nav>
    );
  }

  return (
    <nav data-testid="main-nav" aria-label="Main" style={{display:"flex",alignItems:"stretch",gap:2,overflowX:"auto",scrollbarWidth:"none",WebkitOverflowScrolling:"touch",borderBottom:"1px solid " + c.border,background:c.bg,padding:"0 6px",boxSizing:"border-box",flexShrink:0}}>
      {MAIN_NAV.map(function(n){
        var act = navActive(n, tab);
        return (
          <button key={n.id} type="button" aria-current={act ? "page" : undefined} onClick={function(){ if(!act) setTab(n.id); }}
            style={{flex:"0 0 auto",background:"none",border:"none",borderBottom:"2px solid " + (act ? c.blue : "transparent"),marginBottom:-1,padding:"10px 9px 9px",cursor:act ? "default" : "pointer",fontFamily:"inherit",fontSize:13.5,fontWeight:act ? 800 : 600,color:act ? c.blue : c.text2,whiteSpace:"nowrap"}}>
            {n.label}
          </button>
        );
      })}
      {props.onMore ? (
        <button type="button" onClick={props.onMore}
          style={{flex:"0 0 auto",background:"none",border:"none",borderBottom:"2px solid transparent",marginBottom:-1,padding:"10px 9px 9px",cursor:"pointer",fontFamily:"inherit",fontSize:13.5,fontWeight:600,color:c.text2,whiteSpace:"nowrap"}}>More &#9662;</button>
      ) : null}
    </nav>
  );
}
