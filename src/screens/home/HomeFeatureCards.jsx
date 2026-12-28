import { useTheme } from "../../theme/ThemeProvider";
import { shell, Caption, WRAP, brkHead } from "./HomeRangeMoodRow";
import { fmtLevel } from "./homeRangeMoodModel";

// BreakoutPro - home/HomeFeatureCards.jsx
// Dec 28 (his ask): Home is built around our own features, one small card each:
//   Market Mood, Range Intelligence, Breakouts / Breakdowns, Candle Psychology, Expiry Countdown,
//   Top Gainers / Losers. In every card the one number that matters is big; the rest is small.
// The data, colours and card names are the ones Home already had (Range / Mood / Breakouts from
// HomeRangeMoodRow, Expiry from HomeTopRows, movers from the scanner). Only the layout is new.
// Every card is a button: a tap opens that feature's own page.
// props per card: c (theme), wide (laptop) and the card's data. A card with no data is not drawn
// by HomeHub.
// Rules: no backtick, no triple-equals, ASCII only.

function big(c, col, wide){
  return { fontSize:wide ? 34 : 26, fontWeight:900, lineHeight:1.1, color:col || c.text1, fontVariantNumeric:"tabular-nums", letterSpacing:-0.3 };
}
function small(c, col, wide){
  return Object.assign({ display:"block", fontSize:wide ? 13 : 12, fontWeight:600, lineHeight:1.35, color:col || c.text2, marginTop:2, fontVariantNumeric:"tabular-nums" }, WRAP);
}
// spread: on the laptop the grid fills the screen (no scroll, no empty band under Home), so a card
// with a few lines spreads them over its height instead of leaving a blank block at the bottom.
function cardStyle(c, wide, spread){ return Object.assign({}, shell(c, wide), { padding:wide ? "10px 14px" : "8px 11px", gap:0, justifyContent:wide && spread ? "space-between" : "flex-start" }); }
function Bar(props){
  return (
    <span aria-hidden="true" style={{display:"block",width:"100%",marginTop:props.wide ? 0 : "auto",paddingTop:6}}>
      <span style={{position:"relative",display:"block",width:"100%",height:6,borderRadius:3,background:props.c.border}}>{props.children}</span>
    </span>
  );
}
function pctText(p){ return typeof p == "number" && isFinite(p) ? (p > 0 ? "+" : "") + p.toFixed(1) + "%" : ""; }

export function MoodCard(props){
  var c = props.c, tx = props.tx, m = props.m, wide = props.wide;
  var col = m.tone == "down" ? c.down : (m.tone == "up" ? c.up : c.gold);
  var reasons = m.reasons.map(function(k){ return tx[k]; }).join(" \u2022 ");
  return (
    <button type="button" data-testid="home-mood-card" onClick={props.go} title={tx.moodTitle} style={cardStyle(c, wide, true)}>
      <Caption c={c} text={tx.moodTitle}/>
      <span style={{display:"flex",alignItems:"baseline",gap:8,marginTop:3,flexWrap:"wrap"}}>
        <span style={big(c, col, wide)}>{m.score}<span style={{fontSize:14,fontWeight:800,color:c.text3}}>/100</span></span>
        <span data-testid="home-mood-word" style={{fontSize:15,fontWeight:800,color:col}}>{tx[m.wordKey]}</span>
      </span>
      {reasons ? <span data-testid="home-mood-reasons" style={small(c, null, wide)}>{reasons}</span> : null}
      <Bar c={c} wide={wide}><span style={{position:"absolute",left:0,top:0,bottom:0,width:m.score + "%",background:col,borderRadius:3}}/></Bar>
    </button>
  );
}

