import { useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { useFiiDii } from "../../state/fiiDiiFeed";
import { niftyRange, homeMood, rangeMoodText, fmtLevel } from "./homeRangeMoodModel";
import { whyText, fill, expiryLine, resultsToday, resultsLine, pctText, isoShort, istTodayIso } from "./homeWhyModel.js";
import { useCalendar, useNow } from "./hooks/useHomeFeeds.js";
import { IconRange, IconMood, IconBreakout, IconClock, IconResults } from "./homeIcons.jsx";

// BreakoutPro - home/HomeTopRows.jsx
// Dec 25 (his ask), the top of Home:
//   Row 1: Range | Mood | Breakouts   (three small cards in one row)
//   Row 2: Expiry Countdown | Results Today
//     Expiry: "NIFTY expiry: 2d 14h left" to 3:30 PM IST of the next NIFTY expiry (Dhan list, NSE
//     contract list when Dhan does not answer).
//     Results: "Results Today: 12 companies" from NSE's event calendar; a tap opens the list.
// His rule: a card with no real data is not drawn; a row with no card is not drawn.
// Range / Mood use the same model as before (homeRangeMoodModel.js). Breakouts = the Scanner's
// live re-check (todayBreakouts), a tap opens the Scanner.
// props: mm, breakouts (todayBreakouts list), setTab, wide
// Rules: no backtick, no triple-equals, ASCII only.

var ONE = { whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" };

function cardStyle(c, wide){
  return {display:"flex",flexDirection:"column",alignItems:"stretch",minWidth:0,width:"100%",height:"100%",textAlign:"left",background:c.card,border:"1px solid " + c.border,borderRadius:10,
    padding:wide ? "12px 14px" : "8px 8px",cursor:"pointer",fontFamily:"inherit",color:c.text1,boxSizing:"border-box"};
}

function Cap(props){
  var c = props.c;
  return (
    <span style={{display:"flex",alignItems:"center",gap:5,minWidth:0}}>
      {props.icon}
      <span style={Object.assign({fontSize:props.wide ? 11 : 9.5,fontWeight:800,letterSpacing:0.4,textTransform:"uppercase",color:c.text3,minWidth:0}, ONE)}>{props.text}</span>
    </span>
  );
}

function Bar(props){
  var c = props.c;
  return (
    <span aria-hidden="true" style={{display:"block",width:"100%",marginTop:"auto",paddingTop:7}}>
      <span style={{position:"relative",display:"block",width:"100%",height:5,borderRadius:3,background:c.border,overflow:props.dot != null ? "visible" : "hidden"}}>
        {props.fill != null ? <span style={{position:"absolute",left:0,top:0,bottom:0,width:props.fill + "%",background:props.color,borderRadius:3}}/> : null}
        {props.dot != null ? <span style={{position:"absolute",top:-3,left:"clamp(0px, calc(" + props.dot + "% - 5px), calc(100% - 11px))",width:11,height:11,borderRadius:6,background:props.color,border:"2px solid " + c.card,boxSizing:"border-box"}}/> : null}
      </span>
    </span>
  );
}

export function HomeRow1(props){
  var c = useTheme().c;
  var lang = useLang();
  var rt = rangeMoodText(lang), tx = whyText(lang);
  var fd = useFiiDii();
  var data = props.mm ? props.mm.data : null;
  var range = niftyRange(data);
  var mood = homeMood(props.mm ? props.mm.mood : null, data, fd && fd.state == "live" ? fd.data : null);
  var brk = props.breakouts || [];
  var go = props.setTab || function(){};
  var wide = props.wide;
  var big = { fontSize:wide ? 15 : 12.5, fontWeight:800, marginTop:4, lineHeight:1.25 };
  var small = { fontSize:wide ? 12.5 : 10.5, fontWeight:600, color:c.text2, marginTop:2, fontVariantNumeric:"tabular-nums" };
  var cards = [];
  if(range){
    var W = lang == "en" || !lang ? tx : rt;
    var head = { in_range:W.inRange, near_res:W.nearRes, near_sup:W.nearSup, above_high:W.aboveHigh, below_low:W.belowLow }[range.state];
    var hc = range.state == "above_high" ? c.up : (range.state == "below_low" ? c.down : c.text1);
    var res = range.res != null ? tx.resShort + " " + fmtLevel(range.res) + (wide ? " \u2022 " + range.resPts + " pts" : "") : rt.high3m + " " + fmtLevel(range.high3m);
    var sup = range.sup != null ? tx.supShort + " " + fmtLevel(range.sup) + (wide ? " \u2022 " + range.supPts + " pts" : "") : rt.low3m + " " + fmtLevel(range.low3m);
    cards.push(
      <button key="r" type="button" data-testid="home-range-card" onClick={function(){ go("markets"); }} title={rt.rangeTitle} style={cardStyle(c, wide)}>
        <Cap c={c} wide={wide} icon={<IconRange size={wide ? 15 : 13}/>} text={tx.range}/>
        <span style={Object.assign({}, big, {color:hc}, ONE)}>{head}</span>
        <span style={Object.assign({display:"block"}, small, ONE)}>{res}</span>
        <span style={Object.assign({display:"block"}, small, ONE)}>{sup}</span>
        <Bar c={c} dot={range.pos} color={c.blue}/>
      </button>
    );
  }
  if(mood){
    var mc = mood.tone == "down" ? c.down : (mood.tone == "up" ? c.up : c.gold);
    var reasons = mood.reasons.map(function(k){ return rt[k]; }).filter(Boolean);
    cards.push(
      <button key="m" type="button" data-testid="home-mood-card" onClick={function(){ go("markets"); }} title={rt.moodTitle} style={cardStyle(c, wide)}>
        <Cap c={c} wide={wide} icon={<IconMood size={wide ? 15 : 13}/>} text={tx.mood}/>
        <span data-testid="home-mood-word" style={Object.assign({}, big, {color:mc}, ONE)}>{rt[mood.wordKey]}</span>
        <span style={Object.assign({display:"block"}, small, ONE)}><b style={{color:mc,fontSize:wide ? 14 : 12}}>{mood.score}</b>/100</span>
        {reasons.length ? <span style={Object.assign({display:"block"}, small, ONE)}>{wide ? reasons.join(" \u2022 ") : reasons[0]}</span> : null}
        <Bar c={c} fill={mood.score} color={mc}/>
      </button>
    );
  }
  if(brk.length){
    cards.push(
      <button key="b" type="button" data-testid="home-breakouts-card" onClick={function(){ go("scan"); }} title={tx.breakouts} style={cardStyle(c, wide)}>
        <Cap c={c} wide={wide} icon={<IconBreakout size={wide ? 15 : 13}/>} text={tx.breakouts}/>
        <span style={Object.assign({}, big, ONE)}>{brk[0].date && brk[0].date != istTodayIso() ? fill(tx.brkCountDay, { n:brk.length, d:isoShort(brk[0].date) }) : fill(tx.brkCount, { n:brk.length })}</span>
        {brk.slice(0, wide ? 3 : 2).map(function(b){
          var col = b.chgPct > 0 ? c.up : (b.chgPct < 0 ? c.down : c.text2);
          return <span key={b.sym} style={Object.assign({display:"block"}, small, ONE)}><b style={{color:c.text1}}>{b.sym}</b> <span style={{color:col,fontWeight:700}}>{pctText(b.chgPct)}</span></span>;
        })}
      </button>
    );
  }
  if(!cards.length) return null;
  return (
    <section data-testid="home-row1" style={{display:"grid",gridTemplateColumns:"repeat(" + cards.length + ", minmax(0, 1fr))",gap:wide ? 14 : 6,padding:wide ? "12px 20px 0" : "8px 8px 0",boxSizing:"border-box",width:"100%",alignItems:"stretch"}}>
      {cards}
    </section>
  );
}

export function HomeRow2(props){
  var c = useTheme().c;
  var tx = whyText(useLang());
  var now = useNow(30000);
  var cal = useCalendar();
  var [open, setOpen] = useState(false);
  var wide = props.wide;
  var ex = cal && cal.expiry && cal.expiry.status == "live" ? expiryLine(cal.expiry.items, now, tx) : null;
  var res = resultsToday(cal, now);
  var resText = resultsLine(res, tx);
  var cards = [];
  var big = { display:"block", fontSize:wide ? 15 : 12.5, fontWeight:800, marginTop:4, lineHeight:1.3, fontVariantNumeric:"tabular-nums" };
  var small = { display:"block", fontSize:wide ? 12.5 : 10.5, fontWeight:600, color:c.text3, marginTop:2 };
  if(ex){
    cards.push(
      <button key="e" type="button" data-testid="home-expiry-card" onClick={function(){ if(props.onOptions) props.onOptions(); }} style={cardStyle(c, wide)}>
        <Cap c={c} wide={wide} icon={<IconClock size={wide ? 15 : 13}/>} text={tx.expiryTitle}/>
        <span data-testid="home-expiry-text" style={big}>{ex.text}</span>
        <span style={Object.assign({}, small, ONE)}>{ex.sub}</span>
      </button>
    );
  }
  if(resText){
    cards.push(
      <button key="res" type="button" data-testid="home-results-card" onClick={function(){ setOpen(true); }} style={cardStyle(c, wide)}>
        <Cap c={c} wide={wide} icon={<IconResults size={wide ? 15 : 13}/>} text={tx.resultsTitle}/>
        <span data-testid="home-results-text" style={big}>{resText}</span>
        <span style={Object.assign({}, small, ONE)}>{tx.resultsTap}</span>
      </button>
    );
  }
  if(!cards.length) return null;
  return (
    <>
      <section data-testid="home-row2" style={{display:"grid",gridTemplateColumns:"repeat(" + cards.length + ", minmax(0, 1fr))",gap:wide ? 14 : 6,padding:wide ? "12px 20px 0" : "6px 8px 0",boxSizing:"border-box",width:"100%",alignItems:"stretch"}}>
        {cards}
      </section>
      {open ? <ResultsSheet c={c} tx={tx} list={res} onClose={function(){ setOpen(false); }} onStock={props.onStock}/> : null}
    </>
  );
}

function ResultsSheet(props){
  var c = props.c, tx = props.tx;
  return (
    <div data-testid="home-results-sheet" role="dialog" aria-label={tx.resultsTitle} onClick={props.onClose}
      style={{position:"fixed",inset:0,zIndex:300,background:"rgba(0,0,0,0.55)",display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
      <div onClick={function(e){ e.stopPropagation(); }} style={{width:"100%",maxWidth:520,maxHeight:"75vh",overflowY:"auto",background:c.card,borderTop:"1px solid " + c.border,borderRadius:"14px 14px 0 0",padding:"14px 14px 20px",boxSizing:"border-box"}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}>
          <span style={{fontSize:16,fontWeight:800,color:c.text1}}>{tx.resultsTitle} ({props.list.length})</span>
          <button type="button" onClick={props.onClose} style={{background:"none",border:"1px solid " + c.border,borderRadius:6,padding:"5px 10px",color:c.text1,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>{tx.close}</button>
        </div>
        {props.list.map(function(r){
          return (
            <button key={r.symbol} type="button" onClick={function(){ if(props.onStock){ props.onClose(); props.onStock({ sym:r.symbol, name:r.company }); } }}
              style={{display:"block",width:"100%",textAlign:"left",background:"none",border:"none",borderTop:"1px solid " + c.border2,padding:"9px 2px",cursor:props.onStock ? "pointer" : "default",fontFamily:"inherit"}}>
              <span style={{display:"block",fontSize:13,fontWeight:800,color:c.text1}}>{r.symbol}</span>
              <span style={Object.assign({display:"block",fontSize:11.5,color:c.text2,marginTop:1}, ONE)}>{r.company}{r.purpose ? " \u2022 " + r.purpose : ""}</span>
            </button>
          );
        })}
        <div style={{fontSize:10.5,color:c.text3,marginTop:8}}>NSE event calendar</div>
      </div>
    </div>
  );
}
