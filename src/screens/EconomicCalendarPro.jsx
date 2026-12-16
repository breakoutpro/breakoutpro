import { useState, useEffect } from "react";
import { CATEGORIES, EVENT_GUIDE } from "./EconomicCalendarData";
import dataService from "../services/dataService";
import { useTheme } from "../theme/ThemeProvider";

// BreakoutPro - EconomicCalendarPro.jsx
// Economic Calendar. No live economic-calendar feed (RBI / Fed / CPI / GDP dates) is
// connected yet, so the schedule says "Data unavailable" instead of invented dates. The one
// real date shown is the next NIFTY options expiry, from the Dhan expiry list
// (/api/market?action=expirylist). Below it: an event-type guide (what each event is, why
// it matters), filterable by category. Never a market-direction prediction.
// Rules: no backtick, no triple-equals, ASCII only.

export default function EconomicCalendarPro(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  var c = theme.c;
  var CARD = c.card, BD = c.border, T1 = c.text1, T2 = c.text2, T3 = c.text3, BLUE = c.blue;
  var onBack = props.onBack || function(){};

  var [category, setCategory] = useState("All");
  var [open, setOpen] = useState(null);
  var [expiry, setExpiry] = useState({ state:"loading", date:null });

  useEffect(function(){
    var alive = true;
    dataService.getExpiryList("NIFTY").then(function(ex){
      if(!alive) return;
      var d = ex && Array.isArray(ex.expiries) && ex.expiries.length ? ex.expiries[0] : null;
      setExpiry({ state:d ? "ok" : "unavailable", date:d });
    });
    return function(){ alive = false; };
  }, []);

  var list = EVENT_GUIDE.filter(function(ev){ return category=="All" || ev.category==category; });

  return (
    <div style={{background:c.bg,minHeight:"100vh",fontFamily:"Inter,Arial,sans-serif",paddingBottom:40}}>
      <div style={{background:CARD,padding:"12px 16px",borderBottom:"1px solid "+BD,display:"flex",alignItems:"center",gap:12}}>
        <button onClick={onBack} style={{background:c.card2,border:"none",borderRadius:8,width:44,height:44,color:T1,fontSize:16,cursor:"pointer"}}>&#8592;</button>
        <div>
          <div style={{fontSize:18,fontWeight:800,color:T1}}>Economic Calendar Pro</div>
          <div style={{fontSize:12,color:T2}}>Market-moving events</div>
        </div>
      </div>

      <div style={{padding:16}}>
        <div style={{background:CARD,border:"1px solid "+BD,borderRadius:12,padding:12,marginBottom:16}}>
          <div style={{fontSize:12,color:T2}}>Event schedule: Data unavailable - no live source connected yet.</div>
          <div style={{fontSize:12,color:T2,marginTop:6}}>Next NIFTY options expiry: <b style={{color:T1}}>{expiry.state=="ok" ? expiry.date : (expiry.state=="loading" ? "Loading..." : "Data unavailable")}</b></div>
        </div>

        <div style={{fontSize:12,fontWeight:800,color:T2,marginBottom:8}}>EVENT GUIDE</div>
        <select value={category} onChange={function(e){setCategory(e.target.value); setOpen(null);}} style={{background:CARD,border:"1px solid "+BD,borderRadius:12,padding:"8px 12px",color:T1,fontSize:12,fontFamily:"inherit",marginBottom:12}}>
          <option value="All">All Categories</option>
          {CATEGORIES.map(function(k){ return <option key={k} value={k}>{k}</option>; })}
        </select>

        {list.map(function(ev){
          var isOpen = open==ev.id;
          return (
            <div key={ev.id} onClick={function(){ setOpen(isOpen ? null : ev.id); }} style={{background:CARD,border:"1px solid "+BD,borderRadius:14,padding:"10px 12px",marginBottom:8,cursor:"pointer"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}>
                <div style={{fontSize:13,fontWeight:700,color:T1}}>{ev.title}</div>
                <span style={{fontSize:12,color:T3}}>{isOpen ? "\u2212" : "+"}</span>
              </div>
              <div style={{fontSize:12,color:T3,marginTop:2}}>{ev.country} &#8226; {ev.category} &#8226; <span style={{color:BLUE}}>{ev.impact} impact</span></div>
              {isOpen ? (
                <div style={{marginTop:8}}>
                  <div style={{fontSize:12,color:T1,lineHeight:1.6}}>{ev.whyMatters}</div>
                  <div style={{fontSize:12,color:T2,lineHeight:1.6,marginTop:6}}>{ev.ruleBasedImpact}</div>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
