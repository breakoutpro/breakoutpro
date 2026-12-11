import { useState, useEffect } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useHomeData } from "./hooks/useHomeData";
import { useScannerData } from "./hooks/useScannerData";
import { useSmartAlerts } from "../../hooks/useSmartAlerts";
import { useAlertCenter } from "../../hooks/useAlertCenter";
import LangSwitch from "../../components/LangSwitch";
import { num, pct, istStatus, SENT_YELLOW, TNUM } from "./HomeUi";
import HomeMobileSetups from "./HomeMobileSetups";
import HomeCprCard from "./HomeCprCard";
import { MoodStrip, AudioBrief } from "./HomeMoodBrief";
import { OiPulseBanner, SebiRaBanner } from "./HomeCompactBanners";
import HomeBreadthBar from "./HomeBreadthBar";
import HomeModePills from "./HomeModePills";
import HomeMoversCard from "./HomeMoversCard";

// BreakoutPro - EquityHomeMobile.jsx
// Mobile Home (360-430px). Order: header, 4-index ticker, NSE breadth
// bar, market/radar status, 5 trader-mode pills + panel, AI Market Mood,
// Today's Breakout Setups, Top Gainers / Losers / Volume Shockers, OI
// Pulse (compact), CPR Narrow Watchlist, Audio Brief, SEBI RA Insights
// (compact), Quick Tools, single disclaimer. Sections are shared with the Pro terminal
// (Tablet/Laptop/Desktop) so every device shows the same features.
//
// DATA RULES (real data only):
//  - Ticker / mood: useHomeData().mm. GIFT NIFTY has no feed -> "--".
//  - Setups + CPR: /api/scanner-data (daily candles; CPR from PRIOR-DAY
//    high / low / close).
//  - Breadth, movers, mode panels: /api/scanner-data movers / breadth /
//    sectors (top 20 NIFTY 50 stocks, labelled as such) + useHomePcr.
//  - OI Pulse / SEBI RA: no source yet -> compact banners, no numbers.
//  - Scalp passes the tapped symbol to Scalper Mode (props.onScalp).
// Rules: no backtick, no triple-equals, ASCII only, inline styles.

var TOOLS = [
  {label:"Live Breakouts", tab:"breakoutscan", icon:"M13 2L4 14h6l-1 8 9-12h-6l1-8z"},
  {label:"Options OI", tab:"oi", icon:"M5 20V10M12 20V4M19 20v-7"},
  {label:"Chart Patterns", tab:"patterns", icon:"M3 17l5-6 4 3 5-8 4 5"},
  {label:"FII / DII Data", tab:"fiidii", icon:"M4 6h16M4 12h16M4 18h10"},
  {label:"Replay Simulator", tab:"marketreplay", icon:"M5 4l14 8-14 8V4z"},
  {label:"AI Mentor", tab:"aimentor", icon:"M12 3a7 7 0 00-4 12.7V19h8v-3.3A7 7 0 0012 3zM9 22h6"},
  {label:"Paper Trade", tab:"paper", icon:"M6 3h9l4 4v14H6V3zM14 3v5h5"},
  {label:"Watchlist", tab:"watchlist", icon:"M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z"}
];

var TICKER = [
  {label:"NIFTY 50", key:"NIFTY"},
  {label:"BANK NIFTY", key:"BANKNIFTY"},
  {label:"INDIA VIX", key:"VIX", vix:true},
  {label:"GIFT NIFTY", key:null}
];