export function RangeCard(props){
  var c = props.c, tx = props.tx, r = props.r, wide = props.wide;
  var head = { in_range:tx.inRange, near_res:tx.nearRes, near_sup:tx.nearSup, above_high:tx.aboveHigh, below_low:tx.belowLow }[r.state];
  var headCol = r.state == "above_high" ? c.up : (r.state == "below_low" ? c.down : c.text2);
  // The big number: points to the nearer of resistance / support (the level that matters now).
  var useSup = r.res == null || (r.sup != null && r.supPts < r.resPts);
  var bigPts = useSup ? r.supPts : r.resPts;
  var bigTo = useSup ? (r.sup != null ? tx.sup + " " + fmtLevel(r.sup) : tx.low3m + " " + fmtLevel(r.low3m)) : tx.res + " " + fmtLevel(r.res);
  var other = useSup
    ? (r.res != null ? tx.res + " " + fmtLevel(r.res) + " \u2022 " + r.resPts + " pts " + tx.away : tx.high3m + " " + fmtLevel(r.high3m))
    : (r.sup != null ? tx.sup + " " + fmtLevel(r.sup) + " \u2022 " + r.supPts + " pts " + tx.away : tx.low3m + " " + fmtLevel(r.low3m));
  var dotLeft = "clamp(0px, calc(" + r.pos + "% - 6px), calc(100% - 12px))";
  return (
    <button type="button" data-testid="home-range-card" onClick={props.go} title={tx.rangeTitle} style={cardStyle(c, wide, true)}>
      <Caption c={c} text={tx.rangeTitle}/>
      <span style={small(c, headCol, wide)}>{head}</span>
      {bigPts != null ? (
        <span style={{display:"flex",alignItems:"baseline",gap:6,flexWrap:"wrap",marginTop:1}}>
          <span data-testid="home-range-big" style={big(c, null, wide)}>{bigPts}<span style={{fontSize:14,fontWeight:800}}> pts</span></span>
          <span style={{fontSize:12.5,fontWeight:700,color:c.text2}}>to {bigTo}</span>
        </span>
      ) : null}
      <span data-testid={useSup ? "home-range-res" : "home-range-sup"} style={small(c, null, wide)}>{other}</span>
      <Bar c={c} wide={wide}><span data-testid="home-range-dot" data-pos={r.pos} style={{position:"absolute",top:-3,left:dotLeft,width:12,height:12,borderRadius:6,background:c.blue,border:"2px solid " + c.card,boxSizing:"border-box"}}/></Bar>
    </button>
  );
}

