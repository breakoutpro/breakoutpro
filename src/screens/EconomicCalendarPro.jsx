import { useState, useEffect } from "react";
import { CATEGORIES, EVENT_GUIDE } from "./EconomicCalendarData";
import { dayLabel, groupByDate, shortPurpose, RESULTS_PREVIEW } from "./calendarModel";
import dataService from "../services/dataService";
import { useTheme } from "../theme/ThemeProvider";

// BreakoutPro - EconomicCalendarPro.jsx
// Economic Calendar. Dec 19 (his ask): live dates from /api/market?action=calendar -
// next NIFTY expiry, RBI and Fed decision dates, company results / board meetings for the
// next 7 days, F&O ban list, IPOs and NSE holidays. A section whose source did not answer
// says "Data unavailable", never an invented date. Below it: the event-type guide (what
// each event is, why it matters). Data only - never a market-direction prediction.
// Rules: no backtick, no triple-equals, ASCII only.

export default function EconomicCalendarPro(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  var c = theme.c;
  var CARD = c.card, BD = c.border, T1 = c.text1, T2 = c.text2, T3 = c.text3, BLUE = c.blue;
  var onBack = props.onBack || function(){};

  var [category, setCategory] = useState("All");
  var [open, setOpen] = useState(null);
  var [cal, setCal] = useState({ state:"loading", body:null });
  var [allResults, setAllResults] = useState(false);
  var [guideOpen, setGuideOpen] = useState(false);

  useEffect(function(){
    var alive = true;
    dataService.getCalendar().then(function(b){
      if(!alive) return;
      setCal({ state:b ? "ok" : "unavailable", body:b });
    });
    return function(){ alive = false; };
  }, []);

  var b = cal.body;
  var today = b ? b.today : null;
  function live(sec){ return !!(b && sec && (sec.status == "live" || sec.status == "schedule")); }
  var NA = cal.state == "loading" ? "Loading..." : "Data unavailable";

  var list = EVENT_GUIDE.filter(function(ev){ return category=="All" || ev.category==category; });

  return (
    <div style={{background:c.bg,minHeight:"100vh",fontFamily:"Inter,Arial,sans-serif",paddingBottom:40}}>
      <div style={{background:CARD,padding:"12px 16px",borderBottom:"1px solid "+BD,display:"flex",alignItems:"center",gap:12}}>
        {props.embedded ? null : <button onClick={onBack} style={{background:c.card2,border:"none",borderRadius:8,width:44,height:44,color:T1,fontSize:16,cursor:"pointer"}}>&#8592;</button>}
        <div>
          <div style={{fontSize:18,fontWeight:800,color:T1}}>Economic Calendar Pro</div>
          <div style={{fontSize:12,color:T2}}>Market-moving events</div>
        </div>
      </div>

      <div style={{padding:16}}>
        <Section title="KEY DATES" c={c}>
          <Row c={c} left="Next NIFTY expiry" right={live(b && b.expiry) ? dayLabel(b.expiry.items[0], today) : NA}/>
          {live(b && b.policy) && b.policy.items.length ? b.policy.items.map(function(p){
            return <Row key={p.bank + p.date} c={c} left={p.title} sub={p.note} right={dayLabel(p.date, today)}/>;
          }) : <Row c={c} left="RBI / Fed decision dates" right={NA}/>}
          {live(b && b.holidays) && b.holidays.items.length ? <Row c={c} left={"NSE holiday: " + b.holidays.items[0].name} right={dayLabel(b.holidays.items[0].date, today)}/> : null}
        </Section>

        <Section title="RESULTS AND BOARD MEETINGS (7 DAYS)" c={c}>
          {live(b && b.results) ? (b.results.items.length ? (function(){
            var rows = allResults ? b.results.items : b.results.items.slice(0, RESULTS_PREVIEW);
            var groups = groupByDate(rows);
            return (
              <div>
                {groups.map(function(g){
                  return (
                    <div key={g.date} style={{marginBottom:6}}>
                      <div style={{fontSize:11,fontWeight:800,color:BLUE,margin:"4px 0"}}>{dayLabel(g.date, today)}</div>
                      {g.rows.map(function(r){
                        return <Row key={g.date + r.symbol + r.purpose} c={c} left={r.symbol} sub={r.company} right={shortPurpose(r.purpose)} strong={r.isResults}/>;
                      })}
                    </div>
                  );
                })}
                {b.results.items.length > RESULTS_PREVIEW ? (
                  <button type="button" onClick={function(){ setAllResults(!allResults); }} style={{background:"none",border:"none",color:BLUE,fontSize:12,fontWeight:700,cursor:"pointer",padding:"4px 0",fontFamily:"inherit"}}>
                    {allResults ? "Show less" : "Show all " + b.results.items.length}
                  </button>
                ) : null}
              </div>
            );
          })() : <Empty c={c} text="No board meetings listed on NSE for the next 7 days."/>) : <Empty c={c} text={NA}/>}
        </Section>

        <Section title={"F&O BAN LIST" + (live(b && b.ban) && b.ban.date ? " - " + dayLabel(b.ban.date, today) : "")} c={c}>
          {live(b && b.ban) ? (b.ban.symbols.length ? (
            <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
              {b.ban.symbols.map(function(sym){ return <span key={sym} style={{fontSize:12,fontWeight:700,color:T1,border:"1px solid "+BD,borderRadius:6,padding:"3px 8px"}}>{sym}</span>; })}
            </div>
          ) : <Empty c={c} text="No stocks in the F&O ban list."/>) : <Empty c={c} text={NA}/>}
        </Section>

        <Section title="IPOS OPEN OR OPENING SOON" c={c}>
          {live(b && b.ipos) ? (b.ipos.items.length ? b.ipos.items.slice(0, 6).map(function(p){
            var when = p.open && today && p.open > today ? "Opens " + dayLabel(p.open, today) : (p.close ? "Closes " + dayLabel(p.close, today) : "Dates unavailable");
            return <Row key={p.symbol + p.name} c={c} left={p.name + (p.sme ? " (SME)" : "")} sub={p.price} right={when}/>;
          }) : <Empty c={c} text="No IPOs open on NSE right now."/>) : <Empty c={c} text={NA}/>}
        </Section>

        <div style={{fontSize:11,color:T3,margin:"-4px 0 16px"}}>Source: NSE, RBI, US Federal Reserve. Fed dates are tentative. Data only, not advice.</div>

        <button type="button" onClick={function(){ setGuideOpen(!guideOpen); }} style={{background:"none",border:"none",padding:0,cursor:"pointer",fontFamily:"inherit",fontSize:12,fontWeight:800,color:T2,marginBottom:8}}>
          {guideOpen ? "\u2212" : "+"} WHAT EACH EVENT MEANS
        </button>
        {guideOpen ? <div>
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
        </div> : null}
      </div>
    </div>
  );
}

function Section(p){
  var c = p.c;
  return (
    <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:12,padding:"10px 12px",marginBottom:12}}>
      <div style={{fontSize:11,fontWeight:800,color:c.text2,letterSpacing:0.4,marginBottom:6}}>{p.title}</div>
      {p.children}
    </div>
  );
}

function Row(p){
  var c = p.c;
  return (
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,padding:"5px 0",borderTop:"1px solid "+c.border}}>
      <div style={{minWidth:0}}>
        <div style={{fontSize:13,fontWeight:p.strong ? 800 : 700,color:c.text1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{p.left}</div>
        {p.sub ? <div style={{fontSize:11,color:c.text3,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{p.sub}</div> : null}
      </div>
      <div style={{fontSize:12,fontWeight:700,color:c.text2,whiteSpace:"nowrap",flexShrink:0}}>{p.right}</div>
    </div>
  );
}

function Empty(p){
  return <div style={{fontSize:12,color:p.c.text2,padding:"4px 0"}}>{p.text}</div>;
}
