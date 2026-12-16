import { useState } from "react";
import { useOptionChainSnapshot } from "../hooks/useOptionChainSnapshot";
import { useSharedMood } from "../state/sharedMood";
import OptSellHubDetail from "./OptSellHubDetail";

import { useTheme } from "../theme/ThemeProvider";
import { speak as engineSpeak } from "../alerts/voiceEngine.js";
// BreakoutPro - OptSellHub.jsx
// Option Sellers Daily Hub (educational). Dashboard values are live only: NIFTY
// option chain (useOptionChainSnapshot), market mood and India VIX (shared mood feed);
// anything without a source reads "Data unavailable". Plus study prompts,
// expiry education, risk reminders. SEBI-safe. Rules: no backtick, no triple-equals, ASCII.

var BG="#050505",CARD="#101318",CARD2="#0B0E13",BD="#1B2330",BD2="#141821";
var UP="#22C55E",DOWN="#EF4444",BLUE="#3B82F6";
var T1="#FFFFFF",T2="#A0A7B4",T3="#5B6472";

// Days to weekly expiry (Thursday) - educational countdown.
function daysToExpiry(){
  try{
    var now=new Date();
    var ist=new Date(now.getTime()+(now.getTimezoneOffset()*60000)+(330*60000));
    var day=ist.getDay(); // 0 Sun .. 4 Thu
    var d=(4-day+7)%7; if(d==0)d=0;
    return d;
  }catch(e){ return 0; }
}

// Study prompts (general, no market readings): what to check on the live data.
var COMMENTARY=[
  {q:"What should I compare first?", a:"Compare spot with Max Pain and with the highest call and put OI strikes on the live chain. Spot between the two walls is a range structure."},
  {q:"How do I read volatility?", a:"Check India VIX and the ATM IV. Low readings mean moderate premiums; a sudden rise raises premiums and the risk on short positions."},
  {q:"How does Time Decay evolve?", a:"Theta rises as expiry approaches, so time decay works more strongly for sellers in the final days."},
  {q:"How do I read writer positioning?", a:"Large call OI above spot and large put OI below spot show where writers are defending. Watch whether those strikes shift during the day."},
  {q:"What does PCR tell me?", a:"PCR above 1 means more put OI than call OI. Read it together with price; on its own it can mislead in trending markets."},
  {q:"What risks should learners study?", a:"A breakout from the range, an IV spike before events, and Gamma risk near expiry are the key risks for option sellers."}
];

var EXPIRY_EDU=[
  {id:"weekly",h:"Weekly Expiry", p:"Weekly options expire every Thursday for indices. Theta decay is fast in the final days, and Gamma risk is highest on expiry day."},
  {id:"monthly",h:"Monthly Expiry", p:"Monthly options expire on the last Thursday. They carry more time value and react less violently than weeklies far from expiry."},
  {id:"timedecay",h:"Time Decay Behaviour", p:"Theta accelerates as expiry nears. The last two days see the steepest premium erosion, which sellers study closely."},
  {id:"gammarisk",h:"Gamma Risk", p:"Near expiry, small moves cause large Delta swings. This Gamma risk can turn a calm position volatile very quickly."},
  {id:"volchange",h:"Volatility Changes", p:"IV often falls into expiry on calm weeks but can spike around events, changing premiums sharply."},
  {id:"sellerconsider",h:"Seller Considerations", p:"Sellers commonly study margin, distance of strikes from spot, and event calendars before expiry."}
];

var RISK_REMINDERS=[
  {id:"possize",ic:"&#128207;",t:"Position Sizing",d:"Risk only a small part of capital so one move cannot hurt badly."},
  {id:"margin",ic:"&#128176;",t:"Margin Awareness",d:"Undefined-risk strategies need large margin and can see sudden margin calls."},
  {id:"eventrisk",ic:"&#128197;",t:"Event Risk",d:"Results, RBI, and global events can cause gaps that hurt sellers."},
  {id:"gaprisk",ic:"&#9889;",t:"Gap Risk",d:"Overnight gaps can move past your strikes before you can react."},
  {id:"volrisk",ic:"&#128200;",t:"Volatility Risk",d:"A sudden IV spike raises option prices and can hurt short positions."},
  {id:"emotion",ic:"&#129504;",t:"Emotional Discipline",d:"Stick to a written plan; do not adjust in panic."}
];

