import { useState, useEffect } from "react";
import { nowT } from "../utils/helpers";
import { getMarketStatus, usePulseIndices, fmtNum, fmtPct } from "./PulseData";
import { useScannerData } from "./home/hooks/useScannerData";
import { useSharedMood } from "../state/sharedMood";
import PulseOverview from "./PulseOverview";
import PulseIndexDetail from "./PulseIndexDetail";

import { useTheme } from "../theme/ThemeProvider";
var DB="#050816",CB="#0B1224",BD="#1B2A4D";
var G="#00C853",G2="#00E676",R="#EF4444";
var BLUE="#3B82F6";
var T1="#FFFFFF",T2="#8FA2C9",T3="#5B6472";

function buildPrompt(){
  var today=new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  var p="You are an expert Indian stock market analyst. It is "+today+". Give a complete Market Pulse for Indian traders.";
  p+=" Include these sections with clear headers:";
  p+=" 1. OVERNIGHT SUMMARY: What happened globally (US markets, SGX Nifty, crude oil, gold, dollar index).";
  p+=" 2. TODAY MARKET OUTLOOK: Expected direction for NIFTY and BANKNIFTY, key levels.";
  p+=" 3. GEOPOLITICAL IMPACT: Any ongoing geopolitical events affecting markets.";
  p+=" 4. STOCKS TO WATCH: 5 stocks with reason they may move (educational - not advice).";
  p+=" 5. OPTIONS EDUCATION: Whether setup favors Call or Put buyers (technical only, not advice).";
  p+=" 6. SECTOR FOCUS: Which sectors look strong/weak and why.";
  p+=" 7. KEY EVENTS: Any results, RBI news, FII data, important events.";
  p+=" 8. CHECKLIST: 5 things trader must check.";
  p+=" Format clearly with numbered sections. Be specific with NIFTY levels. End with disclaimer this is educational only, not SEBI registered advice.";
  return p;
}


