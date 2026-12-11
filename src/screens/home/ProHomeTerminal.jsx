import { useState, useEffect } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useHomeData } from "./hooks/useHomeData";
import { useScannerData } from "./hooks/useScannerData";
import { useSmartAlerts } from "../../hooks/useSmartAlerts";
import LangSwitch from "../../components/LangSwitch";
import { Section, Chip, num, pct, istStatus, SENT_YELLOW, TNUM } from "./HomeUi";
import HomeCprCard from "./HomeCprCard";
import { MoodStrip, AudioBrief } from "./HomeMoodBrief";
import { OiPulseBanner, SebiRaBanner } from "./HomeCompactBanners";

// BreakoutPro - ProHomeTerminal.jsx
// ONE shared Pro-terminal Home for Tablet / Laptop / Desktop (the three
// EquityHome* wrappers pass variant="tablet" | "laptop" | "desktop").
// Mobile keeps its own stacked layout with the same shared sections.
//
// Layout (laptop/desktop): top strip (4 indices + market/radar/scalper) +
// AI Market Mood, then 65% / 35% columns:
//   left  - Today's Breakout Setups + Volume Shockers + 20D Crossers
//   right - OI Pulse (compact) + CPR Narrow Watchlist + Audio Brief +
//           SEBI RA Insights (compact)
// Tablet stacks the same blocks in one column and shows the language
// switcher in its top strip (tablet Home has no app header).
//
// DATA RULES (nothing invented):
//  - Indices / mood: useHomeData().mm.
//  - Setups / shockers / crossers / CPR: /api/scanner-data (daily candles;
//    CPR from PRIOR-DAY high / low / close).
//  - OI Pulse / SEBI RA: no source yet -> compact banners, no numbers.
//  - Scalp passes the tapped symbol to Scalper Mode (props.onScalp).
// Rules: no backtick, no triple-equals, ASCII only, theme via useTheme().

var TICKER = [["NIFTY 50","NIFTY",false],["BANK NIFTY","BANKNIFTY",false],["SENSEX","SENSEX",false],["INDIA VIX","VIX",true]];

