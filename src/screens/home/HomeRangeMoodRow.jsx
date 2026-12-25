import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { useFiiDii } from "../../state/fiiDiiFeed";
import { niftyRange, homeMood, rangeMoodText, fmtLevel } from "./homeRangeMoodModel";
import { isoDayLabel } from "../../market/priceStamp.js";

// BreakoutPro - home/HomeRangeMoodRow.jsx
// Dec 24 (his ask): ONE row at the top of Home, right under the Top Securities strip, with two
// half cards of the same height:
//   Left  - Range Intelligence: "NIFTY in range" / "Resistance 26,250 . 70 pts away" ("away" left
//           out on a phone so the line fits) /
//           "Support 26,050" and a small range bar with a dot where the price is.
//   Right - Market Mood: "Neutral 55/100" (score colour 0-40 red, 41-60 yellow, 61-100 green)
//           and one reason line, e.g. "VIX easing . FII buying . BANKNIFTY weak".
// Rules (his): every text line stays on one line (the reason line at most two), a tap opens the
// Markets page (nothing expands on Home), and a card with no real data is not drawn at all.
// When neither card has data the row is not drawn.
// props: mm (the ONE market store: { data, mood }), setTab, wide (laptop / desktop padding)
// Rules: no backtick, no triple-equals, ASCII only, theme via useTheme().

