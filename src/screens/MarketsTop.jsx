import { useState } from "react";
import { INDEX_STRIP } from "./MarketsTopData";
import { IndexDetailPage, VIXDetailPage } from "./MarketsTopDetail";
import FiiDiiCard from "../components/FiiDiiCard";
import IndexFullPage from "./IndexFullPage";
import { useDensity } from "../theme/density";
import { useQuotes } from "../market/useQuotes";
import QuoteBadge from "../market/QuoteBadge";
import { useGiftNifty } from "../hooks/useGiftNifty";
import { useSharedMood } from "../state/sharedMood";

import { useTheme } from "../theme/ThemeProvider";
// BreakoutPro - MarketsTop.jsx
// Premium intelligence header. Compact horizontal indices, clickable detail pages.
// Pure black, green/red only for direction. Rules: no backtick, no triple-equals, ASCII.

var BG="#12161F",CARD="#1B2230",CARD2="#202838",BD="#2A3447";
var UP="#22C55E",DOWN="#EF4444",BLUE="#3B82F6";

// Dec 23 (his ask): live actionable tools front and center on Markets.
var LIVE_TOOLS = [
  { id:"oibuild", label:"OI Buildup" },
  { id:"payoff", label:"Payoff Analyzer" },
  { id:"rangeintel", label:"Range Intelligence" },
  { id:"breakoutscan", label:"Breakouts" }
];
var T1="#FFFFFF",T2="#A0A7B4",T3="#5B6472";

// Sources: index strip - shared quote store (useQuotes) + GIFT NIFTY feed (useGiftNifty);
// sentiment - the one shared market-mood result (deterministic score); global markets - the
// same shared feed (/api/market-mood-data global group). No answer shows "Data unavailable".
function fmtIdx(v){ return v.toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2}); }
function isNum(v){ return typeof v == "number" && isFinite(v); }
function fmtPctS(p){ return isNum(p) ? (p>0?"+":"")+p.toFixed(2)+"%" : ""; }

function Head(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks above.
  var T2 = theme.c.text2;

  return <div style={{fontSize:12,color:T2,fontWeight:800,letterSpacing:0.6,margin:"0 0 9px"}}>{props.children}</div>;
}

