import { useState, useEffect } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useHomeData } from "./hooks/useHomeData";
import { useSmartAlerts } from "../../hooks/useSmartAlerts";

// BreakoutPro - ProHomeTerminal.jsx
// ONE shared Pro-terminal Home for Tablet / Laptop / Desktop, so all three
// always match (EquityHomeTablet/Laptop/Desktop are thin wrappers that pass
// variant="tablet" | "laptop" | "desktop"). Mobile keeps its own stacked
// layout in EquityHomeMobile.jsx with the same sections and the same data.
//
// Layout (laptop/desktop): top strip (4 indices + market/radar/scalper bar +
// AI Market Mood) then 65% / 35% columns:
//   left  - Today's Breakout Setups + Volume Shockers + 20D High/Low Crossers
//   right - Smart Money OI Pulse (PCR) + CPR Narrow Watchlist + Audio Brief
// Tablet stacks the same blocks in one column.
//
// DATA RULES (nothing invented):
//  - Indices / CPR / mood come from the one shared useHomeData().mm source.
//  - Setups / shockers / crossers come from the existing /api/scanner-data.
//    That feed is DAILY candles (close vs prior 20-day high/low, volume vs
//    20-day average), so the 15m Intraday toggle is disabled with a note and
//    "crossers" are 20-day, not intraday day-high/low.
//  - PCR and Bulls/Bears need an options-chain provider (not connected) ->
//    honest unavailable state.
//  - CPR is calculated from today's session H/L/LTP (prior-day H/L is not in
//    the feed) and labelled CALCULATED.
//  - Alert Radar = the existing shared smart-alerts setting.
// Rules: no backtick, no triple-equals, ASCII only, theme via useTheme().

var SENT_YELLOW = "#EAB308"; // Pure Yellow - Sideways / Neutral / Mixed

function num(v, d){
  if(v==null) return "--";
  var n = Number(v);
  if(!isFinite(n)) return "--";
  return n.toLocaleString("en-IN",{minimumFractionDigits:d,maximumFractionDigits:d});
}
function pct(v){
  if(v==null) return null;
  var n = Number(v);
  return isFinite(n) ? n : null;
}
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