export default function EquityHomeMobile(props){
  var theme = useTheme();
  var c = theme.c;
  var isDark = c.text1=="#FFFFFF";
  var BG = c.bg, CARD = c.card, BD = c.border, BLUE = c.blue, GREEN = c.up, RED = c.down;
  var T1 = c.text1, T2 = c.text2, T3 = c.text3;
  var setTab = props.setTab || function(){};
  var onScalp = function(sym){
    if(props.onScalp) props.onScalp(sym);
    else setTab("scalper");
  };
  var mm = useHomeData().mm;
  var idx = mm && mm.data && mm.data.indices ? mm.data.indices : null;
  var scan = useScannerData();

  var radar = useSmartAlerts();
  var alertCenter = useAlertCenter();
  var armedRules = 0;
  alertCenter.rules.forEach(function(r){ if(r.enabled) armedRules++; });

  var [status, setStatus] = useState(istStatus());

  // Default to Pitch Dark for first-time users only (nothing saved yet).
  useEffect(function(){
    try{ if(!localStorage.getItem("bp_theme")) theme.setTheme("dark"); }catch(e){}
  }, []);
  useEffect(function(){
    var t = setInterval(function(){ setStatus(istStatus()); }, 30000);
    return function(){ clearInterval(t); };
  }, []);

  var statusColor = status.key=="OPEN" ? GREEN : (status.key=="PRE" ? SENT_YELLOW : RED);
  var iconBtn = {background:"none",border:"none",width:36,height:36,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",position:"relative"};

  return (
    <div style={{background:BG,minHeight:"100vh",width:"100%",boxSizing:"border-box",overflowX:"hidden",fontFamily:"'Inter',Arial,sans-serif",paddingBottom:88,color:T1}}>

      {/* 1. HEADER */}
      <div style={{background:BG,borderBottom:"1px solid "+BD,padding:"8px 10px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:6,boxSizing:"border-box"}}>
        <div style={{fontSize:17,fontWeight:900,letterSpacing:-0.5,whiteSpace:"nowrap"}}>
          <span style={{color:T1}}>Breakout</span><span style={{color:BLUE}}>Pro</span>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:2}}>
          <button onClick={function(){setTab("search");}} aria-label="Search" style={iconBtn}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T1} strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          </button>
          <button onClick={function(){setTab("alerts");}} aria-label="Alerts" style={iconBtn}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T1} strokeWidth="2" strokeLinecap="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
            {armedRules>0 ? <span style={{position:"absolute",top:7,right:8,width:7,height:7,borderRadius:"50%",background:RED,border:"1px solid "+BG}}></span> : null}
          </button>
          <button onClick={function(){ theme.setTheme(isDark ? "light" : "dark"); }} aria-label="Toggle theme" style={iconBtn}>
            {isDark ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T1} strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T1} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/></svg>
            )}
          </button>
          <LangSwitch/>
        </div>
      </div>

      {/* 1b. 4-INDEX TICKER */}
      <div style={{display:"flex",overflowX:"auto",background:BG,borderBottom:"1px solid "+BD,WebkitOverflowScrolling:"touch"}}>
        {TICKER.map(function(t){
          var d = t.key && idx ? idx[t.key] : null;
          var has = d && d.ltp!=null;
          var ch = has ? pct(d.chgPct) : null;
          var col = ch==null ? T2 : (t.vix ? (ch>=0 ? RED : GREEN) : (ch>=0 ? GREEN : RED));
          var fr = has && d.freshness && d.freshness.status && d.freshness.status!="LIVE" ? d.freshness.status : null;
          return (
            <div key={t.label} style={{flex:"1 0 96px",padding:"6px 10px",borderRight:"1px solid "+BD,boxSizing:"border-box"}}>
              <div style={{fontSize:9,fontWeight:700,color:T3,whiteSpace:"nowrap"}}>{t.label}{fr ? <span> &middot; {fr}</span> : null}</div>
              <div style={{fontSize:13,fontWeight:800,color:has?T1:T3,whiteSpace:"nowrap",...TNUM}}>{has ? num(d.ltp,2) : "--"}</div>
              <div style={{fontSize:10,fontWeight:700,color:col,whiteSpace:"nowrap",...TNUM}}>
                {has ? (ch==null ? "--" : (ch>=0?"+":"")+ch.toFixed(2)+"%") : (t.key ? "Unavailable" : "No feed")}
              </div>
            </div>
          );
        })}
      </div>

      <div style={{padding:"8px 10px 0",boxSizing:"border-box"}}>

        {/* 1c. NSE ADVANCE / DECLINE BREADTH */}
        <HomeBreadthBar scan={scan}/>

        {/* 2. MARKET + RADAR STATUS BAR */}
        <div style={{display:"flex",alignItems:"center",gap:6,background:CARD,border:"1px solid "+BD,borderRadius:8,padding:"6px 8px",marginBottom:8,boxSizing:"border-box"}}>
          <div style={{display:"flex",alignItems:"center",gap:5,minWidth:0,flex:1}}>
            <span style={{width:8,height:8,borderRadius:"50%",background:statusColor,flexShrink:0}}></span>
            <div style={{minWidth:0}}>
              <div style={{fontSize:11,fontWeight:800,color:statusColor,whiteSpace:"nowrap"}}>{status.label}</div>
              <div style={{fontSize:9,color:T3,whiteSpace:"nowrap"}}>{status.sub}</div>
            </div>
          </div>
          <button onClick={radar.toggle} aria-pressed={radar.enabled} style={{display:"flex",alignItems:"center",gap:5,background:"none",border:"1px solid "+(radar.enabled?GREEN:BD),borderRadius:14,padding:"4px 8px",cursor:"pointer",flexShrink:0}}>
            <span style={{width:22,height:12,borderRadius:8,background:radar.enabled?GREEN:T3,position:"relative",display:"inline-block"}}>
              <span style={{position:"absolute",top:1,left:radar.enabled?11:1,width:10,height:10,borderRadius:"50%",background:"#FFFFFF"}}></span>
            </span>
            <span style={{fontSize:10,fontWeight:800,color:radar.enabled?GREEN:T2,whiteSpace:"nowrap"}}>Alert Radar {radar.enabled?"ON":"OFF"}</span>
          </button>
          <button onClick={function(){onScalp("NIFTY");}} style={{background:BLUE,border:"none",borderRadius:6,padding:"6px 8px",cursor:"pointer",fontSize:10,fontWeight:800,color:"#FFFFFF",whiteSpace:"nowrap",flexShrink:0}}>Scalper &#9889;</button>
        </div>

        {/* 2b. TRADER MODES */}
        <HomeModePills scan={scan} onScalp={onScalp} setTab={setTab}/>

        <MoodStrip mm={mm} setTab={setTab}/>
        <HomeMobileSetups scan={scan} onScalp={onScalp} setTab={setTab}/>
        <HomeMoversCard scan={scan} onScalp={onScalp}/>
        <OiPulseBanner/>
        <HomeCprCard scan={scan} layout="list"/>
        <AudioBrief mm={mm}/>
        <SebiRaBanner/>

        {/* QUICK TOOLS */}
        <div style={{fontSize:12,fontWeight:800,color:T1,margin:"2px 2px 6px"}}>Quick Tools</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(4, 1fr)",gap:6,marginBottom:10}}>
          {TOOLS.map(function(t){
            return (
              <button key={t.label} onClick={function(){setTab(t.tab);}} style={{background:CARD,border:"1px solid "+BD,borderRadius:8,padding:"8px 2px 6px",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:5,minWidth:0}}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={BLUE} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={t.icon}/></svg>
                <span style={{fontSize:9,fontWeight:700,color:T1,textAlign:"center",lineHeight:1.2}}>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* SINGLE DISCLAIMER */}
        <div style={{fontSize:9,color:T3,lineHeight:1.45,textAlign:"center",padding:"2px 6px 10px"}}>
          Breakout Pro is for education and information only and is not SEBI-registered investment advice.<br/>
          Markets carry risk; please consult a SEBI-registered adviser before trading.
        </div>

      </div>
    </div>
  );
}
