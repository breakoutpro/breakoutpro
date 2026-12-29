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
// Dec 25 (his ask): words on a card are never cut ("Resistance 25,424" in full): long lines wrap.
export var WRAP = { whiteSpace:"normal", overflowWrap:"anywhere" };

export default function HomeRangeMoodRow(props){
  var c = useTheme().c;
  var tx = rangeMoodText(useLang());
  var fd = useFiiDii();
  var data = props.mm ? props.mm.data : null;
  var range = niftyRange(data);
  var mood = homeMood(props.mm ? props.mm.mood : null, data, fd && fd.state == "live" ? fd.data : null);
  // Dec 25 (his ask): one features row Range | Mood | Breakouts, same cards as before.
  var brk = props.breakouts || [];
  // Dec 25 (his ask): Range | Mood | BREAKOUTS / BREAKDOWNS on PC and phone. With no breakout or
  // breakdown on the last session the card says so from the scanner check (how many stocks, which
  // day). Volume-only rows are not counted.
  var showBrk = brk.some(function(b){ return b.kind == "up" || b.kind == "down"; }) || !!props.brkInfo;
  if(!range && !mood && !showBrk) return null;
  var go = function(){ if(props.setTab) props.setTab("markets"); };
  // Dec 25 (his ask, PC only): each card opens its own page - Range Intelligence (NIFTY), Market
  // Mood, Breakouts - not Markets. The phone keeps its taps as they were.
  var wideGo = {
    range:function(){ try{ window.dispatchEvent(new CustomEvent("bp_open_stock", { detail:{ sym:"NIFTY" } })); }catch(e){} },
    mood:function(){ if(props.setTab) props.setTab("marketmood"); },
    brk:function(){ if(props.setTab) props.setTab("breakoutscan"); }
  };
  var n = (range ? 1 : 0) + (mood ? 1 : 0) + (showBrk ? 1 : 0);
  return (
    <section data-testid="home-range-mood" aria-label="NIFTY range, market mood and breakouts"
      style={{display:"grid",gridTemplateColumns:props.wide ? "repeat(" + n + ", minmax(0, 1fr))" : "minmax(0, 1fr)",gap:props.wide ? 10 : 8,alignItems:"stretch",padding:props.wide ? "8px 20px 2px" : "10px 10px 8px",boxSizing:"border-box",width:"100%"}}>
      {range ? <RangeCard c={c} tx={tx} r={range} go={props.wide ? wideGo.range : go} wide={props.wide}/> : null}
      {mood ? <MoodCard c={c} tx={tx} m={mood} go={props.wide ? wideGo.mood : go} wide={props.wide}/> : null}
      {showBrk ? <BreakoutsCard c={c} items={brk} info={props.brkInfo} go={props.wide ? wideGo.brk : function(){ if(props.setTab) props.setTab("scan"); }} wide={props.wide}/> : null}
    </section>
  );
}

// Dec 25 (his ask): one card "BREAKOUTS / BREAKDOWNS" on PC and phone, from real scanner data.
//   up only:   "3 breakouts on 24 Dec"      down only: "7 breakdowns on 24 Dec"
//   both:      "3 breakouts, 7 breakdowns on 24 Dec"
//   neither:   "No breakouts or breakdowns on 24 Dec" + how many stocks were checked
// A stock that fell below its 15-day low is a breakdown, never a breakout. Volume-only rows are
// not counted here. The first three stocks follow with their %.
export function brkHead(items, date, today){
  var up = 0, down = 0;
  (items || []).forEach(function(b){ if(b.kind == "up") up++; else if(b.kind == "down") down++; });
  var when = date && date != today ? " on " + isoDayLabel(date) : " today";
  var parts = [];
  if(up) parts.push(up + (up == 1 ? " breakout" : " breakouts"));
  if(down) parts.push(down + (down == 1 ? " breakdown" : " breakdowns"));
  return { up:up, down:down, text:parts.length ? parts.join(", ") + when : "No breakouts or breakdowns" + when };
}

function BreakoutsCard(props){
  var c = props.c, wide = props.wide;
  var items = (props.items || []).filter(function(b){ return b.kind == "up" || b.kind == "down"; });
  var today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  var date = (items[0] && items[0].date) || (props.items && props.items[0] && props.items[0].date) || (props.info && props.info.date) || null;
  var h = brkHead(items, date, today);
  var small = { fontSize:wide ? 12 : 13, fontWeight:600, color:c.text2, marginTop:wide ? 1 : 2, fontVariantNumeric:"tabular-nums" };
  var stock = function(b){
    var p = typeof b.chgPct == "number" && isFinite(b.chgPct) ? b.chgPct : null;
    var col = p > 0 ? c.up : (p < 0 ? c.down : c.text2);
    return [<b key="s" style={{color:c.text1}}>{b.sym}</b>, " ", <span key="p" style={{color:col,fontWeight:700}}>{p == null ? "" : (p > 0 ? "+" : "") + p.toFixed(1) + "%"}</span>];
  };
  return (
    <button type="button" data-testid="home-breakouts-card" data-empty={items.length ? "0" : "1"} onClick={props.go} title="Breakouts / Breakdowns" style={shell(c, wide)}>
      <Caption c={c} text="Breakouts / Breakdowns"/>
      <span data-testid="home-breakouts-head" style={Object.assign(subLine(c), WRAP)}>{h.text}</span>
      {!items.length && props.info ? <span style={Object.assign({display:"block"}, small, WRAP)}>{props.info.checked} stocks checked against their 15-day high and low</span> : null}
      {items.length && wide ? (
        // PC: the first three on one line, so the card is no taller than Range / Mood.
        <span style={Object.assign({display:"block"}, small, WRAP)}>{items.slice(0, 3).map(function(b, i){ return <span key={b.sym}>{i ? " \u2022 " : ""}{stock(b)}</span>; })}</span>
      ) : items.slice(0, 3).map(function(b){ return <span key={b.sym} style={Object.assign({display:"block"}, small, WRAP)}>{stock(b)}</span>; })}
    </button>
  );
}

