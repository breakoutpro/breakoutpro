import { memo, useMemo } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import QuoteRow, { FlatHead } from "../../components/flat/QuoteRow";
import { useLiveRows } from "../../market/useLiveRows";
import { isoDay } from "../../market/liveScan.js";
import { isoDayLabel } from "../../market/priceStamp.js";
import { istParts } from "../DirectionEngine.js";

// BreakoutPro - home/HomeTodayBreakouts.jsx
// Dec 24 (his ask, Home must-have list): "Today's Breakouts" on Home, so a trader sees
// "TITAN  15D Breakout . Volume 2.3x" without opening Scanner. Compact: at most 3 flat rows
// (phone: one column; laptop / desktop: the 3 rows side by side in one line). It sits right under
// the Range Intelligence | Market Mood row (his order: Ticker > Mood + Range > Today Breakouts ...).
// DATA: the same live re-check as the Scanner (market/liveScan.js): a stock is listed only when its
// tag was worked out from the live quote, and the price beside it is that same quote, in the one
// format 25,331.80 \u25BC -194.20 (-0.76%). Nothing found -> the section is not drawn at all.
// When the market is closed the head says the session date ("Breakouts . 24 Dec").
// A tap opens Range Intelligence; "View all" opens the Scanner. Data words only, no advice.
// props: items (todayBreakouts()), onStock(sym), setTab, wide
// Rules: no backtick, no triple-equals, ASCII only.

function HomeTodayBreakouts(props){
  var c = useTheme().c;
  var items = props.items || [];
  var rows = useLiveRows(useMemo(function(){ return items.map(function(x){ return { sym:x.sym, date:x.date, words:x.words }; }); }, [items]));
  if(!rows.length) return null;
  var day = items[0] ? isoDay(items[0].date) : null;
  var today = istParts(Date.now()).day;
  var title = day == null || day == today ? "Today's Breakouts" : "Breakouts \u2022 " + isoDayLabel(items[0].date);
  var go = props.setTab || function(){};
  var open = props.onStock || function(){};
  function tone(t){ return t == "up" ? c.up : (t == "down" ? c.down : c.warn); }
  return (
    <section data-testid="home-today-breakouts" aria-label="Today's Breakouts" style={{minWidth:0,padding:props.wide ? "0 20px" : 0,boxSizing:"border-box"}}>
      <FlatHead title={title} rule={true} pad={props.wide ? "10px 0 6px" : "10px 14px 6px"} size={16} links={[{ label:"View all", onClick:function(){ go("scan"); } }]}/>
      <div style={{display:props.wide ? "grid" : "block",gridTemplateColumns:props.wide ? "repeat(3, minmax(0, 1fr))" : undefined,columnGap:props.wide ? 20 : 0}}>
        {rows.map(function(r){
          return <QuoteRow key={r.sym} testid="home-breakout-row" dense={true} name={r.sym} price={r.ltp} change={r.change} pct={r.chgPct}
            onClick={function(){ open(r.sym); }}
            extra={<div style={{display:"flex",gap:"2px 10px",flexWrap:"wrap",minWidth:0}}>{(r.words || []).map(function(w){
              return <span key={w.t} style={{fontSize:11.5,fontWeight:700,color:tone(w.tone),whiteSpace:"nowrap"}}>{w.t}</span>;
            })}</div>}/>;
        })}
      </div>
    </section>
  );
}

export default memo(HomeTodayBreakouts);