export default function MorningPulse(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  BD=theme.c.border; CB=theme.c.card; DB=theme.c.bg; G2=theme.c.up; R=theme.c.down; T2=theme.c.text2;
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks above.
  var BLUE = theme.c.blue, G = theme.c.brand, T3 = theme.c.text3; T1=theme.c.text1;

  var setTab=props.setTab||function(){};
  var [pulse,setPulse]=useState("");
  var [loading,setLoading]=useState(false);
  var [error,setError]=useState("");
  var [tab,setTab2]=useState("overview");
  var [lastFetch,setLastFetch]=useState("");
  var [status,setStatus]=useState(getMarketStatus());

  var now=new Date();
  var dateStr=now.toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long"});
  var timeStr=nowT(now);

  useEffect(function(){
    var t=setInterval(function(){setStatus(getMarketStatus());},30000);
    return function(){clearInterval(t);};
  },[]);

  function getPulse(){
    setLoading(true);setError("");setPulse("");
    fetch("/api/ai",{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({messages:[{role:"user",content:buildPrompt()}],max_tokens:2000}),
    })
    .then(function(r){return r.json();})
    .then(function(data){
      if(!data||!data.ok){setError("AI is temporarily unavailable. Please try again later.");setLoading(false);return;}
      var txt=data.text;
      if(!txt){setError("Empty response. Please try again.");setLoading(false);return;}
      setPulse(txt);setLastFetch(timeStr);setLoading(false);
    })
    .catch(function(){setError("Network error. Please check your internet.");setLoading(false);});
  }

  function renderPulse(text){
    if(!text)return null;
    var lines=text.split(String.fromCharCode(10)).filter(function(l){return l.trim();});
    return lines.map(function(line,i){
      var clean=line.replace(/\*\*/g,"").replace(/^#+\s*/,"");
      var isH=/^[0-9]+\./.test(clean.trim())||(clean.length<60&&clean.toUpperCase()==clean&&clean.length>3);
      var isBullet=/^[-*]/.test(line.trim());
      if(isH)return <div key={i} style={{fontSize:12,fontWeight:800,color:BLUE,marginTop:16,marginBottom:4,paddingBottom:4,borderBottom:"1px solid rgba(37,99,235,0.2)"}}>{clean}</div>;
      if(isBullet)return <div key={i} style={{display:"flex",gap:8,marginBottom:4}}><span style={{color:G2,flexShrink:0}}>&#8226;</span><span style={{fontSize:12,color:T1,lineHeight:1.7}}>{clean.replace(/^[-*]\s*/,"")}</span></div>;
      return <div key={i} style={{fontSize:12,color:T1,lineHeight:1.8,marginBottom:4}}>{clean}</div>;
    });
  }


  // Live sources only: index rows (quote store + GIFT NIFTY feed), breadth and
  // movers from the shared scanner store, global cues from the shared mood feed.
  var rows=usePulseIndices();
  var scan=useScannerData();
  var mm=useSharedMood();
  var breadth=scan.breadth&&scan.breadth.total>0?scan.breadth:null;
  var globalItems=mm&&mm.data&&mm.data.global&&mm.data.global.status!="UNAVAILABLE"&&mm.data.global.items?mm.data.global.items:[];
  var volWatch=(scan.movers||[]).filter(function(m){return typeof m.volRatio=="number"&&m.volRatio>=1.5;}).sort(function(a,b){return b.volRatio-a.volRatio;}).slice(0,5);
  var [selKey,setSelKey]=useState(null);
  var selIdx=selKey?rows.filter(function(r){return r.key==selKey;})[0]:null;

  if(selIdx) return <PulseIndexDetail idx={selIdx} onBack={function(){setSelKey(null);}}/>;

  return (
    <div style={{background:DB,minHeight:"100vh",fontFamily:"Inter,Arial,sans-serif",paddingBottom:80}}>

      {/* HEADER */}
      <div style={{background:theme.c.bg,padding:"16px 16px",borderBottom:"1px solid "+BD}}>

        {/* TITLE ROW - compact */}
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            <span style={{fontSize:16}} dangerouslySetInnerHTML={{__html:"&#129504;"}}/>
            <div>
              <div style={{fontSize:18,fontWeight:900,color:T1}}>Market <span style={{color:BLUE}}>Briefing</span></div>
              <div style={{fontSize:12,color:T2,marginTop:4}}>{dateStr}  {timeStr}</div>
            </div>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:8,background:"rgba(255,255,255,0.04)",border:"1px solid "+BD,borderRadius:20,padding:"4px 12px"}}>
            <div style={{width:7,height:7,borderRadius:"50%",background:status.dot,animation:status.phase=="live"?"pulse-dot 1.4s infinite":"none",flexShrink:0}}></div>
            <span style={{fontSize:12,fontWeight:800,color:status.col}}>{status.label}</span>
          </div>
        </div>

        {/* MARKET SUMMARY SNAPSHOT - horizontal indices + breadth */}
        <div style={{background:CB,border:"1px solid rgba(0,143,57,0.18)",borderRadius:16,padding:"16px",marginBottom:12}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
            <span style={{fontSize:12,fontWeight:800,color:T1}}>Indices</span>
            <span style={{fontSize:12,color:T2,fontWeight:700}}>{breadth?"NIFTY 50 breadth":"Breadth: Data unavailable"}</span>
          </div>
          <div style={{display:"flex",gap:8,overflowX:"auto",WebkitOverflowScrolling:"touch",marginBottom:12}}>
            {rows.map(function(x){
              return (
                <div key={x.key} onClick={function(){setSelKey(x.key);}} style={{background:theme.c.card2,border:"1px solid "+BD,borderRadius:12,padding:"10px 12px",minWidth:115,flexShrink:0,cursor:"pointer"}}>
                  <div style={{fontSize:12,color:T2,marginBottom:4,fontWeight:600}}>{x.label}</div>
                  {x.ltp!=null?<div style={{fontSize:16,fontWeight:800,color:T1,fontFamily:"monospace",marginBottom:4}}>{fmtNum(x.ltp)}</div>:<div style={{fontSize:12,color:T2,marginBottom:4}}>Data unavailable</div>}
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                    <span style={{fontSize:12,fontWeight:700,color:x.up==null?T2:(x.up?G2:R)}}>{x.pct!=null?fmtPct(x.pct):""}</span>
                    <span style={{fontSize:12,color:T3}}>&#8250;</span>
                  </div>
                </div>
              );
            })}
          </div>
          {/* breadth bar - advancing / declining NIFTY 50 stocks from the shared scanner store */}
          {breadth?(
            <div>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                <span style={{fontSize:12,color:G2,fontWeight:700}}>Adv {breadth.adv}</span>
                <span style={{fontSize:12,color:R,fontWeight:700}}>Dec {breadth.dec}</span>
              </div>
              <div style={{height:5,borderRadius:3,overflow:"hidden",display:"flex",background:theme.c.card2}}>
                <div style={{width:(breadth.adv/breadth.total*100)+"%",background:G2}}></div>
                <div style={{width:(breadth.dec/breadth.total*100)+"%",background:R}}></div>
              </div>
            </div>
          ):null}
        </div>

        {/* TABS */}
        <div style={{display:"flex",gap:4}}>
          {[["overview","Overview"],["global","Global"],["stocks","Stocks"],["ai","AI Analysis"]].map(function(t){
            var act=tab==t[0];
            return <button key={t[0]} onClick={function(){setTab2(t[0]);}} style={{flex:1,background:act?"rgba(37,99,235,0.15)":"rgba(255,255,255,0.04)",border:"1px solid "+(act?BLUE:BD),borderRadius:8,padding:"8px 4px",color:act?BLUE:T2,fontSize:12,fontWeight:act?700:400,cursor:"pointer",fontFamily:"inherit"}}>{t[1]}</button>;
          })}
        </div>
      </div>

      <div style={{padding:"12px 16px 0"}}>

        {error?<div style={{background:"rgba(239,68,68,0.1)",border:"1px solid rgba(239,68,68,0.3)",borderRadius:12,padding:12,marginBottom:12}}><div style={{fontSize:12,color:R}}>{error}</div></div>:null}

        {/* OVERVIEW TAB */}
        {tab=="overview"?<PulseOverview/>:null}

        {/* GLOBAL TAB */}
        {tab=="global"?(
          <div>
            {globalItems.length?(
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                {globalItems.map(function(g){
                  return (
                    <div key={g.name} style={{background:CB,border:"1px solid "+BD,borderRadius:16,padding:"12px 12px"}}>
                      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4}}>
                        <span style={{fontSize:12,color:T2,fontWeight:600}}>{g.name}</span>
                        <span style={{fontSize:12,fontWeight:700,color:g.chgPct==null?T2:(g.chgPct>=0?G2:R)}}>{fmtPct(g.chgPct)}</span>
                      </div>
                      <div style={{fontSize:14,fontWeight:800,color:T1,fontFamily:"monospace"}}>{fmtNum(g.ltp)}</div>
                      {g.freshness?<div style={{fontSize:11,color:T3,marginTop:2}}>{g.freshness}</div>:null}
                    </div>
                  );
                })}
              </div>
            ):<div style={{fontSize:12,color:T2,padding:"16px 0",textAlign:"center"}}>{!mm||mm.status=="loading"?"Loading...":"Data unavailable"}</div>}
          </div>
        ):null}

        {/* STOCKS TAB */}
        {tab=="stocks"?(
          <div>
            <div style={{background:"rgba(37,99,235,0.08)",border:"1px solid rgba(37,99,235,0.2)",borderRadius:14,padding:12,marginBottom:12}}>
              <div style={{fontSize:12,fontWeight:700,color:BLUE,marginBottom:4}}>Unusual Volume (NIFTY 50)</div>
              <div style={{fontSize:12,color:T2}}>Stocks trading at 1.5x or more of their 15-session average volume. Educational only, not buy/sell advice.</div>
            </div>
            {volWatch.length?volWatch.map(function(s){
              var up=typeof s.chgPct=="number"?s.chgPct>=0:null;
              return (
                <div key={s.sym} style={{background:CB,border:"1px solid "+BD,borderRadius:14,padding:12,marginBottom:8,borderLeft:"3px solid "+BLUE}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4}}>
                    <div style={{fontSize:15,fontWeight:900,color:T1}}>{s.sym}</div>
                    <span style={{background:theme.c.blueSoft,color:BLUE,borderRadius:20,padding:"2px 10px",fontSize:12,fontWeight:700}}>{s.volRatio.toFixed(2)}x vol</span>
                  </div>
                  <div style={{fontSize:12,color:T2,lineHeight:1.6}}>LTP {fmtNum(s.ltp)} <span style={{color:up==null?T2:(up?G2:R),fontWeight:700}}>{fmtPct(s.chgPct)}</span>{s.date?" - session "+s.date:""}</div>
                </div>
              );
            }):<div style={{fontSize:12,color:T2,padding:"16px 0",textAlign:"center"}}>{scan.state=="loading"?"Loading...":(scan.state=="ok"?"No NIFTY 50 stock at 1.5x volume right now.":"Data unavailable")}</div>}
            <div style={{background:"rgba(249,115,22,0.06)",border:"1px solid rgba(249,115,22,0.15)",borderRadius:10,padding:12,marginTop:4}}>
              <div style={{fontSize:12,color:theme.c.warn}}>These are educational observations only. Not SEBI registered advice.</div>
            </div>
          </div>
        ):null}

        {/* AI ANALYSIS TAB */}
        {tab=="ai"?(
          <div>
            {!pulse&&!loading?(
              <div style={{textAlign:"center",padding:"40px 24px"}}>
                <div style={{fontSize:32,marginBottom:16}} dangerouslySetInnerHTML={{__html:"&#129302;"}}/>
                <div style={{fontSize:16,fontWeight:800,color:T1,marginBottom:8}}>AI Market Pulse</div>
                <div style={{fontSize:12,color:T2,lineHeight:1.8,marginBottom:24}}>Get complete AI analysis - overnight events, geopolitics, stocks to watch, options setup, market prediction - powered by Groq Llama 3.3</div>
                <button onClick={getPulse} style={{background:BLUE,border:"none",borderRadius:12,padding:"12px 24px",color:"#fff",fontSize:14,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>Get AI Pulse</button>
              </div>
            ):null}

            {loading?(
              <div style={{padding:"24px 0"}}>
                {[90,70,85,60,75].map(function(w,i){
                  return <div key={i} style={{background:"rgba(255,255,255,0.06)",borderRadius:6,height:12,width:w+"%",marginBottom:12}}></div>;
                })}
                <div style={{textAlign:"center",color:T2,fontSize:12,marginTop:12}}>AI analyzing markets...</div>
              </div>
            ):null}

            {pulse&&!loading?(
              <div>
                {lastFetch?<div style={{fontSize:12,color:T2,marginBottom:8}}>Last updated: {lastFetch}</div>:null}
                <div style={{background:CB,border:"1px solid rgba(0,200,83,0.15)",borderRadius:16,padding:16,marginBottom:12}}>
                  {renderPulse(pulse)}
                </div>
                <button onClick={getPulse} style={{width:"100%",background:"rgba(0,200,83,0.08)",border:"1px solid rgba(0,200,83,0.2)",borderRadius:12,padding:12,color:G2,fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>Refresh Analysis</button>
              </div>
            ):null}
          </div>
        ):null}

      </div>

      <style>{"@keyframes pulse-dot{0%,100%{opacity:1}50%{opacity:0.3}}"}</style>
    </div>
  );
        }