// Breakouts / Breakdowns: the count big, then the top stocks (phone 3, laptop up to 5), each
// named for what it did - a breakdown is never called a breakout.
export function BreakoutsCard(props){
  var c = props.c, wide = props.wide;
  var items = (props.items || []).filter(function(b){ return b.kind == "up" || b.kind == "down"; });
  var today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  var date = (items[0] && items[0].date) || (props.info && props.info.date) || null;
  var h = brkHead(items, date, today);
  var when = h.text.slice(h.text.lastIndexOf(" on ") > 0 ? h.text.lastIndexOf(" on ") + 1 : h.text.lastIndexOf(" ") + 1);
  var rows = items.slice(0, props.rows || 3);
  var count = function(n, word, col){
    return <span style={{display:"inline-flex",alignItems:"baseline",gap:4}}><span style={big(c, n ? col : c.text1, wide)}>{n}</span><span style={{fontSize:12.5,fontWeight:700,color:c.text2}}>{word}</span></span>;
  };
  return (
    <button type="button" data-testid="home-breakouts-card" data-empty={items.length ? "0" : "1"} onClick={props.go} title="Breakouts / Breakdowns" style={cardStyle(c, wide)}>
      <Caption c={c} text="Breakouts / Breakdowns"/>
      <span data-testid="home-breakouts-head" style={{display:"flex",alignItems:"baseline",gap:12,flexWrap:"wrap",marginTop:3}}>
        {count(h.up, h.up == 1 ? "breakout" : "breakouts", c.up)}
        {count(h.down, h.down == 1 ? "breakdown" : "breakdowns", c.down)}
        <span style={{fontSize:12,fontWeight:600,color:c.text3}}>{when}</span>
      </span>
      {!items.length && props.info && !wide ? <span style={small(c)}>{props.info.checked} stocks checked against their 15-day high and low</span> : null}
      {rows.length ? <span style={{display:"block",marginTop:4,borderTop:"1px solid " + c.border}}>
        {rows.map(function(b){
          var p = typeof b.chgPct == "number" && isFinite(b.chgPct) ? b.chgPct : null;
          var col = p > 0 ? c.up : (p < 0 ? c.down : c.text2);
          return (
            <span key={b.sym} data-testid="home-brk-row" style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) auto auto",gap:10,alignItems:"baseline",padding:wide ? "5px 0" : "3px 0",borderBottom:"1px solid " + c.border,fontSize:wide ? 14 : 13,fontVariantNumeric:"tabular-nums"}}>
              <b style={{color:c.text1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{b.sym}</b>
              <span style={{fontSize:11.5,fontWeight:700,color:b.kind == "up" ? c.up : c.down}}>{b.kind == "up" ? "Breakout" : "Breakdown"}</span>
              <span style={{fontWeight:800,color:col,minWidth:46,textAlign:"right"}}>{pctText(p)}</span>
            </span>
          );
        })}
      </span> : null}
      {wide && props.info && props.info.checked ? <span style={Object.assign(small(c, c.text3), { marginTop:"auto", paddingTop:6 })}>{props.info.checked} stocks checked against their 15-day high and low</span> : null}
    </button>
  );
}

// Candle Psychology: NIFTY's own candle of the session, drawn small from its real O / H / L / price.
function CandleSvg(props){
  var k = props.k, c = props.c;
  var H = props.h || 56, W = 22;
  var y = function(v){ return 2 + (k.h - v) / k.range * (H - 4); };
  var col = k.green ? c.up : c.down;
  var top = y(Math.max(k.o, k.c)), bot = y(Math.min(k.o, k.c));
  return (
    <svg width={W} height={H} viewBox={"0 0 " + W + " " + H} aria-hidden="true" style={{flexShrink:0}}>
      <line x1={W / 2} y1={y(k.h)} x2={W / 2} y2={y(k.l)} stroke={col} strokeWidth="2"/>
      <rect x={3} y={top} width={W - 6} height={Math.max(2, bot - top)} fill={col} rx="1"/>
    </svg>
  );
}

export function CandleCard(props){
  var c = props.c, k = props.k, wide = props.wide;
  var col = k.green ? c.up : c.down;
  return (
    <button type="button" data-testid="home-candle-card" onClick={props.go} title="Candle Psychology" style={cardStyle(c, wide, true)}>
      <Caption c={c} text="Candle Psychology"/>
      <span style={{display:"flex",gap:10,alignItems:"center",marginTop:3,minWidth:0}}>
        <CandleSvg k={k} c={c} h={wide ? 84 : 56}/>
        <span style={{display:"block",minWidth:0,flex:1}}>
          <span style={{display:"block",fontSize:11.5,fontWeight:700,color:c.text3}}>{props.label}</span>
          <span data-testid="home-candle-name" style={Object.assign({display:"block"}, big(c, col, wide), { fontSize:wide ? 24 : 21 })}>{k.name}</span>
          <span data-testid="home-candle-line" style={small(c, null, wide)}>{k.line}</span>
        </span>
      </span>
      <span style={small(c, c.text3, wide)}>{k.stats}</span>
      {wide ? <span style={small(c, c.text3, wide)}>{k.rangeText}</span> : null}
    </button>
  );
}

// Expiry Countdown: the time left big ("1d 3h"), then the day and the next expiry small.
export function ExpiryCard(props){
  var c = props.c, ex = props.ex, wide = props.wide;
  var m = /:\s*(.+?)\s+left$/.exec(ex.text || "");
  var left = m ? m[1] : ex.text;
  return (
    <button type="button" data-testid="home-expiry-card" onClick={props.go} title={props.title} style={cardStyle(c, wide, true)}>
      <Caption c={c} text={props.title}/>
      <span style={{display:"flex",alignItems:"baseline",gap:6,marginTop:3,flexWrap:"wrap"}}>
        <span data-testid="home-expiry-text" style={big(c, null, wide)}>{left}</span>
        <span style={{fontSize:12.5,fontWeight:700,color:c.text2}}>left</span>
      </span>
      <span style={small(c, null, wide)}>NIFTY expiry {"\u2022"} {ex.sub}</span>
      {props.next ? <span style={small(c, c.text3, wide)}>Next expiry {props.next}</span> : null}
    </button>
  );
}

// Top Gainers / Top Losers side by side, from the scanner's NIFTY 50 movers.
export function MoversCard(props){
  var c = props.c, wide = props.wide;
  var col = function(title, list, tone, side){
    return (
      <span style={{display:"block",minWidth:0}}>
        <span style={{display:"block",fontSize:12,fontWeight:800,color:tone,marginBottom:1}}>{title}</span>
        {list.length ? list.map(function(r){
          return (
            <span key={r.sym} role="link" data-testid={"home-mover-" + side} onClick={function(e){ e.stopPropagation(); if(props.onStock) props.onStock(r.sym); }}
              style={{display:"flex",justifyContent:"space-between",gap:6,padding:wide ? "5px 0" : "3px 0",borderTop:"1px solid " + c.border,fontSize:wide ? 13.5 : 12.5,fontVariantNumeric:"tabular-nums",cursor:"pointer"}}>
              <b style={{color:c.text1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{r.sym}</b>
              <span style={{fontWeight:800,color:tone}}>{(r.chgPct > 0 ? "+" : "") + r.chgPct.toFixed(2) + "%"}</span>
            </span>
          );
        }) : <span style={{display:"block",fontSize:12,color:c.text3,padding:"3px 0"}}>{side == "gain" ? "No stock is up" : "No stock is down"}</span>}
      </span>
    );
  };
  return (
    <button type="button" data-testid="home-movers-card" onClick={props.go} title="Top Gainers / Losers" style={cardStyle(c, wide)}>
      <Caption c={c} text="Top Gainers / Losers"/>
      <span style={{display:"grid",gridTemplateColumns:"repeat(2, minmax(0, 1fr))",gap:12,marginTop:4}}>
        {col("Top Gainers", props.gain, c.up, "gain")}
        {col("Top Losers", props.lose, c.down, "lose")}
      </span>
    </button>
  );
}

export function useCardTheme(){ return useTheme().c; }
