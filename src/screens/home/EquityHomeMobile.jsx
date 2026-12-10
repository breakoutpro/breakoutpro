import { useState, useEffect } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useHomeData } from "./hooks/useHomeData";
import { useSmartAlerts } from "../../hooks/useSmartAlerts";
import { useAlertCenter } from "../../hooks/useAlertCenter";

// BreakoutPro - EquityHomeMobile.jsx
// Mobile Home (360-430px). Order: header, 4-index ticker, market/radar status,
// Today's Breakout Setups, OI Pulse + CPR, Audio Brief, SEBI RA Insights,
// Quick Tools, single disclaimer.
//
// DATA RULES (real data only - nothing here is invented):
//  - Ticker / CPR / mood: mm = useHomeData().mm (the one shared market-mood
//    source). GIFT NIFTY has no feed anywhere in the codebase -> shown "--".
//  - Breakout setups: existing /api/scanner-data. That endpoint is DAILY
//    candles (close vs prior-20-day high/low, volume vs 20-day average), so
//    only "1D Positional" is real. 15m / VWAP data does not exist -> the
//    15m toggle is shown disabled with an honest note.
//  - PCR / Bulls vs Bears %: needs an options-chain provider (none connected)
//    -> honest unavailable state. No numbers are fabricated.
//  - CPR: calculated from today's session H/L/LTP (prior-day H/L is not in
//    the feed) and labelled CALCULATED.
//  - Audio brief: browser speech synthesis reading the live mood text.
//  - SEBI RA ideas: no verified source exists. RA_IDEAS stays empty until a
//    real feed is connected; INH numbers are never invented.
//  - Background Alert Radar toggle = the existing shared smart-alerts setting.
// Rules: no backtick, no triple-equals, ASCII only, inline styles.

var SENT_YELLOW = "#EAB308"; // Pure Yellow - Sideways / Neutral / Mixed

// Shape when a verified feed is connected:
// {id, analyst, inh:"INH000000000", title, view, target, stop, date}
var RA_IDEAS = [];

var LANGS = [["EN","English"],["TE","Telugu"],["HI","Hindi"],["TA","Tamil"],["KN","Kannada"]];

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

function num(v, d){
  if(v==null) return "--";
  var n = Number(v);
  if(!isFinite(n)) return "--";
  return n.toLocaleString("en-IN",{minimumFractionDigits:d,maximumFractionDigits:d});
}
function pct(v){
  if(v==null) return null;
  var n = Number(v);
  if(!isFinite(n)) return null;
  return n;
}

// Market status in IST regardless of the device time zone.
function istStatus(){
  var now = new Date();
  var ist = new Date(now.getTime() + now.getTimezoneOffset()*60000 + 330*60000);
  var day = ist.getDay();
  var mins = ist.getHours()*60 + ist.getMinutes();
  if(day==0 || day==6) return {key:"CLOSED", label:"MARKET CLOSED", sub:"Weekend"};
  if(mins>=555 && mins<930) return {key:"OPEN", label:"MARKET OPEN", sub:"NSE live session"};
  if(mins>=540 && mins<555) return {key:"PRE", label:"PRE-OPEN", sub:"Opens 9:15 IST"};
  return {key:"CLOSED", label:"MARKET CLOSED", sub:"Opens 9:15 IST"};
}