export var ONE_LINE = { whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" };

export default function HomeRangeMoodRow(props){
  var c = useTheme().c;
  var tx = rangeMoodText(useLang());
  var fd = useFiiDii();
  var data = props.mm ? props.mm.data : null;
  var range = niftyRange(data);
  var mood = homeMood(props.mm ? props.mm.mood : null, data, fd && fd.state == "live" ? fd.data : null);
  // Dec 25 (his ask): one features row Range | Mood | Breakouts, same cards as before.
  var brk = props.breakouts || [];
  if(!range && !mood && !brk.length) return null;
  var go = function(){ if(props.setTab) props.setTab("markets"); };
  var n = (range ? 1 : 0) + (mood ? 1 : 0) + (brk.length ? 1 : 0);
  var compact = !props.wide && n >= 3;
  return (
    <section data-testid="home-range-mood" aria-label="NIFTY range, market mood and breakouts"
      style={{display:"grid",gridTemplateColumns:"repeat(" + n + ", minmax(0, 1fr))",gap:props.wide ? 14 : 6,alignItems:"stretch",padding:props.wide ? "12px 20px 4px" : "10px 8px 8px",boxSizing:"border-box",width:"100%"}}>
      {range ? <RangeCard c={c} tx={tx} r={range} go={go} wide={props.wide} compact={compact}/> : null}
      {mood ? <MoodCard c={c} tx={tx} m={mood} go={go} wide={props.wide}/> : null}
      {brk.length ? <BreakoutsCard c={c} items={brk} go={function(){ if(props.setTab) props.setTab("scan"); }} wide={props.wide}/> : null}
    </section>
  );
}

// "3 today" and the first stocks with their % (the Scanner's live re-check, market/liveScan.js).
function BreakoutsCard(props){
  var c = props.c, items = props.items, wide = props.wide;
  var first = items[0] || {};
  var today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  var head = items.length + (first.date && first.date != today ? " on " + isoDayLabel(first.date) : " today");
  var small = { fontSize:wide ? 13 : 11, fontWeight:600, color:c.text2, marginTop:2, fontVariantNumeric:"tabular-nums" };
  return (
    <button type="button" data-testid="home-breakouts-card" onClick={props.go} title="Breakouts" style={shell(c, wide)}>
      <Caption c={c} text="Breakouts"/>
      <span style={Object.assign({display:"block",fontSize:wide ? 15 : 13,fontWeight:800,color:c.text1,marginTop:3}, ONE_LINE)}>{head}</span>
      {items.slice(0, wide ? 3 : 2).map(function(b){
        var p = typeof b.chgPct == "number" && isFinite(b.chgPct) ? b.chgPct : null;
        var col = p > 0 ? c.up : (p < 0 ? c.down : c.text2);
        return <span key={b.sym} style={Object.assign({display:"block"}, small, ONE_LINE)}><b style={{color:c.text1}}>{b.sym}</b> <span style={{color:col,fontWeight:700}}>{p == null ? "" : (p > 0 ? "+" : "") + p.toFixed(1) + "%"}</span></span>;
      })}
    </button>
  );
}

export function shell(c, wide){
  return {display:"flex",flexDirection:"column",alignItems:"stretch",width:"100%",minWidth:0,height:"100%",textAlign:"left",background:c.card,border:"1px solid " + c.border,borderRadius:10,padding:wide ? "16px" : "9px 9px",cursor:"pointer",fontFamily:"inherit",color:c.text1,boxSizing:"border-box"};
}

export function Caption(props){
  return <span style={Object.assign({display:"block",fontSize:10.5,fontWeight:800,letterSpacing:0.4,textTransform:"uppercase",color:props.c.text3}, ONE_LINE)}>{props.text} <span aria-hidden="true">&#8250;</span></span>;
}

function RangeCard(props){
  var c = props.c, tx = props.tx, r = props.r;
  var head = { in_range:tx.inRange, near_res:tx.nearRes, near_sup:tx.nearSup, above_high:tx.aboveHigh, below_low:tx.belowLow }[r.state];
  var headCol = r.state == "above_high" ? c.up : (r.state == "below_low" ? c.down : c.text1);
  var resLine = r.res != null ? tx.res + " " + fmtLevel(r.res) + " \u2022 " + r.resPts + " pts" + (props.wide ? " " + tx.away : "") : tx.high3m + " " + fmtLevel(r.high3m);
  var supLine = r.sup != null ? tx.sup + " " + fmtLevel(r.sup) : tx.low3m + " " + fmtLevel(r.low3m);
  // Three cards in one phone row: short lines, so nothing is cut ("Near support", "R 25,424").
  if(props.compact){
    head = String(head || "").replace(/^NIFTY /, "");
    head = head.charAt(0).toUpperCase() + head.slice(1);
    resLine = r.res != null ? "R " + fmtLevel(r.res) : tx.high3m + " " + fmtLevel(r.high3m);
    supLine = r.sup != null ? "S " + fmtLevel(r.sup) : tx.low3m + " " + fmtLevel(r.low3m);
  }
  var small = { fontSize:props.wide ? 13 : 11, letterSpacing:props.wide ? 0 : -0.15, fontWeight:600, color:c.text2, marginTop:2, fontVariantNumeric:"tabular-nums" };
  var dotLeft = "clamp(0px, calc(" + r.pos + "% - 6px), calc(100% - 12px))";
  var bar = (
    <span aria-hidden="true" style={{display:"block",width:"100%",marginTop:"auto",paddingTop:props.wide ? 10 : 9}}>
      <span data-testid="home-range-bar" style={{position:"relative",display:"block",width:"100%",height:6,borderRadius:3,background:c.border}}>
        <span data-testid="home-range-dot" data-pos={r.pos} style={{position:"absolute",top:-3,left:dotLeft,width:12,height:12,borderRadius:6,background:c.blue,border:"2px solid " + c.card,boxSizing:"border-box"}}/>
      </span>
    </span>
  );
  // Dec 24 (his ask, PC): a shorter card. Laptop / desktop puts the state and both levels on one
  // line under the caption ("NIFTY near support  Resistance 25,424 . 96 pts away  Support 25,248 .
  // 80 pts away"), so the card is two text lines and the bar. The phone keeps its four lines.
  if(props.wide){
    var supWide = r.sup != null ? tx.sup + " " + fmtLevel(r.sup) + " \u2022 " + r.supPts + " pts " + tx.away : supLine;
    return (
      <button type="button" data-testid="home-range-card" onClick={props.go} title={tx.rangeTitle} style={shell(c, true)}>
        <Caption c={c} text={tx.rangeTitle}/>
        <span style={Object.assign({display:"flex",alignItems:"baseline",gap:14,marginTop:4,minWidth:0}, ONE_LINE)}>
          <span style={{fontSize:15,fontWeight:800,color:headCol,flexShrink:0}}>{head}</span>
          <span style={Object.assign({}, small, {marginTop:0,flexShrink:1,minWidth:0}, ONE_LINE)}>{resLine}</span>
          <span style={Object.assign({}, small, {marginTop:0,flexShrink:1,minWidth:0}, ONE_LINE)}>{supWide}</span>
        </span>
        {bar}
      </button>
    );
  }
  return (
    <button type="button" data-testid="home-range-card" onClick={props.go} title={tx.rangeTitle} style={shell(c, props.wide)}>
      <Caption c={c} text={tx.rangeTitle}/>
      <span style={Object.assign({display:"block",fontSize:props.wide ? 15 : 13,fontWeight:800,color:headCol,marginTop:3}, ONE_LINE)}>{head}</span>
      <span style={Object.assign({display:"block"}, small, ONE_LINE)}>{resLine}</span>
      <span style={Object.assign({display:"block"}, small, ONE_LINE)}>{supLine}</span>
      {bar}
    </button>
  );
}

function MoodCard(props){
  var c = props.c, tx = props.tx, m = props.m;
  var col = m.tone == "down" ? c.down : (m.tone == "up" ? c.up : c.gold);
  var reasons = m.reasons.map(function(k){ return tx[k]; }).join(" \u2022 ");
  var moodBar = (
    <span aria-hidden="true" style={{display:"block",width:"100%",marginTop:"auto",paddingTop:props.wide ? 10 : 9}}>
      <span style={{position:"relative",display:"block",width:"100%",height:6,borderRadius:3,background:c.border,overflow:"hidden"}}>
        <span style={{position:"absolute",left:0,top:0,bottom:0,width:m.score + "%",background:col,borderRadius:3}}/>
      </span>
    </span>
  );
  // Dec 24 (his ask, PC): same short shape as the range card: caption, then "Neutral 55/100" and the
  // reason line on one line, then the bar.
  if(props.wide){
    return (
      <button type="button" data-testid="home-mood-card" onClick={props.go} title={tx.moodTitle} style={shell(c, true)}>
        <Caption c={c} text={tx.moodTitle}/>
        <span style={Object.assign({display:"flex",alignItems:"baseline",gap:14,marginTop:4,minWidth:0,fontVariantNumeric:"tabular-nums"}, ONE_LINE)}>
          <span style={{flexShrink:0}}>
            <span data-testid="home-mood-word" style={{fontSize:15,fontWeight:800,color:col}}>{tx[m.wordKey]}</span>
            <span style={{fontSize:15,fontWeight:800,color:col,marginLeft:6}}>{m.score}<span style={{fontSize:12,fontWeight:700,color:c.text3}}>/100</span></span>
          </span>
          {reasons ? <span data-testid="home-mood-reasons" style={Object.assign({fontSize:13,fontWeight:600,color:c.text2,minWidth:0}, ONE_LINE)}>{reasons}</span> : null}
        </span>
        {moodBar}
      </button>
    );
  }
  return (
    <button type="button" data-testid="home-mood-card" onClick={props.go} title={tx.moodTitle} style={shell(c, props.wide)}>
      <Caption c={c} text={tx.moodTitle}/>
      <span style={Object.assign({display:"block",marginTop:3,fontVariantNumeric:"tabular-nums"}, ONE_LINE)}>
        <span data-testid="home-mood-word" style={{fontSize:props.wide ? 15 : 13,fontWeight:800,color:col}}>{tx[m.wordKey]}</span>
        <span style={{fontSize:props.wide ? 15 : 13,fontWeight:800,color:col,marginLeft:6}}>{m.score}<span style={{fontSize:props.wide ? 12 : 11,fontWeight:700,color:c.text3}}>/100</span></span>
      </span>
      {reasons ? <span data-testid="home-mood-reasons" style={{display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden",fontSize:props.wide ? 13 : 11,fontWeight:600,color:c.text2,marginTop:2,lineHeight:1.35}}>{reasons}</span> : null}
      {moodBar}
    </button>
  );
}