export default function MarketsTop(props){
  var D = useDensity();
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  BD=theme.c.border; DOWN=theme.c.down;
  BLUE=theme.c.blue; 
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks above.
  var CARD = theme.c.card, CARD2 = theme.c.card2, BLUE=theme.c.blue, T2 = theme.c.text2, T3 = theme.c.text3; T1=theme.c.text1; UP=theme.c.up;

  var setTab=props.setTab||function(){};
  var [view,setView]=useState(null);
  // Live index strip: shared quote store, labelled per quote. GIFT NIFTY from its own NSE IX feed.
  var liveIdx = useQuotes(["NIFTY","SENSEX","BANKNIFTY","VIX"]).quotes;
  var gift = useGiftNifty();
  var mm = useSharedMood();
  var mood = mm && mm.mood && mm.mood.score!=null ? mm.mood : null;
  var moodLoading = !mm || mm.status=="loading";
  var globalItems = mm && mm.data && mm.data.global && mm.data.global.status!="UNAVAILABLE" && Array.isArray(mm.data.global.items) ? mm.data.global.items : [];
  var strip = INDEX_STRIP.map(function(x){
    if(x.key=="GIFT"){
      if(!gift || !isNum(gift.ltp)) return {key:x.key,name:x.name,val:"--",chg:"",up:true,pct:null,q:null,noDir:true};
      var gp = isNum(gift.chgPct) ? gift.chgPct : null;
      return {key:x.key,name:x.name,val:fmtIdx(gift.ltp),chg:fmtPctS(gp),up:gp==null || gp>=0,pct:gp,q:{price:gift.ltp,status:"DELAYED",asOf:gift.asOf},noDir:gp==null};
    }
    var q = liveIdx[x.key];
    if(!q || q.price == null) return {key:x.key,name:x.name,val:"--",chg:"",up:true,pct:null,q:null,noDir:true};
    var pct = q.changePct == null ? null : q.changePct;
    return {key:x.key,name:x.name,val:fmtIdx(q.price),chg:fmtPctS(pct),up:(q.change||0)>=0,pct:pct,q:q,noDir:pct==null};
  });
  var moodCol = !mood ? T2 : (mood.score>=60 ? UP : (mood.score<=40 ? DOWN : BLUE));

  if(view&&view.type=="index") return <IndexFullPage idx={{key:view.key,label:view.label,ltp:view.val,up:view.up,pct:view.pct}} onBack={function(){setView(null);}}/>;
  if(view&&view.type=="gift")  return <IndexDetailPage idxKey="GIFT" onBack={function(){setView(null);}}/>;
  if(view&&view.type=="vix")   return <VIXDetailPage onBack={function(){setView(null);}}/>;

  function openIdx(k){
    if(k=="VIX"){ setView({type:"vix"}); return; }
    if(k=="GIFT"){ setView({type:"gift"}); return; }
    var item=strip.filter(function(x){return x.key==k;})[0]||{};
    setView({type:"index",key:k,label:item.name,val:item.val,up:item.up,pct:item.pct});
  }

  return (
    <div style={{padding:D.on?"0 16px 0":"0 10px 0"}}>

      {/* Dec 23 (his ask, declutter): no tagline box. On phones the header ticker already shows
          the indices, so this strip only shows on laptop and desktop. */}
      {LIVE_TOOLS.length && props.onTool ? (
        <div style={{display:"flex",gap:6,overflowX:"auto",padding:"8px 0 6px",marginBottom:D.on?4:6}}>
          {LIVE_TOOLS.map(function(x){
            return <button key={x.id} onClick={function(){ props.onTool(x.id); }} style={{flexShrink:0,background:CARD,border:"1px solid "+BD,borderRadius:8,padding:"7px 12px",color:T1,fontSize:12,fontWeight:800,cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap"}}>{x.label}</button>;
          })}
        </div>
      ) : null}

      {/* INDEX STRIP - compact horizontal scroll (laptop and desktop) */}
      {D.on ? <div style={{display:"flex",gap:8,overflowX:"auto",paddingBottom:4,marginBottom:10}}>
        {strip.map(function(x){
          return (
            <div key={x.key} onClick={function(){openIdx(x.key);}} style={{background:CARD,border:"1px solid "+BD,borderRadius:D.on?12:16,padding:"8px 12px",minWidth:108,flexShrink:0,cursor:"pointer"}}>
              <div style={{fontSize:12,color:T2,fontWeight:600,marginBottom:4}}>{x.name}</div>
              <div style={{fontSize:14,fontWeight:800,color:T1,fontFamily:"inherit"}}>{x.val}</div>
              <div style={{fontSize:12,fontWeight:700,color:x.noDir?T2:(x.up?UP:DOWN),marginTop:4,minHeight:16}}>{x.chg}</div>
              <QuoteBadge quote={x.q} compact={true} size={10}/>
            </div>
          );
        })}
      </div> : null}

      <div style={D.on ? {display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(min(100%, 380px), 1fr))",gap:D.gap,marginBottom:D.on?10:16,alignItems:"start"} : null}>
      <div style={{minWidth:0}}>
      {/* MARKET SENTIMENT */}
      <Head>MARKET SENTIMENT</Head>
      <div style={{background:CARD,border:"1px solid "+BD,borderRadius:10,padding:"8px 12px",marginBottom:D.on?0:10,display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}>
        {mood ? (
          <>
            <span style={{fontSize:14,fontWeight:900,color:moodCol}}>{mood.label}</span>
            <span style={{fontSize:12,color:T2}}>Score {mood.score}/100</span>
            <span style={{fontSize:12,fontWeight:800,color:BLUE}}>{mood.stage}</span>
            <span style={{fontSize:12,color:T3}}>Confidence {mood.confidence}</span>
          </>
        ) : <span style={{fontSize:12,color:T2}}>{moodLoading?"Loading...":"Waiting for the market feed"}</span>}
      </div>

      </div>
      {/* FII / DII daily activity - NSE daily report, empty state when unavailable */}
      <div style={{minWidth:0,marginBottom:D.on?0:16}}><FiiDiiCard onOpen={function(){setTab("fiidii");}}/></div>

      </div>
      {/* GLOBAL MARKETS */}
      <Head>GLOBAL MARKETS</Head>
      {globalItems.length ? (
      <div style={D.on ? {display:"grid",gridTemplateColumns:"repeat(auto-fill, minmax(92px, 1fr))",gap:8,marginBottom:8} : {display:"flex",gap:8,overflowX:"auto",paddingBottom:8,marginBottom:8}}>
        {globalItems.map(function(x){
          var gp = isNum(x.chgPct) ? x.chgPct : null;
          return (
            <div key={x.name} style={{background:CARD2,border:"1px solid "+BD,borderRadius:D.on?12:16,padding:"8px 12px",minWidth:D.on?0:96,flexShrink:0}}>
              <div style={{fontSize:12,color:T2,marginBottom:4}}>{x.name}</div>
              <div style={{fontSize:14,fontWeight:800,color:T1,fontFamily:"inherit"}}>{isNum(x.ltp) ? x.ltp.toLocaleString("en-IN",{maximumFractionDigits:2}) : "--"}</div>
              <div style={{fontSize:12,fontWeight:700,color:gp==null?T2:(gp>=0?UP:DOWN),marginTop:4}}>{fmtPctS(gp)}</div>
            </div>
          );
        })}
      </div>
      ) : <div style={{fontSize:12,color:T2,padding:"4px 0 8px"}}>{moodLoading?"Loading...":"Data unavailable"}</div>}

    </div>
  );
}