export default function ProHomeTerminal(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  var BG = theme.c.bg, CARD = theme.c.card, BD = theme.c.border;
  var BLUE = theme.c.blue, GREEN = theme.c.up, RED = theme.c.down, WARN = theme.c.warn;
  var T1 = theme.c.text1, T2 = theme.c.text2, T3 = theme.c.text3;
  var variant = props.variant || "laptop";
  var stacked = variant=="tablet";
  var setTab = props.setTab || function(){};
  var data = useHomeData();
  var mm = data.mm;
  var idx = mm && mm.data && mm.data.indices ? mm.data.indices : null;
  var radar = useSmartAlerts();

  var [status, setStatus] = useState(istStatus());
  var [tfNote, setTfNote] = useState(false);
  var [volMin, setVolMin] = useState(0);
  var [scan, setScan] = useState({state:"loading", rows:[]});
  var [speaking, setSpeaking] = useState(false);

  useEffect(function(){
    var t = setInterval(function(){ setStatus(istStatus()); }, 30000);
    return function(){ clearInterval(t); };
  }, []);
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
  var tnum = {fontVariantNumeric:"tabular-nums"};

  // ---- ticker (4 indices) ----
  var TICKER = [["NIFTY 50","NIFTY",false],["BANK NIFTY","BANKNIFTY",false],["SENSEX","SENSEX",false],["INDIA VIX","VIX",true]];

  // ---- scanner derived lists ----
  function byVol(a,b){
    var av = a.volRatio==null ? -1 : a.volRatio;
    var bv = b.volRatio==null ? -1 : b.volRatio;
    return bv - av;
  }
  function hasTag(r,t){ return (r.tags||[]).indexOf(t)>=0; }
  var setups = scan.rows.filter(function(r){
    return volMin<=0 || (r.volRatio!=null && r.volRatio>=volMin);
  }).sort(byVol).slice(0, stacked ? 6 : 8);
  var shockers = scan.rows.filter(function(r){ return hasTag(r,"volspike"); }).sort(byVol).slice(0,5);
  var ups = scan.rows.filter(function(r){ return hasTag(r,"breakout"); }).slice(0,5);
  var downs = scan.rows.filter(function(r){ return hasTag(r,"breakdown"); }).slice(0,5);

  function tagOf(r){
    if(hasTag(r,"breakout")) return {label:"1D Breakout", col:GREEN};
    if(hasTag(r,"breakdown")) return {label:"1D Breakdown", col:RED};
    return {label:"Volume Spike", col:WARN};
  }

  // ---- CPR ----
  var cprRows = [];
  [["NIFTY 50","NIFTY"],["BANK NIFTY","BANKNIFTY"],["FINNIFTY","FINNIFTY"],["SENSEX","SENSEX"]].forEach(function(p){
    var d = idx && idx[p[1]];
    if(!d || d.ltp==null || d.high==null || d.low==null) return;
    var H = Number(d.high), L = Number(d.low), C = Number(d.ltp);
    if(!isFinite(H) || !isFinite(L) || !isFinite(C) || H<=L) return;
    var P = (H+L+C)/3, BC = (H+L)/2, TC = 2*P - BC;
    var w = Math.abs(TC-BC)/P*100;
    cprRows.push({name:p[0], pivot:P, r1:2*P-L, s1:2*P-H, width:w, kind: w<0.15 ? "NARROW" : (w>0.30 ? "WIDE" : "NORMAL")});
  });
  cprRows.sort(function(a,b){ return a.width-b.width; });

  // ---- mood ----
  var mood = mm && mm.mood && mm.mood.score!=null ? mm.mood : null;
  var moodColor = SENT_YELLOW;
  if(mood){
    if(String(mood.label).indexOf("Bullish")>=0) moodColor = GREEN;
    else if(String(mood.label).indexOf("Bearish")>=0) moodColor = RED;
  }

  // ---- audio brief (live mood text only) ----
  var briefText = null;
  if(mood){
    var nf = idx && idx.NIFTY && idx.NIFTY.ltp!=null ? idx.NIFTY : null;
    briefText = "Breakout Pro market brief. Market mood is " + mood.label + ", stage " + mood.stage + ", " + mood.confidence + " confidence, A I score " + mood.score + " out of 100.";
    if(nf){
      var c0 = pct(nf.chgPct);
      briefText += " Nifty fifty is at " + num(nf.ltp,2) + (c0!=null ? ", " + (c0>=0 ? "up " : "down ") + Math.abs(c0).toFixed(2) + " percent." : ".");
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
      <div style={{background:CARD,border:"1px solid "+BD,borderRadius:6,padding:"8px 12px",boxSizing:"border-box",minWidth:0}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:6,gap:8}}>
          <span style={{fontSize:12,fontWeight:800,color:T1,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{p.title}</span>
          {p.right ? <span style={{flexShrink:0}}>{p.right}</span> : null}
        </div>
        {p.children}
      </div>
    );
  }
  function Chip(p){
    return <span style={{fontSize:9,fontWeight:800,color:p.color,border:"1px solid "+p.color,borderRadius:4,padding:"1px 5px",whiteSpace:"nowrap"}}>{p.text}</span>;
  }
  function MiniList(p){
    return (
      <div style={{minWidth:0}}>
        <div style={{fontSize:10,fontWeight:800,color:p.color,marginBottom:3}}>{p.title}</div>
        {p.rows.length==0 ? <div style={{fontSize:10,color:T3}}>{scan.state=="ok" ? "None today" : "Unavailable"}</div> : null}
        {p.rows.map(function(r){
          var c = pct(r.chgPct);
          return (
            <div key={r.sym} style={{display:"flex",justifyContent:"space-between",gap:6,padding:"2px 0",fontSize:11,...tnum}}>
              <span style={{fontWeight:700,color:T1}}>{r.sym}</span>
              <span style={{color:p.vol ? (r.volRatio!=null&&r.volRatio>=2?WARN:T2) : (c==null?T2:(c>=0?GREEN:RED)),fontWeight:700}}>
                {p.vol ? (r.volRatio!=null ? num(r.volRatio,1)+"x" : "--") : (c==null ? "--" : (c>=0?"+":"")+c.toFixed(2)+"%")}
              </span>
            </div>
          );
        })}
      </div>
    );
  }

  var rowCols = "1.1fr 1.2fr 1fr 0.8fr 0.7fr auto";

  return (
    <div style={{background:BG,width:"100%",boxSizing:"border-box",padding:"8px 12px 10px",fontFamily:"'Inter',Arial,sans-serif",color:T1}}>

      {/* TOP STRIP: indices + market/radar/scalper bar */}
      <div style={{display:"flex",gap:8,marginBottom:8,flexWrap:stacked?"wrap":"nowrap",alignItems:"stretch"}}>
        <div style={{display:"grid",gridTemplateColumns:"repeat(4, 1fr)",gap:8,flex:1,minWidth:0}}>
          {TICKER.map(function(t){
            var d = idx ? idx[t[1]] : null;
            var has = d && d.ltp!=null;
            var c = has ? pct(d.chgPct) : null;
            var col = c==null ? T2 : (t[2] ? (c>=0 ? RED : GREEN) : (c>=0 ? GREEN : RED));
            var fr = has && d.freshness && d.freshness.status && d.freshness.status!="LIVE" ? d.freshness.status : null;
            return (
              <div key={t[1]} style={{background:CARD,border:"1px solid "+BD,borderRadius:6,padding:"6px 10px",minWidth:0}}>
                <div style={{fontSize:10,fontWeight:700,color:T3,whiteSpace:"nowrap"}}>{t[0]}{fr ? " · "+fr : ""}</div>
                <div style={{display:"flex",alignItems:"baseline",gap:8,flexWrap:"wrap"}}>
                  <span style={{fontSize:15,fontWeight:800,color:has?T1:T3,...tnum}}>{has ? num(d.ltp,2) : "--"}</span>
                  <span style={{fontSize:11,fontWeight:700,color:col,...tnum}}>{has ? (c==null ? "--" : (c>=0?"+":"")+c.toFixed(2)+"%") : "Unavailable"}</span>
                </div>
              </div>
            );
          })}
        </div>
        <div style={{display:"flex",alignItems:"center",gap:8,background:CARD,border:"1px solid "+BD,borderRadius:6,padding:"6px 10px",flexShrink:0}}>
          <div style={{display:"flex",alignItems:"center",gap:6}}>
            <span style={{width:8,height:8,borderRadius:"50%",background:statusColor}}></span>
            <div>
              <div style={{fontSize:11,fontWeight:800,color:statusColor,whiteSpace:"nowrap"}}>{status.label}</div>
              <div style={{fontSize:9,color:T3,whiteSpace:"nowrap"}}>{status.sub}</div>
            </div>
          </div>
          <button onClick={radar.toggle} aria-pressed={radar.enabled} style={{display:"flex",alignItems:"center",gap:5,background:"none",border:"1px solid "+(radar.enabled?GREEN:BD),borderRadius:14,padding:"4px 9px",cursor:"pointer"}}>
            <span style={{width:22,height:12,borderRadius:8,background:radar.enabled?GREEN:T3,position:"relative",display:"inline-block"}}>
              <span style={{position:"absolute",top:1,left:radar.enabled?11:1,width:10,height:10,borderRadius:"50%",background:"#FFFFFF"}}></span>
            </span>
            <span style={{fontSize:10,fontWeight:800,color:radar.enabled?GREEN:T2,whiteSpace:"nowrap"}}>Alert Radar {radar.enabled?"ON":"OFF"}</span>
          </button>
          <button onClick={function(){setTab("scalper");}} style={{background:BLUE,border:"none",borderRadius:6,padding:"7px 10px",cursor:"pointer",fontSize:11,fontWeight:800,color:"#FFFFFF",whiteSpace:"nowrap"}}>Launch Scalper &#9889;</button>
        </div>
      </div>

      {/* AI MARKET MOOD strip */}
      <div onClick={function(){setTab("marketmood");}} style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap",background:CARD,border:"1px solid "+BD,borderRadius:6,padding:"6px 12px",marginBottom:8,cursor:"pointer"}}>
        <span style={{fontSize:11,fontWeight:800,color:T2,whiteSpace:"nowrap"}}>AI Market Mood</span>
        {mood ? (
          <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap",minWidth:0,flex:1}}>
            <span style={{display:"flex",alignItems:"center",gap:6}}>
              <span style={{width:8,height:8,borderRadius:"50%",background:moodColor}}></span>
              <span style={{fontSize:13,fontWeight:900,color:moodColor}}>{String(mood.label).toUpperCase()}</span>
            </span>
            <span style={{fontSize:11,color:T2,...tnum}}>{mood.stage} &middot; {mood.confidence} confidence &middot; AI Score {mood.score}/100</span>
            {mm.ai && mm.ai.now ? <span style={{fontSize:11,color:T1,flex:1,minWidth:160,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{mm.ai.now}</span> : null}
          </div>
        ) : <span style={{fontSize:11,color:T3}}>{mm && mm.status=="loading" ? "Loading..." : "Unavailable right now"}</span>}
        <span style={{fontSize:10,fontWeight:800,color:BLUE,whiteSpace:"nowrap"}}>Details &rarr;</span>
      </div>

      {/* MAIN GRID */}
      <div style={{display:"grid",gridTemplateColumns:stacked?"1fr":"65fr 35fr",gap:8,alignItems:"start",marginBottom:8}}>

        {/* LEFT 65% */}
        <div style={{display:"flex",flexDirection:"column",gap:8,minWidth:0}}>
          <Section title="Today's Breakout Setups" right={<Chip text="DAILY SCAN" color={T2}/>}>
            <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:6,flexWrap:"wrap"}}>
              <div style={{display:"flex",gap:6}}>
                <button onClick={function(){setTfNote(true);}} style={{background:"none",border:"1px dashed "+BD,borderRadius:6,padding:"4px 10px",fontSize:11,fontWeight:700,color:T3,cursor:"pointer"}}>15m Intraday</button>
                <button style={{background:BLUE,border:"1px solid "+BLUE,borderRadius:6,padding:"4px 10px",fontSize:11,fontWeight:800,color:"#FFFFFF",cursor:"default"}}>1D Positional</button>
              </div>
              <div style={{display:"flex",gap:5,marginLeft:"auto"}}>
                {[[0,"All"],[2,"2x"],[3,"3x"],[5,"5x"]].map(function(v){
                  var on = volMin==v[0];
                  return <button key={v[1]} onClick={function(){setVolMin(v[0]);}} style={{background:on?BLUE:"none",border:"1px solid "+(on?BLUE:BD),borderRadius:14,padding:"3px 10px",fontSize:10,fontWeight:800,color:on?"#FFFFFF":T2,cursor:"pointer"}}>{v[1]=="All" ? "All" : "Vol "+v[1]}</button>;
                })}
              </div>
            </div>
            {tfNote ? <div style={{fontSize:10,color:T2,marginBottom:6,lineHeight:1.4}}>15m setups (range breakout, VWAP reclaim) need an intraday data feed, which is not connected. Showing verified daily scans only.</div> : null}
            {scan.state=="loading" ? <div style={{fontSize:11,color:T2,padding:"6px 0"}}>Scanning...</div> : null}
            {scan.state=="error" ? <div style={{fontSize:11,color:T2,padding:"6px 0"}}>Scanner data unavailable right now.</div> : null}
            {scan.state=="ok" && setups.length==0 ? <div style={{fontSize:11,color:T2,padding:"6px 0"}}>{volMin>0 ? "No stocks with "+volMin+"x+ volume today." : "No breakout setups in today's scan."}</div> : null}
            {setups.length>0 ? (
              <div style={{display:"grid",gridTemplateColumns:rowCols,gap:8,fontSize:9,fontWeight:800,color:T3,padding:"0 0 3px"}}>
                <span>SYMBOL</span><span>SETUP</span><span style={{textAlign:"right"}}>LTP</span><span style={{textAlign:"right"}}>CHG</span><span style={{textAlign:"right"}}>VOL</span><span style={{width:62}}></span>
              </div>
            ) : null}
            {setups.map(function(r){
              var tg = tagOf(r);
              var c = pct(r.chgPct);
              return (
                <div key={r.sym} style={{display:"grid",gridTemplateColumns:rowCols,gap:8,alignItems:"center",padding:"4px 0",borderTop:"1px solid "+BD,fontSize:12,...tnum}}>
                  <span style={{fontWeight:800,color:T1}}>{r.sym}</span>
                  <span><Chip text={tg.label} color={tg.col}/></span>
                  <span style={{textAlign:"right",color:T1}}>{num(r.ltp,2)}</span>
                  <span style={{textAlign:"right",fontWeight:700,color:c==null?T2:(c>=0?GREEN:RED)}}>{c==null?"--":(c>=0?"+":"")+c.toFixed(2)+"%"}</span>
                  <span style={{textAlign:"right",fontWeight:700,color:r.volRatio!=null&&r.volRatio>=2?WARN:T2}}>{r.volRatio!=null ? num(r.volRatio,1)+"x" : "--"}</span>
                  <button onClick={function(){setTab("scalper");}} style={{width:62,background:"none",border:"1px solid "+BLUE,borderRadius:6,padding:"3px 0",fontSize:10,fontWeight:800,color:BLUE,cursor:"pointer"}}>Scalp &#9889;</button>
                </div>
              );
            })}
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:5}}>
              <span style={{fontSize:9,color:T3}}>Scalp opens the Scalper practice simulator.</span>
              <button onClick={function(){setTab("breakoutscan");}} style={{background:"none",border:"none",fontSize:10,fontWeight:800,color:BLUE,cursor:"pointer",padding:0}}>Full scanner &rarr;</button>
            </div>
          </Section>

          <Section title="Volume Shockers &amp; High / Low Crossers" right={<Chip text="DAILY - 20D" color={T2}/>}>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:12}}>
              <MiniList title="VOLUME SHOCKERS" rows={shockers} color={WARN} vol={true}/>
              <MiniList title="20D HIGH CROSSERS" rows={ups} color={GREEN} vol={false}/>
              <MiniList title="20D LOW CROSSERS" rows={downs} color={RED} vol={false}/>
            </div>
            <div style={{fontSize:9,color:T3,marginTop:5}}>Daily data: volume vs 20-day average and close vs prior 20-day high/low. Intraday day-high/low feed is not connected.</div>
          </Section>
        </div>

        {/* RIGHT 35% */}
        <div style={{display:"flex",flexDirection:"column",gap:8,minWidth:0}}>
          <Section title="Smart Money OI Pulse &amp; PCR" right={<Chip text="NOT AVAILABLE" color={T3}/>}>
            <div style={{display:"flex",justifyContent:"space-between",fontSize:10,fontWeight:700,marginBottom:3,...tnum}}>
              <span style={{color:GREEN}}>Bulls --%</span>
              <span style={{color:T2}}>NIFTY PCR --</span>
              <span style={{color:RED}}>Bears --%</span>
            </div>
            <div style={{height:6,borderRadius:3,background:BD,marginBottom:5}}></div>
            <div style={{fontSize:10,color:T2,lineHeight:1.4}}>Needs a verified options-chain provider, which is not connected yet. No estimated values are shown.</div>
          </Section>

          <Section title="CPR Narrow Watchlist" right={<Chip text="CALCULATED" color={BLUE}/>}>
            {cprRows.length==0 ? <div style={{fontSize:11,color:T2}}>CPR needs today's index high/low - unavailable right now.</div> : null}
            {cprRows.length>0 ? (
              <div style={{display:"grid",gridTemplateColumns:"1.3fr 1fr 1fr 1fr 0.9fr",gap:6,fontSize:9,fontWeight:800,color:T3,paddingBottom:3}}>
                <span>INDEX</span><span style={{textAlign:"right"}}>PIVOT</span><span style={{textAlign:"right"}}>R1</span><span style={{textAlign:"right"}}>S1</span><span style={{textAlign:"right"}}>WIDTH</span>
              </div>
            ) : null}
            {cprRows.map(function(r){
              var kc = r.kind=="NARROW" ? SENT_YELLOW : (r.kind=="WIDE" ? T2 : T3);
              return (
                <div key={r.name} style={{borderTop:"1px solid "+BD,padding:"4px 0"}}>
                  <div style={{display:"grid",gridTemplateColumns:"1.3fr 1fr 1fr 1fr 0.9fr",gap:6,fontSize:11,alignItems:"center",...tnum}}>
                    <span style={{fontWeight:800,color:T1}}>{r.name}</span>
                    <span style={{textAlign:"right",color:T1}}>{num(r.pivot,1)}</span>
                    <span style={{textAlign:"right",color:GREEN}}>{num(r.r1,1)}</span>
                    <span style={{textAlign:"right",color:RED}}>{num(r.s1,1)}</span>
                    <span style={{textAlign:"right",color:kc,fontWeight:800}}>{r.width.toFixed(2)}%</span>
                  </div>
                  <div style={{textAlign:"right",marginTop:1}}><Chip text={r.kind} color={kc}/></div>
                </div>
              );
            })}
            <div style={{fontSize:9,color:T3,marginTop:4}}>Uses today's session high/low/LTP (prior-day levels are not in the feed). Narrow &lt; 0.15%.</div>
          </Section>

          <div style={{display:"flex",alignItems:"center",gap:10,background:CARD,border:"1px solid "+BLUE,borderRadius:6,padding:"8px 12px"}}>
            <button onClick={toggleBrief} disabled={!canSpeak || !briefText} aria-label={speaking?"Stop brief":"Play brief"} style={{width:34,height:34,borderRadius:"50%",background:(canSpeak&&briefText)?BLUE:BD,border:"none",cursor:(canSpeak&&briefText)?"pointer":"default",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
              {speaking ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="#FFFFFF"><rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/></svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M7 4l13 8-13 8V4z"/></svg>
              )}
            </button>
            <div style={{minWidth:0,flex:1}}>
              <div style={{fontSize:12,fontWeight:800,color:T1}}>1-Min Market Audio Brief</div>
              <div style={{fontSize:10,color:T2,lineHeight:1.35}}>
                {!canSpeak ? "Audio is not supported on this browser." : (briefText ? (speaking ? "Playing - click to stop." : "Spoken from today's live mood data.") : "Available once market mood data loads.")}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SINGLE DISCLAIMER */}
      <div style={{fontSize:9,color:T3,lineHeight:1.45,textAlign:"center",padding:"2px 6px 0"}}>
        Breakout Pro is for education and information only and is not SEBI-registered investment advice.<br/>
        Markets carry risk; please consult a SEBI-registered adviser before trading.
      </div>
    </div>
  );
}