export default function ProHomeTerminal(props){
  var c = useTheme().c;
  var CARD = c.card, BD = c.border, BLUE = c.blue, GREEN = c.up, RED = c.down, WARN = c.warn;
  var T1 = c.text1, T2 = c.text2, T3 = c.text3;
  var stacked = props.variant=="tablet";
  var setTab = props.setTab || function(){};
  var onScalp = function(sym){
    if(props.onScalp) props.onScalp(sym);
    else setTab("scalper");
  };
  var mm = useHomeData().mm;
  var idx = mm && mm.data && mm.data.indices ? mm.data.indices : null;
  var radar = useSmartAlerts();
  var scan = useScannerData();

  var [status, setStatus] = useState(istStatus());
  var [tfNote, setTfNote] = useState(false);
  var [volMin, setVolMin] = useState(0);

  useEffect(function(){
    var t = setInterval(function(){ setStatus(istStatus()); }, 30000);
    return function(){ clearInterval(t); };
  }, []);

  var statusColor = status.key=="OPEN" ? GREEN : (status.key=="PRE" ? SENT_YELLOW : RED);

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

  function MiniList(p){
    return (
      <div style={{minWidth:0}}>
        <div style={{fontSize:10,fontWeight:800,color:p.color,marginBottom:3}}>{p.title}</div>
        {p.rows.length==0 ? <div style={{fontSize:10,color:T3}}>{scan.state=="ok" ? "None today" : "Unavailable"}</div> : null}
        {p.rows.map(function(r){
          var ch = pct(r.chgPct);
          return (
            <div key={r.sym} style={{display:"flex",justifyContent:"space-between",gap:6,padding:"2px 0",fontSize:11,...TNUM}}>
              <span style={{fontWeight:700,color:T1}}>{r.sym}</span>
              <span style={{color:p.vol ? (r.volRatio!=null&&r.volRatio>=2?WARN:T2) : (ch==null?T2:(ch>=0?GREEN:RED)),fontWeight:700}}>
                {p.vol ? (r.volRatio!=null ? num(r.volRatio,1)+"x" : "--") : (ch==null ? "--" : (ch>=0?"+":"")+ch.toFixed(2)+"%")}
              </span>
            </div>
          );
        })}
      </div>
    );
  }

  var rowCols = "1.1fr 1.2fr 1fr 0.8fr 0.7fr auto";

  return (
    <div style={{background:c.bg,width:"100%",boxSizing:"border-box",padding:"8px 12px 10px",fontFamily:"'Inter',Arial,sans-serif",color:T1}}>

      {/* TOP STRIP: indices + market/radar/scalper bar */}
      <div style={{display:"flex",gap:8,marginBottom:8,flexWrap:stacked?"wrap":"nowrap",alignItems:"stretch"}}>
        <div style={{display:"grid",gridTemplateColumns:"repeat(4, 1fr)",gap:8,flex:1,minWidth:0}}>
          {TICKER.map(function(t){
            var d = idx ? idx[t[1]] : null;
            var has = d && d.ltp!=null;
            var ch = has ? pct(d.chgPct) : null;
            var col = ch==null ? T2 : (t[2] ? (ch>=0 ? RED : GREEN) : (ch>=0 ? GREEN : RED));
            var fr = has && d.freshness && d.freshness.status && d.freshness.status!="LIVE" ? d.freshness.status : null;
            return (
              <div key={t[1]} style={{background:CARD,border:"1px solid "+BD,borderRadius:6,padding:"6px 10px",minWidth:0}}>
                <div style={{fontSize:10,fontWeight:700,color:T3,whiteSpace:"nowrap"}}>{t[0]}{fr ? <span> &middot; {fr}</span> : null}</div>
                <div style={{display:"flex",alignItems:"baseline",gap:8,flexWrap:"wrap"}}>
                  <span style={{fontSize:15,fontWeight:800,color:has?T1:T3,...TNUM}}>{has ? num(d.ltp,2) : "--"}</span>
                  <span style={{fontSize:11,fontWeight:700,color:col,...TNUM}}>{has ? (ch==null ? "--" : (ch>=0?"+":"")+ch.toFixed(2)+"%") : "Unavailable"}</span>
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
          <button onClick={function(){onScalp("NIFTY");}} style={{background:BLUE,border:"none",borderRadius:6,padding:"7px 10px",cursor:"pointer",fontSize:11,fontWeight:800,color:"#FFFFFF",whiteSpace:"nowrap"}}>Launch Scalper &#9889;</button>
          {stacked ? <LangSwitch/> : null}
        </div>
      </div>

      <MoodStrip mm={mm} setTab={setTab} wide={true} radius={6}/>

      {/* MAIN GRID */}
      <div style={{display:"grid",gridTemplateColumns:stacked?"1fr":"65fr 35fr",gap:8,alignItems:"start",marginBottom:8}}>

        {/* LEFT 65% */}
        <div style={{display:"flex",flexDirection:"column",gap:8,minWidth:0}}>
          <Section title="Today's Breakout Setups" right={<Chip text="DAILY SCAN" color={T2}/>} radius={6} mb={0}>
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
            {tfNote ? <div style={{fontSize:10,color:T2,marginBottom:6,lineHeight:1.4}}>15m setups need an intraday data feed, which is not connected. Showing verified daily scans only.</div> : null}
            {scan.state=="loading" ? <div style={{fontSize:11,color:T2,padding:"6px 0"}}>Scanning...</div> : null}
            {scan.state=="error" ? <div style={{fontSize:11,color:T2,padding:"6px 0"}}>Data unavailable right now.</div> : null}
            {scan.state=="ok" && setups.length==0 ? <div style={{fontSize:11,color:T2,padding:"6px 0"}}>{volMin>0 ? "No stocks with "+volMin+"x+ volume today." : "No breakout setups in today's scan."}</div> : null}
            {setups.length>0 ? (
              <div style={{display:"grid",gridTemplateColumns:rowCols,gap:8,fontSize:9,fontWeight:800,color:T3,padding:"0 0 3px"}}>
                <span>SYMBOL</span><span>SETUP</span><span style={{textAlign:"right"}}>LTP</span><span style={{textAlign:"right"}}>CHG</span><span style={{textAlign:"right"}}>VOL</span><span style={{width:62}}></span>
              </div>
            ) : null}
            {setups.map(function(r){
              var tg = tagOf(r);
              var ch = pct(r.chgPct);
              return (
                <div key={r.sym} style={{display:"grid",gridTemplateColumns:rowCols,gap:8,alignItems:"center",padding:"4px 0",borderTop:"1px solid "+BD,fontSize:12,...TNUM}}>
                  <span style={{fontWeight:800,color:T1}}>{r.sym}</span>
                  <span><Chip text={tg.label} color={tg.col}/></span>
                  <span style={{textAlign:"right",color:T1}}>{num(r.ltp,2)}</span>
                  <span style={{textAlign:"right",fontWeight:700,color:ch==null?T2:(ch>=0?GREEN:RED)}}>{ch==null?"--":(ch>=0?"+":"")+ch.toFixed(2)+"%"}</span>
                  <span style={{textAlign:"right",fontWeight:700,color:r.volRatio!=null&&r.volRatio>=2?WARN:T2}}>{r.volRatio!=null ? num(r.volRatio,1)+"x" : "--"}</span>
                  <button onClick={function(){onScalp(r.sym);}} style={{width:62,background:"none",border:"1px solid "+BLUE,borderRadius:6,padding:"3px 0",fontSize:10,fontWeight:800,color:BLUE,cursor:"pointer"}}>Scalp &#9889;</button>
                </div>
              );
            })}
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:5}}>
              <span style={{fontSize:9,color:T3}}>Scalp opens Scalper Mode on that stock.</span>
              <button onClick={function(){setTab("breakoutscan");}} style={{background:"none",border:"none",fontSize:10,fontWeight:800,color:BLUE,cursor:"pointer",padding:0}}>Full scanner &rarr;</button>
            </div>
          </Section>

          <Section title="Volume Shockers &amp; High / Low Crossers" right={<Chip text="DAILY - 20D" color={T2}/>} radius={6} mb={0}>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:12}}>
              <MiniList title="VOLUME SHOCKERS" rows={shockers} color={WARN} vol={true}/>
              <MiniList title="20D HIGH CROSSERS" rows={ups} color={GREEN} vol={false}/>
              <MiniList title="20D LOW CROSSERS" rows={downs} color={RED} vol={false}/>
            </div>
            <div style={{fontSize:9,color:T3,marginTop:5}}>Daily data: volume vs 20-day average and close vs prior 20-day high/low.</div>
          </Section>
        </div>

        {/* RIGHT 35% */}
        <div style={{display:"flex",flexDirection:"column",minWidth:0}}>
          <OiPulseBanner radius={6}/>
          <HomeCprCard scan={scan} layout="table" radius={6}/>
          <AudioBrief mm={mm} radius={6}/>
          <SebiRaBanner radius={6} mb={0}/>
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
