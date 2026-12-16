import { useState } from "react";
import { getScannerDetail, liveScanResults, hasLiveSource } from "./ScannerDetailData";
import { useScannerData } from "./home/hooks/useScannerData";
import { useSharedMood } from "../state/sharedMood";

import { useTheme } from "../theme/ThemeProvider";
import { speak as engineSpeak } from "../alerts/voiceEngine.js";
// BreakoutPro - ScannerDetailPro.jsx
// Market Intelligence page for each scanner. Matches and metrics come from the
// shared scanner store (NIFTY 50 daily candles) and the shared mood feed (VIX);
// a scanner with no live source says "Data unavailable".
// Educational only. SEBI-safe. Rules: no backtick, no triple-equals, ASCII.

var BG="#050505",CARD="#101318",CARD2="#0B0E13",BD="#1B2330",BD2="#141821";
var UP="#22C55E",DOWN="#EF4444",BLUE="#3B82F6";
var T1="#FFFFFF",T2="#A0A7B4",T3="#5B6472";

function fmtPx(v){ return typeof v=="number" ? v.toLocaleString("en-IN",{maximumFractionDigits:2}) : "--"; }

export default function ScannerDetailPro(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  BD=theme.c.border; DOWN=theme.c.down;
  BLUE=theme.c.blue; 
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks above.
  var BD2 = theme.c.border2, BG = theme.c.bg, CARD = theme.c.card, CARD2 = theme.c.card2, BLUE=theme.c.blue, T2 = theme.c.text2, T3 = theme.c.text3; T1=theme.c.text1; UP=theme.c.up;

  var it=props.item;
  var d=getScannerDetail(it.id);
  var scan=useScannerData();
  var mm=useSharedMood();
  var results=liveScanResults(it.id, scan);      // null = no live source / not loaded
  var live=hasLiveSource(it.id);
  var withVol=(results||[]).filter(function(r){ return r.volRatio!=null; });
  var avgRvol=withVol.length ? withVol.reduce(function(a,r){ return a+r.volRatio; },0)/withVol.length : null;
  var nUp=(results||[]).filter(function(r){ return r.chgPct!=null && r.chgPct>0; }).length;
  var nDn=(results||[]).filter(function(r){ return r.chgPct!=null && r.chgPct<0; }).length;
  var metrics=results ? [{k:"Detected",v:String(results.length)},{k:"Avg RVOL",v:avgRvol!=null?avgRvol.toFixed(2)+"x":"--"},{k:"Up",v:String(nUp)},{k:"Down",v:String(nDn)}] : [];
  var br=scan.breadth&&scan.breadth.total>0?scan.breadth:null;
  var allVol=(scan.movers||[]).filter(function(m){ return typeof m.volRatio=="number"; });
  var mktRvol=allVol.length ? allVol.reduce(function(a,m){ return a+m.volRatio; },0)/allVol.length : null;
  var vix=mm&&mm.data&&mm.data.indices&&mm.data.indices.VIX&&typeof mm.data.indices.VIX.ltp=="number" ? mm.data.indices.VIX.ltp : null;
  var bm=scan.benchmark&&typeof scan.benchmark.chgPct=="number" ? scan.benchmark.chgPct : null;
  var noneText=!live ? "Data unavailable - no live source is connected for this scanner yet." : (scan.state=="loading" ? "Loading..." : (scan.state=="ok" ? "No NIFTY 50 stock matches right now." : "Data unavailable"));
  var [copilot,setCopilot]=useState(false);

  function speak(txt){
    try{
      engineSpeak(txt);
    }catch(e){}
  }
  function Sec(p){ return <div style={{marginBottom:16}}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}><span style={{fontSize:12,fontWeight:800,color:T1,letterSpacing:0.3}}>{p.t}</span>{p.right}</div>{p.children}</div>; }

  return (
    <div style={{background:BG,minHeight:"100vh",fontFamily:"Inter,Arial,sans-serif",paddingBottom:90}}>
      {/* HEADER */}
      <div style={{background:BG,padding:"12px 16px",borderBottom:"1px solid "+BD,display:"flex",alignItems:"center",gap:12,position:"sticky",top:0,zIndex:10}}>
        <button onClick={props.onBack} style={{background:"rgba(255,255,255,0.06)",border:"none",borderRadius:8,width:44,height:44,color:T1,fontSize:16,cursor:"pointer"}}>&#8592;</button>
        <div style={{flex:1}}>
          <div style={{fontSize:18,fontWeight:900,color:T1}}>{it.title}</div>
          <div style={{fontSize:12,color:T2}}>Market Intelligence Dashboard</div>
        </div>
        <button onClick={function(){setCopilot(true);speak(d.copilot);}} style={{background:"rgba(59,130,246,0.12)",border:"1px solid rgba(59,130,246,0.3)",borderRadius:9,padding:"8px 12px",color:BLUE,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>&#129302; Copilot</button>
      </div>

      <div style={{padding:16}}>
        {/* 1. SCANNER SUMMARY */}
        <Sec t="SCANNER SUMMARY">
          <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:12}}>
            <div style={{fontSize:12,color:T1,lineHeight:1.65}}>{d.summary}</div>
            {metrics.length?<div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1fr",gap:8,marginTop:12}}>
              {metrics.map(function(m,i){
                return <div key={i} style={{background:CARD2,borderRadius:16,padding:"8px 4px",textAlign:"center"}}><div style={{fontSize:12,color:T3}}>{m.k}</div><div style={{fontSize:12,fontWeight:800,color:T1,marginTop:4}}>{m.v}</div></div>;
              })}
            </div>:null}
          </div>
        </Sec>

        {/* 2. LIVE DETECTION LIST - rich cards */}
        <Sec t={"LIVE DETECTION"+(results?" ("+results.length+")":"")}>
          <div style={{fontSize:12,color:T3,marginBottom:8,marginTop:-4}}>NIFTY 50 stocks, daily candles. Tap a stock for full detail. Not a buy or sell list.</div>
          {results&&results.length?results.map(function(s){
            var up=s.chgPct!=null?s.chgPct>=0:null;
            return (
              <div key={s.sym} onClick={function(){if(props.onStock)props.onStock(s);}} style={{background:CARD,border:"1px solid "+BD,borderRadius:14,padding:"10px 12px",marginBottom:6,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}>
                <div style={{fontSize:14,fontWeight:800,color:T1}}>{s.sym}</div>
                <div style={{display:"flex",gap:12,alignItems:"center",fontSize:12}}>
                  {s.volRatio!=null?<span style={{color:s.volRatio>=2?BLUE:T2}}>RVOL {s.volRatio.toFixed(2)}x</span>:null}
                  {s.rsi14!=null&&it.id=="rsi"?<span style={{color:T2}}>RSI {s.rsi14.toFixed(1)}</span>:null}
                  <span style={{fontFamily:"monospace",fontWeight:800,color:T1}}>Rs {fmtPx(s.ltp)}</span>
                  {up!=null?<span style={{fontWeight:700,color:up?UP:DOWN}}>{up?"+":""}{s.chgPct.toFixed(2)}%</span>:null}
                </div>
              </div>
            );
          }):<div style={{background:CARD,border:"1px solid "+BD,borderRadius:14,padding:12,fontSize:12,color:T2}}>{noneText}</div>}
        </Sec>

        {/* 3. AI DEEP ANALYSIS */}
        <Sec t="AI DEEP ANALYSIS" right={<button onClick={function(){speak(d.ai);}} style={{background:"rgba(59,130,246,0.12)",border:"1px solid rgba(59,130,246,0.3)",borderRadius:8,padding:"4px 12px",color:BLUE,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>&#128266;</button>}>
          <div style={{background:theme.c.card,border:"1px solid rgba(59,130,246,0.25)",borderRadius:16,padding:16}}>
            <div style={{fontSize:12,color:T1,lineHeight:1.7}}>{d.ai}</div>
          </div>
        </Sec>

        {/* 4. LIVE TECHNICAL METRICS */}
        <Sec t="LIVE TECHNICAL METRICS">
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            {[["NIFTY 50 (1D)",bm!=null?(bm>=0?"+":"")+bm.toFixed(2)+"%":"Data unavailable",bm==null?T2:(bm>=0?UP:DOWN)],["Breadth (NIFTY 50)",br?br.adv+" adv / "+br.dec+" dec":"Data unavailable",T1],["India VIX",vix!=null?vix.toFixed(2):"Data unavailable",T1],["Avg RVOL (NIFTY 50)",mktRvol!=null?mktRvol.toFixed(2)+"x":"Data unavailable",BLUE]].map(function(m,i){
              return <div key={i} style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:12}}><div style={{fontSize:12,color:T2}}>{m[0]}</div><div style={{fontSize:14,fontWeight:800,color:m[2],marginTop:4}}>{m[1]}</div></div>;
            })}
          </div>
        </Sec>

        {/* 7. LEARN SECTION */}
        <Sec t="LEARN THIS SCANNER">
          <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:12}}>
            <div style={{fontSize:12,color:T1,lineHeight:1.65}}>{d.learn}</div>
          </div>
        </Sec>

        {/* 8. SIMILAR SCANNERS */}
        {d.similar.length?(
          <Sec t="SIMILAR SCANNERS">
            <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
              {d.similar.map(function(s,i){
                return <span key={i} style={{fontSize:12,color:BLUE,background:"rgba(59,130,246,0.1)",border:"1px solid rgba(59,130,246,0.25)",borderRadius:14,padding:"8px 12px"}}>{s}</span>;
              })}
            </div>
          </Sec>
        ):null}

        <div style={{background:"rgba(249,115,22,0.06)",border:"1px solid rgba(249,115,22,0.15)",borderRadius:10,padding:12}}>
          <div style={{fontSize:12,color:theme.c.warn,lineHeight:1.5}}>Educational Market Intelligence Only. Not Investment Advice. No buy, sell, entry, stop loss, or target.</div>
        </div>
      </div>

      {/* 9. AI COPILOT modal */}
      {copilot?(
        <div onClick={function(){setCopilot(false);}} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.7)",zIndex:100,display:"flex",alignItems:"flex-end"}}>
          <div onClick={function(e){e.stopPropagation();}} style={{background:theme.c.card2,borderTop:"1px solid "+BD,borderRadius:"18px 18px 0 0",width:"100%",padding:"16px 16px 32px"}}>
            <div style={{width:36,height:4,background:"#2A3441",borderRadius:2,margin:"0 auto 16px"}}></div>
            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12}}>
              <span style={{fontSize:16}} dangerouslySetInnerHTML={{__html:"&#129302;"}}/>
              <span style={{fontSize:14,fontWeight:800,color:BLUE}}>AI Copilot</span>
            </div>
            <div style={{fontSize:12,color:T3,marginBottom:8}}>Explain this Scanner</div>
            <div style={{fontSize:12,color:T1,lineHeight:1.7}}>{d.copilot}</div>
            <div style={{background:"rgba(249,115,22,0.06)",border:"1px solid rgba(249,115,22,0.15)",borderRadius:9,padding:12,marginTop:16}}>
              <div style={{fontSize:12,color:theme.c.warn}}>Educational explanation only. Not investment advice.</div>
            </div>
          </div>
        </div>
      ):null}
    </div>
  );
}