export function shell(c, wide){
  return {display:"flex",flexDirection:"column",alignItems:"stretch",width:"100%",minWidth:0,height:"100%",textAlign:"left",background:c.card,border:"1px solid " + c.border,borderRadius:10,padding:wide ? "8px 12px" : "9px 9px",cursor:"pointer",fontFamily:"inherit",color:c.text1,boxSizing:"border-box"};
}

// Dec 25 (his ask): the card's name is the biggest line - 16px bold, normal case
// ("Range Intelligence", not "RANGE INTELLIGENCE"); the line under it is 12px grey.
export function Caption(props){
  return <span style={Object.assign({display:"block",fontSize:16,fontWeight:800,lineHeight:1.25,color:props.c.text1}, ONE_LINE)}>{props.text}{props.noArrow ? null : <span aria-hidden="true" style={{color:props.c.text3,fontWeight:700}}> &#8250;</span>}</span>;
}

// The line right under a card's name: 12px grey (a tone colour only where the data has one).
export function subLine(c, col){
  return { display:"block", fontSize:12, fontWeight:700, lineHeight:1.35, color:col || c.text2, marginTop:1 };
}

function RangeCard(props){
  var c = props.c, tx = props.tx, r = props.r;
  // Dec 25 (his ask): phone = one card per row, PC = three in a row; no line is ever cut.
  var head = { in_range:tx.inRange, near_res:tx.nearRes, near_sup:tx.nearSup, above_high:tx.aboveHigh, below_low:tx.belowLow }[r.state];
  var headCol = r.state == "above_high" ? c.up : (r.state == "below_low" ? c.down : c.text1);
  var resLine = r.res != null ? tx.res + " " + fmtLevel(r.res) + " \u2022 " + r.resPts + " pts " + tx.away : tx.high3m + " " + fmtLevel(r.high3m);
  var supLine = r.sup != null ? tx.sup + " " + fmtLevel(r.sup) + " \u2022 " + r.supPts + " pts " + tx.away : tx.low3m + " " + fmtLevel(r.low3m);
  var small = { fontSize:props.wide ? 12 : 13, fontWeight:600, color:c.text2, marginTop:props.wide ? 1 : 2, fontVariantNumeric:"tabular-nums" };
  var dotLeft = "clamp(0px, calc(" + r.pos + "% - 6px), calc(100% - 12px))";
  var bar = (
    <span aria-hidden="true" style={{display:"block",width:"100%",marginTop:"auto",paddingTop:props.wide ? 6 : 9}}>
      <span data-testid="home-range-bar" style={{position:"relative",display:"block",width:"100%",height:6,borderRadius:3,background:c.border}}>
        <span data-testid="home-range-dot" data-pos={r.pos} style={{position:"absolute",top:-3,left:dotLeft,width:12,height:12,borderRadius:6,background:c.blue,border:"2px solid " + c.card,boxSizing:"border-box"}}/>
      </span>
    </span>
  );
  return (
    <button type="button" data-testid="home-range-card" onClick={props.go} title={tx.rangeTitle} style={shell(c, props.wide)}>
      <Caption c={c} text={tx.rangeTitle}/>
      <span style={Object.assign(subLine(c, headCol == c.text1 ? null : headCol), WRAP)}>{head}</span>
      <span data-testid="home-range-res" style={Object.assign({display:"block"}, small, WRAP)}>{resLine}</span>
      <span data-testid="home-range-sup" style={Object.assign({display:"block"}, small, WRAP)}>{supLine}</span>
      {bar}
    </button>
  );
}

function MoodCard(props){
  var c = props.c, tx = props.tx, m = props.m;
  var col = m.tone == "down" ? c.down : (m.tone == "up" ? c.up : c.gold);
  var reasons = m.reasons.map(function(k){ return tx[k]; }).join(" \u2022 ");
  var moodBar = (
    <span aria-hidden="true" style={{display:"block",width:"100%",marginTop:"auto",paddingTop:props.wide ? 6 : 9}}>
      <span style={{position:"relative",display:"block",width:"100%",height:6,borderRadius:3,background:c.border,overflow:"hidden"}}>
        <span style={{position:"absolute",left:0,top:0,bottom:0,width:m.score + "%",background:col,borderRadius:3}}/>
      </span>
    </span>
  );
  return (
    <button type="button" data-testid="home-mood-card" onClick={props.go} title={tx.moodTitle} style={shell(c, props.wide)}>
      <Caption c={c} text={tx.moodTitle}/>
      <span style={Object.assign(subLine(c), {fontVariantNumeric:"tabular-nums"}, WRAP)}>
        <span data-testid="home-mood-word" style={{color:col}}>{tx[m.wordKey]}</span>
        <span style={{color:col,marginLeft:6}}>{m.score}<span style={{color:c.text3}}>/100</span></span>
      </span>
      {reasons ? <span data-testid="home-mood-reasons" style={{display:"block",fontSize:props.wide ? 12 : 13,fontWeight:600,color:c.text2,marginTop:2,lineHeight:1.35}}>{reasons}</span> : null}
      {moodBar}
    </button>
  );
}