export default function OptSellHub(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  BD=theme.c.border;
  BLUE=theme.c.blue; 
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks above.
  var BG = theme.c.bg, CARD = theme.c.card, CARD2 = theme.c.card2, BLUE=theme.c.blue, T2 = theme.c.text2, T3 = theme.c.text3; T1=theme.c.text1; UP=theme.c.up;

  var oc=useOptionChainSnapshot("NIFTY");
  var mm=useSharedMood();
  var [tab,setTab]=useState("dash");
  var [detail,setDetail]=useState(null);
  var [detail,setDetail]=useState(null);
  var dte=daysToExpiry();

  if(detail) return <OptSellHubDetail id={detail} onBack={function(){setDetail(null);}}/>;

  if(detail) return <OptSellHubDetail id={detail} onBack={function(){setDetail(null);}} onOpen={function(id){setDetail(id);}}/>;

  // Key metrics for the daily dashboard: live NIFTY option chain only.
  var sm=oc.state=="ok"?oc.summary:null;
  function fin(v){ return typeof v=="number"&&isFinite(v); }
  function strike(v){ return fin(v)?v.toLocaleString("en-IN"):null; }
  var dash=[
    {key:"pcr",label:"PCR (OI)",val:sm&&fin(sm.pcr)?sm.pcr.toFixed(2):null},
    {key:"maxpain",label:"Max Pain",val:sm?strike(sm.maxPain):null},
    {key:"callwall",label:"Call Wall",val:sm&&sm.callWall?strike(sm.callWall.strike):null},
    {key:"putwall",label:"Put Wall",val:sm&&sm.putWall?strike(sm.putWall.strike):null},
    {key:"volchange",label:"ATM IV",val:sm&&fin(sm.atmIv)?sm.atmIv.toFixed(1)+"%":null}
  ];
  var mood=mm&&mm.mood&&mm.mood.score!=null?mm.mood:null;
  var vix=mm&&mm.data&&mm.data.indices&&mm.data.indices.VIX&&fin(mm.data.indices.VIX.ltp)?mm.data.indices.VIX.ltp:null;
  var ocNote=oc.state=="loading"?"Loading...":"Data unavailable";

  function speak(){
    try{
      var txt=COMMENTARY.map(function(c){return c.q+" "+c.a;}).join(" ");
      engineSpeak(txt);
    }catch(e){}
  }

  return (
    <div style={{background:BG,minHeight:"100vh",fontFamily:"Inter,Arial,sans-serif",paddingBottom:90}}>
      <div style={{background:BG,padding:"16px 16px 12px",borderBottom:"1px solid "+BD,position:"sticky",top:0,zIndex:10}}>
        <div style={{display:"flex",alignItems:"center",gap:12}}>
          {props.onBack?<button onClick={props.onBack} style={{background:"rgba(255,255,255,0.06)",border:"none",borderRadius:8,width:44,height:44,color:T1,fontSize:16,cursor:"pointer"}}>&#8592;</button>:null}
          <div style={{flex:1}}>
            <div style={{display:"flex",alignItems:"center",gap:8}}>
              <span style={{fontSize:18,fontWeight:900,color:T1}}>Option Sellers Daily Hub</span>
              <span style={{fontSize:12,fontWeight:800,color:BLUE,background:"rgba(37,99,235,0.12)",border:"1px solid rgba(37,99,235,0.3)",padding:"4px 8px",borderRadius:4}}>PRO</span>
            </div>
            <div style={{fontSize:12,color:T2,marginTop:4}}>Daily educational market intelligence</div>
          </div>
        </div>
        <div style={{display:"flex",gap:8,marginTop:12,overflowX:"auto"}}>
          {[["dash","Dashboard"],["ai","AI Commentary"],["expiry","Expiry"],["risk","Risk"]].map(function(t){
            var act=tab==t[0];
            return <button key={t[0]} onClick={function(){setTab(t[0]);}} style={{background:act?BLUE:"rgba(255,255,255,0.05)",border:"1px solid "+(act?BLUE:BD),borderRadius:9,padding:"8px 12px",color:act?"#04060D":T2,fontSize:12,fontWeight:act?800:600,cursor:"pointer",fontFamily:"inherit",flexShrink:0}}>{t[1]}</button>;
          })}
        </div>
      </div>

      <div style={{padding:16}}>
        {tab=="dash"?(
          <div>
            {/* expiry countdown */}
            <div style={{background:theme.c.card,border:"1px solid rgba(37,99,235,0.25)",borderRadius:16,padding:16,marginBottom:16,display:"flex",alignItems:"center",justifyContent:"space-between"}}>
              <div>
                <div style={{fontSize:12,color:T2}}>Weekly Expiry Countdown</div>
                <div style={{fontSize:14,fontWeight:800,color:BLUE,marginTop:4}}>{dte==0?"Expiry Today":dte+(dte==1?" day left":" days left")}</div>
              </div>
              <div style={{fontSize:12,color:T3,textAlign:"right",maxWidth:140,lineHeight:1.4}}>Theta and Gamma effects grow stronger as expiry nears.</div>
            </div>

            {/* market mood + VIX */}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:8}}>
              <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:12}}>
                <div style={{fontSize:12,color:T2}}>Market Mood</div>
                <div style={{fontSize:14,fontWeight:800,color:mood?T1:T3,marginTop:4}}>{mood?mood.label:"Data unavailable"}</div>
              </div>
              <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:12}}>
                <div style={{fontSize:12,color:T2}}>India VIX</div>
                <div style={{fontSize:14,fontWeight:800,color:vix!=null?T1:T3,marginTop:4}}>{vix!=null?vix.toFixed(2):"Data unavailable"}</div>
              </div>
            </div>

            {/* key metrics grid (live NIFTY option chain) */}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:16}}>
              {dash.map(function(m){
                var col=m.val!=null?T1:T3;
                return (
                  <div key={m.key} onClick={function(){setDetail(m.key);}} style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:12,cursor:"pointer"}}>
                    <div style={{fontSize:12,color:T2}}>{m.label}</div>
                    <div style={{fontSize:14,fontWeight:800,color:col,marginTop:4,fontFamily:"monospace"}}>{m.val!=null?m.val:ocNote}</div>
                    <div style={{fontSize:12,color:BLUE,marginTop:4}}>Learn &#8594;</div>
                  </div>
                );
              })}
            </div>

            <Disclaimer/>
          </div>
        ):null}

        {tab=="ai"?(
          <div>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
              <span style={{fontSize:12,fontWeight:800,color:BLUE}}>AI Daily Commentary</span>
              <button onClick={speak} style={{background:"rgba(59,130,246,0.12)",border:"1px solid rgba(59,130,246,0.3)",borderRadius:9,padding:"8px 12px",color:BLUE,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>&#128266; Listen</button>
            </div>
            {COMMENTARY.map(function(c,i){
              return (
                <div key={i} style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:12,marginBottom:8}}>
                  <div style={{fontSize:12,fontWeight:700,color:T1,marginBottom:4}}>{c.q}</div>
                  <div style={{fontSize:12,color:T2,lineHeight:1.6}}>{c.a}</div>
                </div>
              );
            })}
            <Disclaimer/>
          </div>
        ):null}

        {tab=="expiry"?(
          <div>
            {EXPIRY_EDU.map(function(e,i){
              return (
                <div key={i} onClick={function(){setDetail(e.id);}} style={{marginBottom:12,cursor:"pointer"}}>
                  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}>
                    <div style={{fontSize:12,fontWeight:800,color:T1}}>{e.h}</div>
                    <span style={{fontSize:14,color:T3}}>&#8250;</span>
                  </div>
                  <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:12}}><div style={{fontSize:12,color:T1,lineHeight:1.6}}>{e.p}</div></div>
                </div>
              );
            })}
            <Disclaimer/>
          </div>
        ):null}

        {tab=="risk"?(
          <div>
            <div style={{fontSize:12,color:T3,marginBottom:12}}>Daily reminders every option seller should study.</div>
            {RISK_REMINDERS.map(function(r,i){
              return (
                <div key={i} onClick={function(){setDetail(r.id);}} style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:12,marginBottom:8,display:"flex",gap:12,alignItems:"flex-start",cursor:"pointer"}}>
                  <span style={{fontSize:16,flexShrink:0}} dangerouslySetInnerHTML={{__html:r.ic}}/>
                  <div style={{flex:1}}><div style={{fontSize:12,fontWeight:700,color:T1,marginBottom:4}}>{r.t}</div><div style={{fontSize:12,color:T2,lineHeight:1.5}}>{r.d}</div></div>
                  <span style={{fontSize:16,color:T3,flexShrink:0}}>&#8250;</span>
                </div>
              );
            })}
            <Disclaimer/>
          </div>
        ):null}
      </div>
    </div>
  );
}

function Disclaimer(){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system

  return (
    <div style={{background:"rgba(249,115,22,0.06)",border:"1px solid rgba(249,115,22,0.15)",borderRadius:10,padding:12}}>
      <div style={{fontSize:12,color:theme.c.warn,lineHeight:1.5}}>Educational Market Intelligence Only. This content is designed to help users understand options markets. It is not investment advice or a trading recommendation.</div>
    </div>
  );
            }
          