function Svg(p){
  return (
    <svg width={p.size||18} height={p.size||18} viewBox="0 0 24 24" fill="none" stroke={p.color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={p.d}/></svg>
  );
}

export default function EquityHomeMobile(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  var isDark = theme.c.text1=="#FFFFFF";
  var BG = isDark ? "#090d16" : theme.c.bg;
  var CARD = isDark ? "#0e1523" : theme.c.card;
  var BD = isDark ? "#1b2538" : theme.c.border;
  var BLUE = theme.c.blue, UP = theme.c.up, DOWN = theme.c.down, WARN = theme.c.warn;
  var T1 = theme.c.text1, T2 = theme.c.text2, T3 = theme.c.text3;
  // The light-theme "up" green is dark; on pitch dark use a brighter green.
  var GREEN = isDark ? "#22C55E" : UP;
  var RED = isDark ? "#F87171" : DOWN;
  var setTab = props.setTab || function(){};
  var data = useHomeData();
  var mm = data.mm;
  var idx = mm && mm.data && mm.data.indices ? mm.data.indices : null;

  var radar = useSmartAlerts();
  var alertCenter = useAlertCenter();
  var armedRules = 0;
  alertCenter.rules.forEach(function(r){ if(r.enabled) armedRules++; });

  var [status, setStatus] = useState(istStatus());
  var [langOpen, setLangOpen] = useState(false);
  var [tfNote, setTfNote] = useState(false);
  var [volMin, setVolMin] = useState(0);
  var [scan, setScan] = useState({state:"loading", rows:[]});
  var [speaking, setSpeaking] = useState(false);

  // Default to Pitch Dark for first-time users only (nothing saved yet).
  useEffect(function(){
    try{ if(!localStorage.getItem("bp_theme")) theme.setTheme("dark"); }catch(e){}
  }, []);

  useEffect(function(){
    var t = setInterval(function(){ setStatus(istStatus()); }, 30000);
    return function(){ clearInterval(t); };
  }, []);

  // Existing real scanner endpoint - same one Desktop/Laptop use.
  useEffect(function(){
    var cancelled = false;
    fetch("/api/scanner-data").then(function(r){ return r.json(); }).then(function(j){
      if(cancelled) return;
      if(j && j.ok!==false && j.results) setScan({state:"ok", rows:j.results});
      else setScan({state:"error", rows:[]});
    }).catch(function(){ if(!cancelled) setScan({state:"error", rows:[]}); });
    return function(){ cancelled = true; };
  }, []);

  useEffect(function(){
    return function(){ try{ window.speechSynthesis.cancel(); }catch(e){} };
  }, []);

  var statusColor = status.key=="OPEN" ? GREEN : (status.key=="PRE" ? SENT_YELLOW : RED);

  // ---- ticker ----
  var TICKER = [
    {label:"NIFTY 50", key:"NIFTY"},
    {label:"BANK NIFTY", key:"BANKNIFTY"},
    {label:"INDIA VIX", key:"VIX", vix:true},
    {label:"GIFT NIFTY", key:null}
  ];

  // ---- breakout setups ----
  var rows = scan.rows.filter(function(r){
    if(volMin<=0) return true;
    return r.volRatio!=null && r.volRatio>=volMin;
  }).sort(function(a,b){
    var av = a.volRatio==null ? -1 : a.volRatio;
    var bv = b.volRatio==null ? -1 : b.volRatio;
    return bv - av;
  }).slice(0,6);

  function tagOf(r){
    var tg = r.tags || [];
    if(tg.indexOf("breakout")>=0) return {label:"1D Breakout", col:GREEN};
    if(tg.indexOf("breakdown")>=0) return {label:"1D Breakdown", col:RED};
    return {label:"Volume Spike", col:WARN};
  }

  // ---- CPR (calculated from session H/L/LTP) ----
  var cprRows = [];
  [["NIFTY 50","NIFTY"],["BANK NIFTY","BANKNIFTY"],["FINNIFTY","FINNIFTY"],["SENSEX","SENSEX"]].forEach(function(p){
    var d = idx && idx[p[1]];
    if(!d || d.ltp==null || d.high==null || d.low==null) return;
    var H = Number(d.high), L = Number(d.low), C = Number(d.ltp);
    if(!isFinite(H) || !isFinite(L) || !isFinite(C) || H<=L) return;
    var P = (H+L+C)/3;
    var BC = (H+L)/2;
    var TC = 2*P - BC;
    var width = Math.abs(TC-BC)/P*100;
    cprRows.push({
      name:p[0], pivot:P, r1:2*P-L, s1:2*P-H, width:width,
      kind: width<0.15 ? "NARROW" : (width>0.30 ? "WIDE" : "NORMAL")
    });
  });
  cprRows.sort(function(a,b){ return a.width-b.width; });

  // ---- AI Market Mood (compact) ----
  var mood = mm && mm.mood && mm.mood.score!=null ? mm.mood : null;
  var moodColor = SENT_YELLOW;
  if(mood){
    if(String(mood.label).indexOf("Bullish")>=0) moodColor = GREEN;
    else if(String(mood.label).indexOf("Bearish")>=0) moodColor = RED;
  }

  // ---- audio brief: built only from real mood data ----
  var briefText = null;
  if(mood){
    var nf = idx && idx.NIFTY && idx.NIFTY.ltp!=null ? idx.NIFTY : null;
    briefText = "Breakout Pro market brief. Market mood is " + mood.label + ", stage " + mood.stage + ", " + mood.confidence + " confidence, A I score " + mood.score + " out of 100.";
    if(nf){
      var c = pct(nf.chgPct);
      briefText += " Nifty fifty is at " + num(nf.ltp,2) + (c!=null ? ", " + (c>=0 ? "up " : "down ") + Math.abs(c).toFixed(2) + " percent." : ".");
    }
    if(mm.ai && mm.ai.now) briefText += " " + mm.ai.now;
    if(mm.ai && mm.ai.watchNext) briefText += " What to watch: " + mm.ai.watchNext;
    briefText += " This is educational information, not investment advice.";
  }
  var canSpeak = false;
  try{ canSpeak = !!(window.speechSynthesis && window.SpeechSynthesisUtterance); }catch(e){}
  function toggleBrief(){
    if(!canSpeak || !briefText) return;
    try{
      if(speaking){ window.speechSynthesis.cancel(); setSpeaking(false); return; }
      var u = new window.SpeechSynthesisUtterance(briefText);
      u.lang = "en-IN";
      u.onend = function(){ setSpeaking(false); };
      u.onerror = function(){ setSpeaking(false); };
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
      setSpeaking(true);
    }catch(e){ setSpeaking(false); }
  }

  function Section(p){
    return (
      <div style={{background:CARD,border:"1px solid "+BD,borderRadius:8,padding:"8px 10px",marginBottom:8,boxSizing:"border-box",width:"100%"}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:6,gap:8}}>
          <span style={{fontSize:12,fontWeight:800,color:T1,minWidth:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{p.title}</span>
          {p.right ? <span style={{flexShrink:0}}>{p.right}</span> : null}
        </div>
        {p.children}
      </div>
    );
  }
  function Chip(p){
    return <span style={{fontSize:9,fontWeight:800,color:p.color,border:"1px solid "+p.color,borderRadius:4,padding:"1px 5px",whiteSpace:"nowrap"}}>{p.text}</span>;
  }
  var tnum = {fontVariantNumeric:"tabular-nums"};

  return (
    <div style={{background:BG,minHeight:"100vh",width:"100%",boxSizing:"border-box",overflowX:"hidden",fontFamily:"'Inter',Arial,sans-serif",paddingBottom:88,color:T1}}>

      {/* 1. HEADER */}
      <div style={{background:BG,borderBottom:"1px solid "+BD,padding:"8px 10px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:6,position:"relative",boxSizing:"border-box"}}>
        <div style={{fontSize:17,fontWeight:900,letterSpacing:-0.5,whiteSpace:"nowrap"}}>
          <span style={{color:T1}}>Breakout</span><span style={{color:BLUE}}>Pro</span>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:2}}>
          <button onClick={function(){setTab("search");}} aria-label="Search" style={{background:"none",border:"none",width:36,height:36,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T1} strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          </button>
          <button onClick={function(){setTab("alerts");}} aria-label="Alerts" style={{background:"none",border:"none",width:36,height:36,cursor:"pointer",position:"relative",display:"flex",alignItems:"center",justifyContent:"center"}}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T1} strokeWidth="2" strokeLinecap="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
            {armedRules>0 ? <span style={{position:"absolute",top:7,right:8,width:7,height:7,borderRadius:"50%",background:RED,border:"1px solid "+BG}}></span> : null}
          </button>
          <button onClick={function(){ theme.setTheme(isDark ? "light" : "dark"); }} aria-label="Toggle theme" style={{background:"none",border:"none",width:36,height:36,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>
            {isDark ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T1} strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T1} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/></svg>
            )}
          </button>
          <button onClick={function(){setLangOpen(!langOpen);}} aria-label="Language" style={{background:"none",border:"1px solid "+BD,borderRadius:6,height:26,padding:"0 7px",cursor:"pointer",color:T1,fontSize:11,fontWeight:800}}>EN &#9662;</button>
        </div>
        {langOpen ? (
          <div style={{position:"absolute",top:"100%",right:10,zIndex:50,background:CARD,border:"1px solid "+BD,borderRadius:8,padding:4,minWidth:150,boxShadow:"0 6px 18px rgba(0,0,0,0.4)"}}>
            {LANGS.map(function(l){
              var on = l[0]=="EN";
              return (
                <button key={l[0]} onClick={function(){ if(on) setLangOpen(false); }} style={{display:"flex",width:"100%",boxSizing:"border-box",justifyContent:"space-between",alignItems:"center",background:"none",border:"none",padding:"7px 8px",cursor:on?"pointer":"default",fontSize:12,color:on?T1:T3,fontWeight:on?800:500}}>
                  <span>{l[0]} &middot; {l[1]}</span>
                  <span style={{fontSize:9,color:on?GREEN:T3}}>{on?"Active":"Soon"}</span>
                </button>
              );
            })}
            <div style={{fontSize:9,color:T3,padding:"4px 8px 2px"}}>Private beta is English-only.</div>
          </div>
        ) : null}
      </div>

      {/* 1b. 4-INDEX TICKER */}
      <div style={{display:"flex",overflowX:"auto",background:BG,borderBottom:"1px solid "+BD,WebkitOverflowScrolling:"touch"}}>
        {TICKER.map(function(t){
          var d = t.key && idx ? idx[t.key] : null;
          var has = d && d.ltp!=null;
          var c = has ? pct(d.chgPct) : null;
          var col = c==null ? T2 : (t.vix ? (c>=0 ? RED : GREEN) : (c>=0 ? GREEN : RED));
          var fr = has && d.freshness && d.freshness.status && d.freshness.status!="LIVE" ? d.freshness.status : null;
          return (
            <div key={t.label} style={{flex:"1 0 96px",padding:"6px 10px",borderRight:"1px solid "+BD,boxSizing:"border-box"}}>
              <div style={{fontSize:9,fontWeight:700,color:T3,whiteSpace:"nowrap"}}>{t.label}{fr ? " · "+fr : ""}</div>
              <div style={{fontSize:13,fontWeight:800,color:has?T1:T3,whiteSpace:"nowrap",...tnum}}>{has ? num(d.ltp,2) : "--"}</div>
              <div style={{fontSize:10,fontWeight:700,color:col,whiteSpace:"nowrap",...tnum}}>
                {has ? (c==null ? "--" : (c>=0?"+":"")+c.toFixed(2)+"%") : (t.key ? "Unavailable" : "No feed")}
              </div>
            </div>
          );
        })}
      </div>

      <div style={{padding:"8px 10px 0",boxSizing:"border-box"}}>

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
          <button onClick={function(){setTab("scalper");}} style={{background:BLUE,border:"none",borderRadius:6,padding:"6px 8px",cursor:"pointer",fontSize:10,fontWeight:800,color:"#FFFFFF",whiteSpace:"nowrap",flexShrink:0}}>Scalper &#9889;</button>
        </div>

        {/* AI MARKET MOOD - one compact line (flagship feature, real data) */}
        <div onClick={function(){setTab("marketmood");}} style={{display:"flex",alignItems:"center",gap:8,background:CARD,border:"1px solid "+BD,borderRadius:8,padding:"7px 10px",marginBottom:8,cursor:"pointer",boxSizing:"border-box"}}>
          <span style={{fontSize:10,fontWeight:800,color:T2,whiteSpace:"nowrap"}}>AI Market Mood</span>
          {mood ? (
            <div style={{display:"flex",alignItems:"center",gap:6,minWidth:0,flex:1,justifyContent:"flex-end"}}>
              <span style={{width:7,height:7,borderRadius:"50%",background:moodColor,flexShrink:0}}></span>
              <span style={{fontSize:12,fontWeight:900,color:moodColor,whiteSpace:"nowrap"}}>{String(mood.label).toUpperCase()}</span>
              <span style={{fontSize:10,color:T2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",...tnum}}>{mood.stage} &middot; {mood.score}/100</span>
            </div>
          ) : <span style={{fontSize:10,color:T3,marginLeft:"auto"}}>{mm && mm.status=="loading" ? "Loading..." : "Unavailable"}</span>}
        </div>

        {/* 3. TODAY'S BREAKOUT SETUPS */}
        <Section title="Today's Breakout Setups" right={<Chip text="DAILY SCAN" color={T2}/>}>
          <div style={{display:"flex",gap:6,marginBottom:6}}>
            <button onClick={function(){setTfNote(true);}} style={{flex:1,background:"none",border:"1px dashed "+BD,borderRadius:6,padding:"5px 4px",fontSize:11,fontWeight:700,color:T3,cursor:"pointer"}}>15m Intraday</button>
            <button style={{flex:1,background:BLUE,border:"1px solid "+BLUE,borderRadius:6,padding:"5px 4px",fontSize:11,fontWeight:800,color:"#FFFFFF",cursor:"default"}}>1D Positional</button>
          </div>
          {tfNote ? <div style={{fontSize:10,color:T2,marginBottom:6,lineHeight:1.4}}>15m setups (range breakout, VWAP reclaim) need an intraday data feed, which is not connected. Showing verified daily scans only.</div> : null}
          <div style={{display:"flex",gap:5,marginBottom:6}}>
            {[[0,"All"],[2,"2x"],[3,"3x"],[5,"5x"]].map(function(v){
              var on = volMin==v[0];
              return <button key={v[1]} onClick={function(){setVolMin(v[0]);}} style={{flex:1,background:on?BLUE:"none",border:"1px solid "+(on?BLUE:BD),borderRadius:14,padding:"3px 0",fontSize:10,fontWeight:800,color:on?"#FFFFFF":T2,cursor:"pointer"}}>{v[1]=="All"?"All":"Vol "+v[1]}</button>;
            })}
          </div>
          {scan.state=="loading" ? <div style={{fontSize:11,color:T2,padding:"6px 0"}}>Scanning...</div> : null}
          {scan.state=="error" ? <div style={{fontSize:11,color:T2,padding:"6px 0"}}>Scanner data unavailable right now.</div> : null}
          {scan.state=="ok" && rows.length==0 ? <div style={{fontSize:11,color:T2,padding:"6px 0"}}>{volMin>0 ? "No stocks with "+volMin+"x+ volume today." : "No breakout setups in today's scan."}</div> : null}
          {rows.map(function(r){
            var tg = tagOf(r);
            var c = pct(r.chgPct);
            return (
              <div key={r.sym} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 0",borderTop:"1px solid "+BD}}>
                <div style={{minWidth:0,flex:1}}>
                  <div style={{display:"flex",alignItems:"center",gap:6}}>
                    <span style={{fontSize:13,fontWeight:800,color:T1}}>{r.sym}</span>
                    <Chip text={tg.label} color={tg.col}/>
                  </div>
                  <div style={{fontSize:10,color:T2,marginTop:2,...tnum}}>
                    LTP {num(r.ltp,2)} &middot; <span style={{color:c==null?T2:(c>=0?GREEN:RED),fontWeight:700}}>{c==null?"--":(c>=0?"+":"")+c.toFixed(2)+"%"}</span> &middot; Vol <span style={{color:r.volRatio!=null&&r.volRatio>=2?WARN:T2,fontWeight:700}}>{r.volRatio!=null ? num(r.volRatio,1)+"x" : "--"}</span>
                  </div>
                </div>
                <button onClick={function(){setTab("scalper");}} style={{background:"none",border:"1px solid "+BLUE,borderRadius:6,padding:"5px 8px",fontSize:11,fontWeight:800,color:BLUE,cursor:"pointer",flexShrink:0}}>Scalp &#9889;</button>
              </div>
            );
          })}
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:4}}>
            <span style={{fontSize:9,color:T3}}>Scalp opens the Scalper practice simulator.</span>
            <button onClick={function(){setTab("breakoutscan");}} style={{background:"none",border:"none",fontSize:10,fontWeight:800,color:BLUE,cursor:"pointer",padding:0}}>Full scanner &rarr;</button>
          </div>
        </Section>

        {/* 4. SMART MONEY OI PULSE */}
        <Section title="Smart Money OI Pulse" right={<Chip text="NOT AVAILABLE" color={T3}/>}>
          <div style={{display:"flex",justifyContent:"space-between",fontSize:10,fontWeight:700,marginBottom:3}}>
            <span style={{color:GREEN}}>Bulls --%</span>
            <span style={{color:T2,...tnum}}>NIFTY PCR --</span>
            <span style={{color:RED}}>Bears --%</span>
          </div>
          <div style={{height:6,borderRadius:3,background:BD,marginBottom:5}}></div>
          <div style={{fontSize:10,color:T2,lineHeight:1.4}}>Bulls vs Bears and PCR need a verified options-chain provider, which is not connected yet. No estimated values are shown.</div>
        </Section>

        {/* 4b. CPR NARROW */}
        <Section title="CPR Narrow Watchlist" right={<Chip text="CALCULATED" color={BLUE}/>}>
          {cprRows.length==0 ? <div style={{fontSize:11,color:T2}}>CPR needs today's index high/low - unavailable right now.</div> : null}
          {cprRows.map(function(r){
            var kc = r.kind=="NARROW" ? SENT_YELLOW : (r.kind=="WIDE" ? T2 : T3);
            return (
              <div key={r.name} style={{padding:"5px 0",borderTop:"1px solid "+BD}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:2}}>
                  <span style={{fontSize:12,fontWeight:800,color:T1}}>{r.name}</span>
                  <span style={{display:"flex",alignItems:"center",gap:6}}>
                    <span style={{fontSize:10,color:T2,...tnum}}>Width {r.width.toFixed(2)}%</span>
                    <Chip text={r.kind} color={kc}/>
                  </span>
                </div>
                <div style={{display:"flex",justifyContent:"space-between",fontSize:11,...tnum}}>
                  <span style={{color:T2}}>Pivot <b style={{color:T1}}>{num(r.pivot,1)}</b></span>
                  <span style={{color:T2}}>R1 <b style={{color:GREEN}}>{num(r.r1,1)}</b></span>
                  <span style={{color:T2}}>S1 <b style={{color:RED}}>{num(r.s1,1)}</b></span>
                </div>
              </div>
            );
          })}
          <div style={{fontSize:9,color:T3,marginTop:4}}>Uses today's session high/low/LTP (prior-day levels are not in the feed). Narrow &lt; 0.15%.</div>
        </Section>

        {/* 5. AUDIO BRIEF */}
        <div style={{display:"flex",alignItems:"center",gap:10,background:CARD,border:"1px solid "+BLUE,borderRadius:8,padding:"8px 10px",marginBottom:8,boxSizing:"border-box"}}>
          <button onClick={toggleBrief} disabled={!canSpeak || !briefText} aria-label={speaking?"Stop brief":"Play brief"} style={{width:38,height:38,borderRadius:"50%",background:(canSpeak&&briefText)?BLUE:BD,border:"none",cursor:(canSpeak&&briefText)?"pointer":"default",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
            {speaking ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="#FFFFFF"><rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/></svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M7 4l13 8-13 8V4z"/></svg>
            )}
          </button>
          <div style={{minWidth:0,flex:1}}>
            <div style={{fontSize:13,fontWeight:800,color:T1}}>1-Min Market Audio Brief</div>
            <div style={{fontSize:10,color:T2,lineHeight:1.35}}>
              {!canSpeak ? "Audio is not supported on this browser." : (briefText ? (speaking ? "Playing - tap to stop." : "Spoken from today's live mood data.") : "Available once market mood data loads.")}
            </div>
          </div>
        </div>

        {/* 5b. VERIFIED SEBI RA INSIGHTS */}
        <Section title="Verified SEBI RA Insights" right={<Chip text="INH VERIFIED ONLY" color={T2}/>}>
          {RA_IDEAS.length==0 ? (
            <div style={{fontSize:11,color:T2,lineHeight:1.45}}>No research ideas published yet. Ideas appear here only from SEBI-registered Research Analysts, each with a verified INH registration number.</div>
          ) : (
            <div style={{display:"flex",gap:8,overflowX:"auto",paddingBottom:2}}>
              {RA_IDEAS.map(function(i){
                return (
                  <div key={i.id} style={{flex:"0 0 78%",background:BG,border:"1px solid "+BD,borderRadius:8,padding:"8px 10px",boxSizing:"border-box"}}>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:6,marginBottom:3}}>
                      <span style={{fontSize:11,fontWeight:800,color:T1}}>{i.analyst}</span>
                      <Chip text={i.inh} color={GREEN}/>
                    </div>
                    <div style={{fontSize:12,fontWeight:700,color:T1,marginBottom:2}}>{i.title}</div>
                    <div style={{fontSize:10,color:T2,lineHeight:1.4}}>{i.view}</div>
                    <div style={{fontSize:9,color:T3,marginTop:4,lineHeight:1.35}}>Research analyst's view, not Breakout Pro advice. Not a recommendation.</div>
                  </div>
                );
              })}
            </div>
          )}
        </Section>

        {/* 6. QUICK TOOLS */}
        <div style={{fontSize:12,fontWeight:800,color:T1,margin:"2px 2px 6px"}}>Quick Tools</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(4, 1fr)",gap:6,marginBottom:10}}>
          {TOOLS.map(function(t){
            return (
              <button key={t.label} onClick={function(){setTab(t.tab);}} style={{background:CARD,border:"1px solid "+BD,borderRadius:8,padding:"8px 2px 6px",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:5,minWidth:0}}>
                <Svg d={t.icon} color={BLUE} size={20}/>
                <span style={{fontSize:9,fontWeight:700,color:T1,textAlign:"center",lineHeight:1.2}}>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* 7. SINGLE DISCLAIMER */}
        <div style={{fontSize:9,color:T3,lineHeight:1.45,textAlign:"center",padding:"2px 6px 10px"}}>
          Breakout Pro is for education and information only and is not SEBI-registered investment advice.<br/>
          Markets carry risk; please consult a SEBI-registered adviser before trading.
        </div>

      </div>
    </div>
  );
}
