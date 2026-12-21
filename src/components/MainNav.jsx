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
// props: tab, setTab, variant, onMore, isAdmin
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

// Secondary tools behind "More" (laptop dropdown; the phone side menu lists
// the same). The Daily Market Banner is an admin-only entry.
export var MORE_ITEMS = [
  { label:"Today's Momentum Stocks", id:"momentum" },
  { label:"Paper Trading", id:"paper" },
  { label:"Trading Journal", id:"journal" },
  { label:"Heatmap", id:"marketheatmap" },
  { label:"Economic Calendar", id:"econcalendar" },
  { label:"Tools Hub", id:"tools" },
  { label:"Learn", id:"academy" },
  { label:"Smart Price Action Zones", id:"pazones" },
  { label:"Sector Rotation", id:"rotation" },
  { label:"My Watchlist", id:"watchlist" },
  { label:"Pro Trader Desk", id:"prodesk" },
  { label:"Voice Co-Pilot", id:"voice" },
  { label:"AI Chat", id:"ai" },
  { label:"Daily Market Banner", id:"banner", admin:true },
  { label:"Settings", id:"settings" }
];

export function moreItemsFor(isAdmin){
  return MORE_ITEMS.filter(function(m){ return !m.admin || !!isAdmin; });
}

export function navActive(item, tab){ return item.match.indexOf(tab || "home") >= 0; }

export default function MainNav(props){
  var c = useTheme().c;
  var tab = props.tab || "home";
  var setTab = props.setTab || function(){};
  var header = props.variant == "header";
  var [moreOpen, setMoreOpen] = useState(false);

  if(header){
    return (
      <nav data-testid="main-nav" aria-label="Main" style={{display:"flex",alignItems:"center",gap:2,minWidth:0}}>
        {MAIN_NAV.map(function(n){
          var act = navActive(n, tab);
          return <button key={n.id} type="button" aria-current={act ? "page" : undefined} onClick={function(){ setTab(n.id); }}
            style={{background:act ? c.blueSoft : "none",border:"none",borderRadius:8,padding:"7px 10px",cursor:"pointer",color:act ? c.blue : c.text2,fontSize:13,fontWeight:act ? 800 : 600,fontFamily:"inherit",whiteSpace:"nowrap"}}>{n.label}</button>;
        })}
        <div style={{position:"relative"}}>
          <button type="button" onClick={function(){ setMoreOpen(function(p){ return !p; }); }} onBlur={function(){ setTimeout(function(){ setMoreOpen(false); }, 150); }}
            style={{background:"none",border:"none",borderRadius:8,padding:"7px 10px",cursor:"pointer",color:c.text2,fontSize:13,fontWeight:600,fontFamily:"inherit",whiteSpace:"nowrap"}}>More &#9662;</button>
          {moreOpen ? (
            <div style={{position:"absolute",top:"130%",left:0,minWidth:210,background:c.card,border:"1px solid " + c.border,borderRadius:10,overflow:"hidden",zIndex:30,boxShadow:"0 8px 24px rgba(0,0,0,0.4)",padding:"6px 0"}}>
              {moreItemsFor(props.isAdmin).map(function(n){
                return <button key={n.id} type="button" onMouseDown={function(){ setTab(n.id); }}
                  style={{width:"100%",boxSizing:"border-box",background:"none",border:"none",textAlign:"left",padding:"9px 14px",color:c.text2,fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>{n.label}</button>;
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
