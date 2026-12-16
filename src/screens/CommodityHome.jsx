import { useState, useEffect } from "react";
import { nowT } from "../utils/helpers";
import { useResponsive } from "../hooks/useResponsive";
import { useSharedMood } from "../state/sharedMood";

import { useTheme } from "../theme/ThemeProvider";

// BreakoutPro - CommodityHome.jsx
// Commodity home. Only real quotes are shown:
//  - Crude Oil (WTI) and the global factors: the shared market-mood feed
//    (/api/market-mood-data "global" group, Yahoo, delayed).
//  - Natural Gas (NYMEX): the same feed's macro.natGas quote.
//  - MCX Gold / Silver: no verified MCX quote source is connected, so these
//    say "Data unavailable" (api/market?action=commodities passes through an
//    undocumented provider shape that has not been verified).
// No simulated prices, sparklines, alerts, setups or events.
// Rules: no backtick, no triple-equals, ASCII only.

function num(v){ return typeof v == "number" && isFinite(v) ? v : null; }
function fmt(v){ return v == null ? "--" : v.toLocaleString("en-IN", { maximumFractionDigits:2 }); }
function pct(v){ return v == null ? "" : (v >= 0 ? "+" : "") + v.toFixed(2) + "%"; }

export default function CommodityHome(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  var responsive = useResponsive();
  var DOWN=theme.c.down, T2=theme.c.text2, T3=theme.c.text3, T1=theme.c.text1, UP=theme.c.up;
  var BG=theme.c.bg, CARD=theme.c.card, CARD2=theme.c.card2, BD=theme.c.border;

  var setTab=props.setTab||function(){};
  var greeting=props.greeting||"Good Evening";
  var [time,setTime]=useState(new Date());
  var mm = useSharedMood();

  useEffect(function(){
    var t=setInterval(function(){ setTime(new Date()); },3000);
    return function(){clearInterval(t);};
  },[]);

  var timeStr=nowT(time);
  var data = mm && mm.data ? mm.data : null;
  var gItems = data && data.global && data.global.status != "UNAVAILABLE" && data.global.items ? data.global.items : [];
  var crude = gItems.filter(function(g){ return g.name == "Crude Oil (WTI)"; })[0] || null;
  var ng = data && data.macro && data.macro.natGas ? data.macro.natGas : null;
  var loading = !mm || mm.status == "loading";

  var comms = [
    { sym:"GOLD", unit:"MCX, 10g", ltp:null, chgPct:null },
    { sym:"SILVER", unit:"MCX, kg", ltp:null, chgPct:null },
    { sym:"CRUDE OIL", unit:"WTI, USD/bbl", ltp:crude ? num(crude.ltp) : null, chgPct:crude ? num(crude.chgPct) : null, fresh:crude ? crude.freshness : null },
    { sym:"NATURAL GAS", unit:"NYMEX, USD/mmbtu", ltp:ng ? num(ng.ltp) : null, chgPct:ng ? num(ng.chgPct) : null, fresh:ng ? ng.freshness : null }
  ];
  var factors = gItems.filter(function(g){ return g.name != "Crude Oil (WTI)"; });

  return(
    <div style={{background:BG,minHeight:"100vh",fontFamily:"Inter,Arial,sans-serif",paddingBottom:80}}>

      {/* Header */}
      <div style={{background:BG,padding:"12px 12px",borderBottom:"1px solid "+BD}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
          <div style={{display:"flex",alignItems:"center",gap:12}}>
            <button onClick={function(){
              try{var s=JSON.parse(localStorage.getItem("bp_settings")||"{}");s.homeOverride="equity";localStorage.setItem("bp_settings",JSON.stringify(s));}catch(e){}
              setTab("home");
            }} style={{background:CARD2,border:"none",borderRadius:8,width:44,height:44,color:T1,fontSize:14,cursor:"pointer",flexShrink:0}}>&#8592;</button>
            <div>
              <div style={{fontSize:12,color:T2}}>{greeting}</div>
              <div style={{fontSize:16,fontWeight:800,color:T1}}>{props.user&&props.user.name?props.user.name:"Trader"}</div>
            </div>
          </div>
          <div style={{fontFamily:"monospace",fontSize:12,fontWeight:600,color:T2}}>{timeStr}</div>
        </div>
      </div>

      <div style={{padding:"12px 12px 0",display:"grid",gridTemplateColumns:responsive.isMobile?"1fr":"repeat(auto-fit, minmax(320px, 1fr))",gap:"0 16px",alignItems:"start"}}>

        {/* Prices */}
        <div>
          <div style={{fontSize:12,fontWeight:700,color:T3,letterSpacing:0.8,marginBottom:8}}>COMMODITY PRICES</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12}}>
            {comms.map(function(c){
              var up = c.chgPct != null ? c.chgPct >= 0 : null;
              return(
                <div key={c.sym} style={{background:CARD,border:"1px solid "+BD,borderRadius:14,padding:"10px 12px"}}>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                    <div><div style={{fontSize:12,fontWeight:700,color:T1}}>{c.sym}</div><div style={{fontSize:11,color:T3}}>{c.unit}</div></div>
                    {up != null ? <span style={{fontSize:12,fontWeight:700,color:up?UP:DOWN}}>{pct(c.chgPct)}</span> : null}
                  </div>
                  {c.ltp != null ? (
                    <div>
                      <div style={{fontFamily:"monospace",fontSize:16,fontWeight:800,color:T1}}>{fmt(c.ltp)}</div>
                      {c.fresh ? <div style={{fontSize:11,color:T3}}>{c.fresh}</div> : null}
                    </div>
                  ) : <div style={{fontSize:12,color:T2}}>{loading && c.unit.indexOf("MCX") < 0 ? "Loading..." : "Data unavailable"}</div>}
                </div>
              );
            })}
          </div>
        </div>

        {/* Global Factors */}
        <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:"12px 12px",marginBottom:12}}>
          <div style={{fontSize:12,fontWeight:700,color:T3,letterSpacing:0.8,marginBottom:8}}>GLOBAL FACTORS</div>
          {factors.length ? (
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
              {factors.map(function(g){
                var up = g.chgPct != null ? g.chgPct >= 0 : null;
                return (
                  <div key={g.name} style={{background:CARD2,border:"1px solid "+BD,borderRadius:10,padding:"8px 10px"}}>
                    <div style={{fontSize:12,color:T3,marginBottom:2}}>{g.name}</div>
                    <div style={{fontSize:12,fontWeight:700,color:T1}}>{fmt(num(g.ltp))}</div>
                    {up != null ? <div style={{fontSize:12,fontWeight:600,color:up?UP:DOWN}}>{pct(g.chgPct)}</div> : null}
                  </div>
                );
              })}
            </div>
          ) : <div style={{fontSize:12,color:T2}}>{loading ? "Loading..." : "Data unavailable"}</div>}
        </div>

        <div style={{fontSize:12,color:theme.c.warn,lineHeight:1.6,marginBottom:12}}>Educational purposes only. Not investment advice. International quotes are delayed and in USD; they are not MCX prices.</div>

      </div>
    </div>
  );
}
