import { usePulseIndices, fmtNum, fmtPct } from "./PulseData";
import FiiDiiCard from "../components/FiiDiiCard";
import { useScannerData } from "./home/hooks/useScannerData";
import { useSharedMood } from "../state/sharedMood";
import { useOptionChainSnapshot } from "../hooks/useOptionChainSnapshot";

import { useTheme } from "../theme/ThemeProvider";

// BreakoutPro - PulseOverview.jsx
// Overview tab of the Market Briefing. Sources:
//  indices      - shared quote store + GIFT NIFTY feed (usePulseIndices)
//  market mood  - the one shared useMarketMood() result (deterministic score)
//  levels, movers, sectors - shared scanner store (/api/scanner-data, NIFTY 50)
//  options      - nearest-expiry NIFTY option chain (useOptionChainSnapshot)
// Anything without a live answer says "Data unavailable".
// Rules: no backticks, no triple-equals, ASCII only.

function SecTitle(props){
  var T1 = useTheme().c.text1;
  return <div style={{fontSize:14,fontWeight:800,color:T1,marginBottom:8,marginTop:props.first?0:4}}>{props.children}</div>;
}

function Unavail(props){
  var c = useTheme().c;
  return <div style={{fontSize:12,color:c.text2,padding:"6px 0",marginBottom:props.mb==null?12:props.mb}}>{props.loading ? "Loading..." : "Data unavailable"}</div>;
}

