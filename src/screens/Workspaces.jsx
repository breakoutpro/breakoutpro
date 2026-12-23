import { useState, lazy, Suspense } from "react";
import { useTheme } from "../theme/ThemeProvider";
import TradingCalculators from "./TradingCalculators";
import { SubScreen } from "./InlineScreens";

// BreakoutPro - screens/Workspaces.jsx
// The 5 tools in "More" (Dec 23 audit, his ask). Each one is a workspace: a slim bar with Back,
// the tool name and its parts as tabs, then the part itself. The parts are the existing screens,
// not copies, so their data and saved items stay as they were:
//   practice      Paper Trading | Trading Journal
//   heatrotation  Market Heatmap | Sector Rotation
//   calendar      Economic Calendar | Dividends & Corporate Actions
//   calculators   Position Size, Brokerage, Margin (one screen)
//   account       Settings | Subscription | All tools (every other feature, one tap away)
// Rules: no backtick, no triple-equals, ASCII only.

var PaperTrading = lazy(function(){ return import("./PaperTrading"); });
var TradingJournalHome = lazy(function(){ return import("./TradingJournalHome"); });
var MarketHeatmapPro = lazy(function(){ return import("./MarketHeatmapPro"); });
var SectorView = lazy(function(){ return import("./sector/SectorView"); });
var EconomicCalendarPro = lazy(function(){ return import("./EconomicCalendarPro"); });
var DividendTrackerPro = lazy(function(){ return import("./DividendTrackerPro"); });
var SettingsScreen = lazy(function(){ return import("./Settings"); });

export var WORKSPACES = {
  practice: { title:"Paper Trading & Journal", tabs:[["paper", "Paper Trading"], ["journal", "Trading Journal"]] },
  heatrotation: { title:"Market Heatmap & Sector Rotation", tabs:[["heatmap", "Market Heatmap"], ["rotation", "Sector Rotation"]] },
  calendar: { title:"Economic Calendar & Corporate Actions", tabs:[["events", "Economic Calendar"], ["corp", "Dividends & Corporate Actions"]] },
  calculators: { title:"Trading Calculators", tabs:[] },
  account: { title:"Settings & Subscription", tabs:[["settings", "Settings"], ["plan", "Subscription"], ["all", "All tools"]] }
};

// Old tab ids that now open inside a workspace (so old links and buttons land on the right part).
export var WORKSPACE_ALIASES = {
  paper:["practice", "paper"], journal:["practice", "journal"],
  marketheatmap:["heatrotation", "heatmap"], rotation:["heatrotation", "rotation"],
  econcalendar:["calendar", "events"], dividendtracker:["calendar", "corp"],
  tools:["calculators", null],
  settings:["account", "settings"], sub:["account", "plan"]
};

function Bar(props){
  var c = useTheme().c;
  return (
    <div data-testid="workspace-bar" style={{ position:"sticky", top:0, zIndex:20, background:c.bg, borderBottom:"1px solid " + c.border, display:"flex", alignItems:"center", gap:10, padding:"6px 8px", minHeight:44, boxSizing:"border-box", flexWrap:"wrap" }}>
      <button type="button" onClick={props.onBack} aria-label="Back"
        style={{ height:32, display:"inline-flex", alignItems:"center", gap:4, background:"none", border:"none", color:c.text1, cursor:"pointer", padding:"0 6px", fontFamily:"inherit", fontSize:13, fontWeight:800, flexShrink:0 }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12 L5 12"/><path d="M12 19 L5 12 L12 5"/></svg>
      </button>
      <div style={{ fontSize:15, fontWeight:900, color:c.text1, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", flex:"1 1 200px", minWidth:0 }}>{props.title}</div>
      {props.tabs.length ? <div role="tablist" aria-label={props.title} style={{ display:"flex", gap:4, overflowX:"auto", scrollbarWidth:"none", maxWidth:"100%" }}>
        {props.tabs.map(function(t){
          var on = props.active == t[0];
          return <button key={t[0]} type="button" role="tab" aria-selected={on} onClick={function(){ props.onTab(t[0]); }}
            style={{ flexShrink:0, background:on ? c.blueSoft : "none", color:on ? c.blue : c.text2, border:"1px solid " + (on ? c.blue : c.border), borderRadius:8, padding:"6px 12px", fontSize:12, fontWeight:on ? 800 : 700, cursor:"pointer", fontFamily:"inherit", whiteSpace:"nowrap" }}>{t[1]}</button>;
        })}
      </div> : null}
    </div>
  );
}

function Wait(){
  var c = useTheme().c;
  return <div style={{ padding:20, fontSize:12, color:c.text3 }}>Opening...</div>;
}

export default function Workspace(props){
  var c = useTheme().c;
  var ws = WORKSPACES[props.id] || WORKSPACES.practice;
  var first = ws.tabs.length ? ws.tabs[0][0] : null;
  var [part, setPart] = useState(props.initialPart || first);
  var back = props.onBack || function(){};
  var setTab = props.setTab || function(){};
  var body = null;
  if(props.id == "practice") body = part == "journal" ? <TradingJournalHome embedded={true} onBack={back}/> : <PaperTrading isPrem={props.isPrem} setTab={function(t){ if(t == "journal") setPart("journal"); else setTab(t); }}/>;
  else if(props.id == "heatrotation") body = part == "rotation" ? <SectorView embedded={true} initialView="rotation" onStock={props.onStock} onBack={back}/> : <MarketHeatmapPro embedded={true} onBack={back}/>;
  else if(props.id == "calendar") body = part == "corp" ? <DividendTrackerPro embedded={true} onBack={back}/> : <EconomicCalendarPro embedded={true} onBack={back}/>;
  else if(props.id == "calculators") body = <TradingCalculators/>;
  else if(props.id == "account"){
    if(part == "plan") body = <SubScreen isPrem={props.isPrem} trialDays={props.trialDays} onUpgrade={props.onUpgrade}/>;
    else if(part == "all") body = props.allTools || null;
    else body = <SettingsScreen embedded={true} user={props.user} isPrem={props.isPrem} isAdmin={props.isAdmin} setTab={setTab} onLogout={props.onLogout}/>;
  }
  return (
    <div data-testid={"workspace-" + props.id} style={{ background:c.bg, minHeight:"100%" }}>
      <Bar title={ws.title} tabs={ws.tabs} active={part} onTab={setPart} onBack={back}/>
      <Suspense fallback={<Wait/>}>
        <div key={part || "one"}>{body}</div>
      </Suspense>
    </div>
  );
}
