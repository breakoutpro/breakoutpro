import { useTheme } from "../../theme/ThemeProvider";
import { useCalendar, useNow } from "./hooks/useHomeFeeds.js";
import { whyText, expiryLine, isoShort, istTodayIso } from "./homeWhyModel.js";

// BreakoutPro - home/HomeDetailPages.jsx
// Dec 25 (his ask, PC Home card links): the page behind each of the two calendar cards on Home.
//   ExpiryPage  - the next NIFTY expiries (NSE / Dhan contract list) with the time left to 3:30 PM.
//   ResultsPage - companies with financial results today and on the next days (NSE event calendar).
// Real data only; nothing to show -> one plain line that says so. Tap a company = its stock page.
// props: onStock
// Rules: no backtick, no triple-equals, ASCII only.

var DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function dayName(iso){ var d = new Date(iso + "T12:00:00+05:30"); return isFinite(d.getTime()) ? DAY[d.getUTCDay()] : ""; }

function Page(props){
  var c = useTheme().c;
  return (
    <div data-testid={props.testid} style={{background:c.bg,minHeight:"100%",padding:"14px 20px 40px",boxSizing:"border-box",maxWidth:900}}>
      <div style={{fontSize:20,fontWeight:900,color:c.text1}}>{props.title}</div>
      {props.sub ? <div style={{fontSize:12.5,color:c.text3,marginTop:3}}>{props.sub}</div> : null}
      <div style={{marginTop:12,borderTop:"1px solid " + c.border}}>{props.children}</div>
    </div>
  );
}

export function ExpiryPage(props){
  var c = useTheme().c;
  var tx = whyText();
  var now = useNow(30000);
  var cal = useCalendar();
  var items = cal && cal.expiry && cal.expiry.status == "live" ? cal.expiry.items || [] : [];
  var rows = items.map(function(d){ return String(d).slice(0, 10); }).filter(function(d){ return Date.parse(d + "T15:30:00+05:30") > now; }).sort();
  return (
    <Page testid="expiry-page" title="NIFTY Expiry" sub={"Source: " + (cal && cal.expiry && cal.expiry.source ? cal.expiry.source : "NSE") + " contract list. Expiry closes at 3:30 PM IST."}>
      {!rows.length ? <div style={{padding:"14px 0",fontSize:13,color:c.text2}}>{cal ? "No expiry dates from the exchange right now." : "Loading..."}</div> : null}
      {rows.map(function(d, i){
        var ln = expiryLine([d], now, tx);
        return (
          <div key={d} data-testid="expiry-row" style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",gap:12,padding:"12px 0",borderBottom:"1px solid " + c.border2}}>
            <span style={{fontSize:14,fontWeight:800,color:c.text1}}>{dayName(d)} {isoShort(d)}, 3:30 PM{i == 0 ? <span style={{marginLeft:8,fontSize:11,fontWeight:800,color:c.blue}}>NEXT</span> : null}</span>
            <span style={{fontSize:13,fontWeight:700,color:c.text2,fontVariantNumeric:"tabular-nums"}}>{ln ? ln.text.replace("NIFTY expiry: ", "") : ""}</span>
          </div>
        );
      })}
    </Page>
  );
}

export function ResultsPage(props){
  var c = useTheme().c;
  var now = useNow(60000);
  var cal = useCalendar();
  var today = istTodayIso(now);
  var seen = {}, byDay = {};
  (cal && cal.results && cal.results.status == "live" && Array.isArray(cal.results.items) ? cal.results.items : []).forEach(function(r){
    if(!r || !r.isResults || !r.date || r.date < today) return;
    var k = r.date + "|" + r.symbol;
    if(seen[k]) return;
    seen[k] = true;
    (byDay[r.date] = byDay[r.date] || []).push(r);
  });
  var days = Object.keys(byDay).sort();
  return (
    <Page testid="results-page" title="Results" sub="Companies with financial results, from the NSE event calendar.">
      {!days.length ? <div style={{padding:"14px 0",fontSize:13,color:c.text2}}>{cal ? "No results dates from NSE right now." : "Loading..."}</div> : null}
      {days.map(function(d){
        return (
          <div key={d} data-testid="results-day">
            <div style={{padding:"12px 0 4px",fontSize:12,fontWeight:800,letterSpacing:0.4,textTransform:"uppercase",color:c.text3}}>{d == today ? "Today" : dayName(d) + " " + isoShort(d)} ({byDay[d].length})</div>
            {byDay[d].map(function(r){
              return (
                <button key={r.symbol} type="button" data-testid="results-row" onClick={function(){ if(props.onStock) props.onStock({ sym:r.symbol, name:r.company }); }}
                  style={{display:"block",width:"100%",textAlign:"left",background:"none",border:"none",borderBottom:"1px solid " + c.border2,padding:"9px 0",cursor:"pointer",fontFamily:"inherit"}}>
                  <span style={{fontSize:13.5,fontWeight:800,color:c.text1}}>{r.symbol}</span>
                  <span style={{fontSize:12.5,color:c.text2,marginLeft:10}}>{r.company}{r.purpose ? " \u2022 " + r.purpose : ""}</span>
                </button>
              );
            })}
          </div>
        );
      })}
    </Page>
  );
}