export default function PulseOverview(){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  var BD=theme.c.border, CB=theme.c.card, CB2=theme.c.card2, G2=theme.c.up, R=theme.c.down, T2=theme.c.text2;
  var BLUE = theme.c.blue, T1=theme.c.text1, WARN=theme.c.warn;

  var rows = usePulseIndices();
  var scan = useScannerData();
  var mm = useSharedMood();
  var mood = mm && mm.mood && mm.mood.score!=null ? mm.mood : null;
  var oc = useOptionChainSnapshot("NIFTY");
  var scanLoading = scan.state=="loading";

  var movers = (scan.movers || []).filter(function(m){ return typeof m.chgPct=="number"; });
  var byChg = movers.slice().sort(function(a,b){ return b.chgPct - a.chgPct; });
  var gainers = byChg.filter(function(m){ return m.chgPct>0; }).slice(0,3);
  var losers = byChg.slice().reverse().filter(function(m){ return m.chgPct<0; }).slice(0,3);
  var active = movers.filter(function(m){ return typeof m.volRatio=="number"; }).sort(function(a,b){ return b.volRatio - a.volRatio; }).slice(0,3);
  var sectors = (scan.sectors || []).filter(function(s){ return typeof s.chgPct=="number"; });
  var levels = (scan.levels || []).filter(function(l){ return l.type=="index"; });

  var s = oc.state=="ok" ? oc.summary : null;
  var pcrLabel = s && s.pcr!=null ? (s.pcr>1.2 ? "High" : (s.pcr<0.8 ? "Low" : "Neutral")) : null;
  var options = s ? [
    {label:"PCR (OI)", val:s.pcr!=null ? s.pcr.toFixed(2) : "--", tag:pcrLabel},
    {label:"Max Pain", val:s.maxPain!=null ? fmtNum(s.maxPain,0) : "--", tag:"Expiry"},
    {label:"Highest Call OI", val:s.callWall ? fmtNum(s.callWall.strike,0) : "--", tag:"Strike"},
    {label:"Highest Put OI", val:s.putWall ? fmtNum(s.putWall.strike,0) : "--", tag:"Strike"}
  ] : [];

  return (
    <div>

      {/* LIVE INDICES */}
      <SecTitle first={true}>Live Indices</SecTitle>
      <div style={{display:"flex",gap:8,overflowX:"auto",marginBottom:12,WebkitOverflowScrolling:"touch"}}>
        {rows.map(function(x){
          return (
            <div key={x.key} style={{background:CB,border:"1px solid "+BD,borderRadius:14,padding:"10px 12px",minWidth:120,flexShrink:0}}>
              <div style={{fontSize:12,color:T2,marginBottom:4,fontWeight:600}}>{x.label}</div>
              {x.ltp!=null ? (
                <div>
                  <div style={{fontSize:18,fontWeight:800,color:T1,fontFamily:"monospace",marginBottom:4}}>{fmtNum(x.ltp)}</div>
                  <span style={{fontSize:12,fontWeight:700,color:x.up==null?T2:(x.up?G2:R)}}>{fmtPct(x.pct)}</span>
                </div>
              ) : <div style={{fontSize:12,color:T2}}>Data unavailable</div>}
            </div>
          );
        })}
      </div>

      {/* MARKET MOOD - deterministic score from the shared feed (no canned text) */}
      <div style={{background:CB,border:"1px solid "+BD,borderRadius:16,padding:12,marginBottom:12}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
          <span style={{fontSize:14}} dangerouslySetInnerHTML={{__html:"&#129504;"}}/>
          <span style={{fontSize:14,fontWeight:800,color:T1}}>Market Mood</span>
        </div>
        {mood ? (
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8}}>
            {[["Mood",mood.label+" ("+mood.score+")"],["Stage",mood.stage],["Confidence",mood.confidence]].map(function(r){
              return (
                <div key={r[0]} style={{background:CB2,borderRadius:10,padding:8,textAlign:"center"}}>
                  <div style={{fontSize:12,color:T2,marginBottom:4}}>{r[0]}</div>
                  <div style={{fontSize:13,fontWeight:800,color:BLUE}}>{r[1]}</div>
                </div>
              );
            })}
          </div>
        ) : <Unavail mb={0} loading={!mm || mm.status=="loading"}/>}
      </div>

      {/* PRIOR-DAY LEVELS (real prior-session high / low / close) */}
      <SecTitle>Prior-Day Levels</SecTitle>
      {levels.length ? (
        <div style={{marginBottom:12}}>
          {levels.map(function(l){
            return (
              <div key={l.sym} style={{display:"grid",gridTemplateColumns:"1.2fr 1fr 1fr 1fr",gap:6,alignItems:"center",background:CB,border:"1px solid "+BD,borderRadius:12,padding:"8px 10px",marginBottom:6}}>
                <span style={{fontSize:12,fontWeight:700,color:T1}}>{l.name}</span>
                <span style={{fontSize:12,color:T2}}>H <b style={{color:T1}}>{fmtNum(l.prevHigh)}</b></span>
                <span style={{fontSize:12,color:T2}}>L <b style={{color:T1}}>{fmtNum(l.prevLow)}</b></span>
                <span style={{fontSize:12,color:T2}}>C <b style={{color:T1}}>{fmtNum(l.prevClose)}</b></span>
              </div>
            );
          })}
        </div>
      ) : <Unavail loading={scanLoading}/>}

      {/* TOP MOVERS (NIFTY 50) */}
      <SecTitle>Top Movers (NIFTY 50)</SecTitle>
      {movers.length ? (
        <div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:8}}>
            <div style={{background:CB,border:"1px solid "+BD,borderRadius:14,padding:"4px 12px"}}>
              <div style={{fontSize:12,color:G2,fontWeight:700,padding:"8px 0 4px"}}>Gainers</div>
              {gainers.length ? gainers.map(function(m){
                return <div key={m.sym} style={{display:"flex",justifyContent:"space-between",padding:"6px 0",borderTop:"1px solid "+BD}}><span style={{fontSize:12,fontWeight:600,color:T1}}>{m.sym}</span><span style={{fontSize:12,fontWeight:700,color:G2}}>{fmtPct(m.chgPct)}</span></div>;
              }) : <div style={{fontSize:12,color:T2,padding:"6px 0"}}>None</div>}
            </div>
            <div style={{background:CB,border:"1px solid "+BD,borderRadius:14,padding:"4px 12px"}}>
              <div style={{fontSize:12,color:R,fontWeight:700,padding:"8px 0 4px"}}>Losers</div>
              {losers.length ? losers.map(function(m){
                return <div key={m.sym} style={{display:"flex",justifyContent:"space-between",padding:"6px 0",borderTop:"1px solid "+BD}}><span style={{fontSize:12,fontWeight:600,color:T1}}>{m.sym}</span><span style={{fontSize:12,fontWeight:700,color:R}}>{fmtPct(m.chgPct)}</span></div>;
              }) : <div style={{fontSize:12,color:T2,padding:"6px 0"}}>None</div>}
            </div>
          </div>
          <div style={{background:CB,border:"1px solid "+BD,borderRadius:14,padding:"4px 12px",marginBottom:12}}>
            <div style={{fontSize:12,color:BLUE,fontWeight:700,padding:"8px 0 4px"}}>Volume vs 15-day average</div>
            {active.map(function(m){
              return <div key={m.sym} style={{display:"flex",justifyContent:"space-between",padding:"6px 0",borderTop:"1px solid "+BD}}><span style={{fontSize:12,fontWeight:600,color:T1}}>{m.sym}</span><span style={{fontSize:12,color:T2}}>{m.volRatio.toFixed(2)}x</span></div>;
            })}
          </div>
        </div>
      ) : <Unavail loading={scanLoading}/>}

      {/* SECTORS */}
      <SecTitle>Sector Heatmap</SecTitle>
      {sectors.length ? (
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12}}>
          {sectors.map(function(sc){
            var up = sc.chgPct>=0;
            var bar=Math.min(100,Math.abs(sc.chgPct)*30);
            return (
              <div key={sc.sym} style={{background:CB,border:"1px solid "+BD,borderRadius:14,padding:"8px 12px"}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                  <span style={{fontSize:12,color:T1,fontWeight:600}}>{sc.sym}</span>
                  <span style={{fontSize:12,fontWeight:700,color:up?G2:R}}>{fmtPct(sc.chgPct)}</span>
                </div>
                <div style={{height:3,background:CB2,borderRadius:2}}>
                  <div style={{height:3,background:up?G2:R,borderRadius:2,width:bar+"%"}}></div>
                </div>
              </div>
            );
          })}
        </div>
      ) : <Unavail loading={scanLoading}/>}

      {/* FII/DII + OPTIONS */}
      <SecTitle>FII / DII and Options (NIFTY)</SecTitle>
      <div style={{marginBottom:8}}><FiiDiiCard/></div>
      {options.length ? (
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12}}>
          {options.map(function(o){
            return (
              <div key={o.label} style={{background:CB,border:"1px solid "+BD,borderRadius:14,padding:"10px 12px"}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                  <span style={{fontSize:12,color:T2}}>{o.label}</span>
                  {o.tag ? <span style={{fontSize:11,fontWeight:700,color:BLUE,background:theme.c.blueSoft,borderRadius:4,padding:"2px 6px"}}>{o.tag}</span> : null}
                </div>
                <div style={{fontSize:16,fontWeight:800,color:T1,fontFamily:"monospace",marginTop:4}}>{o.val}</div>
              </div>
            );
          })}
        </div>
      ) : <Unavail loading={oc.state=="loading"}/>}

      <div style={{fontSize:12,color:WARN,lineHeight:1.6,marginBottom:12}}>Educational only. Not SEBI registered. Not investment advice. Do your own research before trading.</div>
    </div>
  );
}
