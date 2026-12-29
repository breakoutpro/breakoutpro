import { useState, useEffect } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { shell, Caption, WRAP, brkHead } from "./HomeRangeMoodRow";
import { fmtLevel } from "./homeRangeMoodModel";

// BreakoutPro - home/HomeFeatureCards.jsx
// Dec 28 (his ask): Home is built around our own features, one small card each:
//   Market Mood, Range Intelligence, Breakouts / Breakdowns, Candle Psychology (Expiry Countdown and
//   Top Gainers / Losers are kept here but Home no longer draws them: expiry is a badge in the
//   index strip). In every card the one number that matters is big; the rest is small.
// The data, colours and card names are the ones Home already had (Range / Mood / Breakouts from
// HomeRangeMoodRow, Expiry from HomeTopRows, movers from the scanner). Only the layout is new.
// Every card is a button: a tap opens that feature's own page.
// props per card: c (theme), wide (laptop) and the card's data. A card with no data is not drawn
// by HomeHub.
// Rules: no backtick, no triple-equals, ASCII only.

function big(c, col, wide){
  return { fontSize:wide ? 28 : 26, fontWeight:900, lineHeight:1.1, color:col || c.text1, fontVariantNumeric:"tabular-nums", letterSpacing:-0.3 };
}
function small(c, col, wide){
  return Object.assign({ display:"block", fontSize:wide ? 13 : 12, fontWeight:600, lineHeight:1.35, color:col || c.text2, marginTop:2, fontVariantNumeric:"tabular-nums" }, WRAP);
}
// Dec 28 (his ask): a card is as tall as its content - no empty space inside, no big cards.
function cardStyle(c, wide){ return Object.assign({}, shell(c, wide), { height:"auto", padding:wide ? "9px 13px" : "8px 11px", gap:0 }); }
function Bar(props){
  return (
    <span aria-hidden="true" style={{display:"block",width:"100%",paddingTop:7}}>
      <span style={{position:"relative",display:"block",width:"100%",height:6,borderRadius:3,background:props.c.border}}>{props.children}</span>
    </span>
  );
}
// Dec 29 (his ask, Home must fit 100% zoom on a laptop): slim cards - the name and the big number
// on one row, then one line of text. Same data, colours and names.
function SlimShell(props){
  var c = props.c;
  return (
    <span style={{display:"flex",flexDirection:"column",minWidth:0,width:"100%"}}>
      <span style={{display:"flex",alignItems:"baseline",gap:8,minWidth:0}}>
        <span style={{flex:"0 0 auto"}}><Caption c={c} text={props.title}/></span>
        <span style={{display:"flex",alignItems:"baseline",gap:6,minWidth:0,flex:"1 1 auto",overflow:"hidden",whiteSpace:"nowrap"}}>{props.head}</span>
        {props.right ? <span style={{flex:"0 0 auto",marginLeft:"auto"}}>{props.right}</span> : null}
      </span>
      <span data-testid={props.lineId} style={{display:"block",fontSize:12,fontWeight:600,lineHeight:1.35,color:c.text2,marginTop:3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",fontVariantNumeric:"tabular-nums"}}>{props.line}</span>
    </span>
  );
}
function slimStyle(c){ return Object.assign({}, shell(c, true), { height:"auto", padding:"7px 12px", gap:0 }); }
function slimBig(c, col){ return { fontSize:21, fontWeight:900, lineHeight:1.1, color:col || c.text1, fontVariantNumeric:"tabular-nums", letterSpacing:-0.2 }; }

// Dec 29 (his ask): every Home feature card is tappable all over - a click anywhere on it opens
// that feature's page (the same page on phone and laptop), with a hand cursor, a light highlight
// on hover (class bp-home-card, styled in HomeHub) and a > arrow at the top right.
export var CARD_CLASS = "bp-home-card";
function CardArrow(props){
  return <span aria-hidden="true" data-testid="home-card-arrow" style={{position:"absolute",top:6,right:12,fontSize:22,fontWeight:800,lineHeight:1,color:props.c.text3,pointerEvents:"none"}}>&#8250;</span>;
}
function tapProps(go, label){
  return { role:"button", tabIndex:0, "aria-label":"Open " + label, title:"Open " + label, onClick:go,
    onKeyDown:function(e){ if(e.key == "Enter" || e.key == " "){ e.preventDefault(); if(go) go(); } } };
}
var REL = { position:"relative", cursor:"pointer" };

function pctText(p){ return typeof p == "number" && isFinite(p) ? (p > 0 ? "+" : "") + p.toFixed(1) + "%" : ""; }

export function MoodCard(props){
  var c = props.c, tx = props.tx, m = props.m, wide = props.wide;
  var col = m.tone == "down" ? c.down : (m.tone == "up" ? c.up : c.gold);
  var reasons = m.reasons.map(function(k){ return tx[k]; }).join(" \u2022 ");
  if(props.slim) return (
    <button type="button" data-testid="home-mood-card" data-slim="1" onClick={props.go} title={tx.moodTitle} style={slimStyle(c)}>
      <SlimShell c={c} title={tx.moodTitle} lineId="home-mood-reasons"
        head={[<span key="n" style={slimBig(c, col)}>{m.score}<span style={{fontSize:12,fontWeight:800,color:c.text3}}>/100</span></span>,
          <span key="w" data-testid="home-mood-word" style={{fontSize:14,fontWeight:800,color:col}}>{tx[m.wordKey]}</span>]}
        line={reasons}/>
    </button>
  );
  return (
    <button type="button" className={CARD_CLASS} data-testid="home-mood-card" onClick={props.go} title={tx.moodTitle} style={Object.assign(cardStyle(c, wide), REL)}>
      <CardArrow c={c}/>
      <Caption c={c} text={tx.moodTitle} noArrow={true}/>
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
  if(props.slim) return (
    <button type="button" data-testid="home-range-card" data-slim="1" onClick={props.go} title={tx.rangeTitle} style={slimStyle(c)}>
      <SlimShell c={c} title={tx.rangeTitle} lineId={useSup ? "home-range-res" : "home-range-sup"}
        head={bigPts != null ? [<span key="n" data-testid="home-range-big" style={slimBig(c)}>{bigPts}<span style={{fontSize:12,fontWeight:800}}> pts</span></span>,
          <span key="t" style={{fontSize:12,fontWeight:700,color:c.text2,overflow:"hidden",textOverflow:"ellipsis"}}>to {bigTo}</span>] : null}
        line={[<span key="h" style={{color:headCol,fontWeight:700}}>{head}</span>, " \u2022 " + other]}/>
    </button>
  );
  return (
    <button type="button" className={CARD_CLASS} data-testid="home-range-card" onClick={props.go} title={tx.rangeTitle} style={Object.assign(cardStyle(c, wide), REL)}>
      <CardArrow c={c}/>
      <Caption c={c} text={tx.rangeTitle} noArrow={true}/>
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
  if(props.slim){
    var top = items.slice(0, 4);
    return (
      <button type="button" data-testid="home-breakouts-card" data-slim="1" data-empty={items.length ? "0" : "1"} onClick={props.go} title="Breakouts / Breakdowns" style={slimStyle(c)}>
        <SlimShell c={c} title="Breakouts / Breakdowns" lineId="home-brk-line"
          head={[<span key="u" style={slimBig(c, h.up ? c.up : null)}>{h.up}</span>, <span key="uw" style={{fontSize:11.5,fontWeight:700,color:c.text2}}>up</span>,
            <span key="d" style={slimBig(c, h.down ? c.down : null)}>{h.down}</span>, <span key="dw" style={{fontSize:11.5,fontWeight:700,color:c.text2}}>down</span>]}
          right={<span style={{fontSize:11,fontWeight:600,color:c.text3}}>{when}</span>}
          line={top.length ? top.map(function(b, i){
            var p = typeof b.chgPct == "number" && isFinite(b.chgPct) ? b.chgPct : null;
            return <span key={b.sym} data-testid="home-brk-row">{i ? " \u2022 " : ""}<b style={{color:c.text1}}>{b.sym}</b> <span style={{color:b.kind == "up" ? c.up : c.down,fontWeight:700}}>{b.kind == "up" ? "Breakout" : "Breakdown"} {pctText(p)}</span></span>;
          }) : (props.info ? props.info.checked + " stocks checked against their 15-day high and low" : "")}/>
      </button>
    );
  }
  return (
    <button type="button" className={CARD_CLASS} data-testid="home-breakouts-card" data-empty={items.length ? "0" : "1"} onClick={props.go} title="Breakouts / Breakdowns" style={Object.assign(cardStyle(c, wide), REL, props.fill ? { height:"100%" } : null)}>
      <CardArrow c={c}/>
      <Caption c={c} text="Breakouts / Breakdowns" noArrow={true}/>
      <span data-testid="home-breakouts-head" style={{display:"flex",alignItems:"baseline",gap:12,flexWrap:"wrap",marginTop:3}}>
        {count(h.up, h.up == 1 ? "breakout" : "breakouts", c.up)}
        {count(h.down, h.down == 1 ? "breakdown" : "breakdowns", c.down)}
        <span style={{fontSize:12,fontWeight:600,color:c.text3}}>{when}</span>
      </span>
      {!items.length && props.info && !props.fill ? <span style={small(c, null, wide)}>{props.info.checked} stocks checked against their 15-day high and low</span> : null}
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
      {props.fill && props.info && props.info.checked ? <span data-testid="home-brk-checked" style={Object.assign(small(c, c.text3, wide), { marginTop:"auto", paddingTop:6 })}>{props.info.checked} stocks checked against their 15-day high and low</span> : null}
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

// Dec 28 (his ask): the card turns NIFTY -> BANK NIFTY -> SENSEX every 5 seconds (Dec 29 order). Each
// slide shows its own index name, open and price, so a slide change is visible even when two
// indexes drew the same kind of candle. A tap on the card
// stops it on the one shown (so it can be read), a second tap starts it again; three small dots
// under it show which index is on, and a tap on a dot shows that one (and stops). The card's name
// opens the Candle Psychology page.
export var CANDLE_ROTATE_MS = 5000;
export function CandleCard(props){
  var c = props.c, wide = props.wide;
  var list = props.list || [];
  var [i, setI] = useState(0);
  var [paused, setPaused] = useState(false);
  var n = list.length;
  useEffect(function(){
    if(paused || n < 2) return undefined;
    var id = setInterval(function(){ setI(function(x){ return (x + 1) % n; }); }, CANDLE_ROTATE_MS);
    return function(){ clearInterval(id); };
  }, [paused, n]);
  if(!n) return null;
  var k = list[i % n];
  var col = k.green ? c.up : c.down;
  var dots = n > 1 ? (
    <span data-testid="home-candle-dots" style={{display:"flex",justifyContent:"center",gap:6,marginTop:props.slim ? 0 : 6}}>
      {list.map(function(x, j){
        var on = j == i % n;
        return <button key={x.key} type="button" aria-label={"Show " + x.label} aria-current={on ? "true" : undefined}
          onClick={function(e){ e.stopPropagation(); setI(j); setPaused(true); }}
          style={{width:on ? 14 : 7,height:7,borderRadius:4,border:"none",padding:0,cursor:"pointer",background:on ? c.blue : c.border,transition:"width 0.2s"}}/>;
      })}
    </span>
  ) : null;
  if(props.slim) return (
    <div data-testid="home-candle-card" data-slim="1" data-index={k.key} data-paused={paused ? "1" : "0"} role="group" aria-label="Candle Psychology"
      onClick={function(){ setPaused(function(p){ return !p; }); }} title={paused ? "Tap to start turning again" : "Tap to stop on this one"}
      style={Object.assign(slimStyle(c), { cursor:"pointer", userSelect:"none" })}>
      <SlimShell c={c} title="Candle Psychology" lineId="home-candle-line"
        head={[<CandleSvg key="s" k={k} c={c} h={20}/>, <span key="l" data-testid="home-candle-label" style={{fontSize:12.5,fontWeight:800,color:c.text1}}>{k.label}</span>,
          <span key="n" data-testid="home-candle-name" style={{fontSize:15,fontWeight:900,color:col,overflow:"hidden",textOverflow:"ellipsis"}}>{k.name}</span>]}
        right={dots}
        line={k.line + " \u2022 Open " + Math.round(k.o).toLocaleString("en-IN") + " \u2022 Now " + Math.round(k.c).toLocaleString("en-IN")}/>
    </div>
  );
  return (
    <div className={CARD_CLASS} data-testid="home-candle-card" data-index={k.key} data-paused={paused ? "1" : "0"} {...tapProps(props.go, "Candle Psychology")}
      style={Object.assign(cardStyle(c, wide), REL, { userSelect:"none" })}>
      <CardArrow c={c}/>
      <span style={{display:"flex",alignItems:"baseline",gap:8,paddingRight:18}}>
        <span data-testid="home-candle-open" style={{minWidth:0}}><Caption c={c} text="Candle Psychology" noArrow={true}/></span>
        {paused ? <span data-testid="home-candle-paused" style={{fontSize:11,fontWeight:700,color:c.text3,whiteSpace:"nowrap",marginLeft:"auto"}}>Paused</span> : null}
      </span>
      <span style={{display:"flex",gap:10,alignItems:"center",marginTop:3,minWidth:0}}>
        <CandleSvg k={k} c={c} h={wide ? 60 : 56}/>
        <span style={{display:"block",minWidth:0,flex:1}}>
          <span data-testid="home-candle-label" style={{display:"block",fontSize:wide ? 13 : 12.5,fontWeight:800,color:c.text1}}>{k.label} <span style={{fontSize:11.5,fontWeight:700,color:c.text3}}>{props.when} {"\u2022"} Open {Math.round(k.o).toLocaleString("en-IN")} {"\u2022"} Now {Math.round(k.c).toLocaleString("en-IN")}</span></span>
          <span data-testid="home-candle-name" style={Object.assign({display:"block"}, big(c, col, wide), { fontSize:wide ? 24 : 21 })}>{k.name}</span>
          <span data-testid="home-candle-line" style={small(c, null, wide)}>{k.line}</span>
        </span>
      </span>
      <span style={small(c, c.text3, wide)}>{k.stats}</span>
      {wide ? <span style={small(c, c.text3, wide)}>{k.rangeText}</span> : null}
      {dots}
    </div>
  );
}

// Expiry Countdown: the time left big ("1d 3h"), then the day and the next expiry small.
export function ExpiryCard(props){
  var c = props.c, ex = props.ex, wide = props.wide;
  var m = /:\s*(.+?)\s+left$/.exec(ex.text || "");
  var left = m ? m[1] : ex.text;
  return (
    <button type="button" data-testid="home-expiry-card" onClick={props.go} title={props.title} style={cardStyle(c, wide)}>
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

// ---------------------------------------------------------------------------------------------
// Dec 29 (his final laptop Home): four big cards in a 2 x 2 grid, each stretched to the screen
// height and filled with its own matter. Same data, colours and names as the cards above.
// Each tall card fills its grid cell (height 100%) and spreads its rows over that height.
function tallStyle(c){ return Object.assign({}, shell(c, true), { height:"100%", padding:"10px 14px", gap:0, overflow:"hidden" }, REL); }
function tallBig(c, col){ return { fontSize:38, fontWeight:900, lineHeight:1.05, color:col || c.text1, fontVariantNumeric:"tabular-nums", letterSpacing:-0.6 }; }
function TallHead(props){
  var c = props.c;
  return (
    <span style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",gap:8,minWidth:0,paddingRight:20}}>
      <span data-testid={props.testid} style={{minWidth:0}}><Caption c={c} text={props.title} noArrow={true}/></span>
      {props.right ? <span style={{flex:"0 0 auto",fontSize:11.5,fontWeight:700,color:c.text3,whiteSpace:"nowrap"}}>{props.right}</span> : null}
    </span>
  );
}
function fmtSigned(v, d){ return (v > 0 ? "+" : "") + v.toFixed(d); }
var MOOD_GOOD = { vixEasing:1, vixCalm:1, fiiBuy:1, bankStrong:1, trendUp:1 };
var MOOD_BAD = { vixRising:1, vixHigh:1, fiiSell:1, bankWeak:1, trendDown:1 };

// Market Mood: the score big, then one line each for VIX, FII and BANK NIFTY with their real
// numbers, green or red by what they do to the mood (grey when neutral). A line with no data
// is left out.
export function MoodTallCard(props){
  var c = props.c, tx = props.tx, m = props.m, f = props.factors || {};
  var col = m.tone == "down" ? c.down : (m.tone == "up" ? c.up : c.gold);
  var has = function(k){ return m.reasons.indexOf(k) >= 0; };
  var tone = function(keys){ for(var i = 0; i < keys.length; i++){ if(has(keys[i])) return MOOD_GOOD[keys[i]] ? c.up : (MOOD_BAD[keys[i]] ? c.down : c.text2); } return null; };
  var word = function(keys){ for(var i = 0; i < keys.length; i++){ if(has(keys[i])) return tx[keys[i]]; } return null; };
  var rows = [];
  if(f.vix){
    var vt = tone(["vixEasing", "vixRising", "vixCalm", "vixHigh"]);
    rows.push({ k:"vix", name:"VIX", val:f.vix.ltp.toFixed(2) + (typeof f.vix.chgPct == "number" ? " (" + fmtSigned(f.vix.chgPct, 2) + "%)" : ""),
      col:vt || c.text2, note:word(["vixEasing", "vixRising", "vixCalm", "vixHigh"]) || "VIX steady" });
  }
  if(f.fii){
    var ft = tone(["fiiBuy", "fiiSell", "fiiFlat"]);
    rows.push({ k:"fii", name:"FII", val:"\u20b9" + (f.fii.net > 0 ? "+" : "") + Math.round(f.fii.net).toLocaleString("en-IN") + " Cr" + (f.fii.date ? " (" + f.fii.date + ")" : ""),
      col:ft || (f.fii.net > 0 ? c.up : (f.fii.net < 0 ? c.down : c.text2)), note:word(["fiiBuy", "fiiSell", "fiiFlat"]) || (f.fii.net >= 0 ? tx.fiiBuy : tx.fiiSell) });
  }
  if(f.bank && typeof f.bank.chgPct == "number"){
    var bt = tone(["bankStrong", "bankWeak"]);
    rows.push({ k:"bank", name:"BANKNIFTY", val:fmtSigned(f.bank.chgPct, 2) + "%",
      col:bt || (f.bank.chgPct > 0 ? c.up : (f.bank.chgPct < 0 ? c.down : c.text2)), note:word(["bankStrong", "bankWeak"]) || (f.bank.chgPct >= 0 ? "BANKNIFTY up" : "BANKNIFTY down") });
  }
  return (
    <div className={CARD_CLASS} {...tapProps(props.go, tx.moodTitle)} data-testid="home-mood-card" data-tall="1" style={tallStyle(c)}>
      <CardArrow c={c}/>
      <TallHead c={c} title={tx.moodTitle} testid="home-mood-open" go={props.go}/>
      <span style={{display:"flex",alignItems:"baseline",gap:10,marginTop:4}}>
        <span style={tallBig(c, col)}>{m.score}<span style={{fontSize:16,fontWeight:800,color:c.text3}}>/100</span></span>
        <span data-testid="home-mood-word" style={{fontSize:18,fontWeight:800,color:col}}>{tx[m.wordKey]}</span>
      </span>
      <Bar c={c} wide={true}><span style={{position:"absolute",left:0,top:0,bottom:0,width:m.score + "%",background:col,borderRadius:3}}/></Bar>
      <span data-testid="home-mood-reasons" style={{display:"flex",flexDirection:"column",justifyContent:"space-evenly",flex:"1 1 auto",minHeight:0,marginTop:6}}>
        {rows.map(function(r){
          return (
            <span key={r.k} data-testid="home-mood-reason" data-tone={r.col == c.up ? "up" : (r.col == c.down ? "down" : "flat")}
              style={{display:"grid",gridTemplateColumns:"10px 92px minmax(0,1fr)",alignItems:"baseline",gap:8,fontSize:13.5,fontVariantNumeric:"tabular-nums",padding:"3px 0",borderTop:"1px solid " + c.border}}>
              <span aria-hidden="true" style={{width:8,height:8,borderRadius:4,background:r.col,alignSelf:"center"}}/>
              <b style={{color:c.text1}}>{r.name}</b>
              <span style={{minWidth:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}><span style={{color:r.col,fontWeight:800}}>{r.val}</span> <span style={{color:c.text2,fontWeight:600}}>{r.note}</span></span>
            </span>
          );
        })}
      </span>
    </div>
  );
}

// Range Intelligence: support on the left, resistance on the right, a bar with the price on it,
// and the points to each side under the bar.
export function RangeTallCard(props){
  var c = props.c, tx = props.tx, r = props.r;
  var head = { in_range:tx.inRange, near_res:tx.nearRes, near_sup:tx.nearSup, above_high:tx.aboveHigh, below_low:tx.belowLow }[r.state];
  var headCol = r.state == "above_high" ? c.up : (r.state == "below_low" ? c.down : c.text2);
  var lo = r.sup != null ? { name:tx.sup, v:r.sup } : { name:tx.low3m, v:r.low3m };
  var hi = r.res != null ? { name:tx.res, v:r.res } : { name:tx.high3m, v:r.high3m };
  var pct = Math.max(0, Math.min(100, r.pos));
  var tag = "clamp(0px, calc(" + pct + "% - 34px), calc(100% - 68px))";
  var level = function(side, x, pts, col){
    return (
      <span data-testid={"home-range-" + side} style={{display:"flex",flexDirection:"column",alignItems:side == "sup" ? "flex-start" : "flex-end",minWidth:0}}>
        <span style={{fontSize:12,fontWeight:700,color:c.text3}}>{x.name}</span>
        <span style={{fontSize:20,fontWeight:900,color:c.text1,fontVariantNumeric:"tabular-nums"}}>{fmtLevel(x.v)}</span>
        {pts != null ? <span style={{fontSize:13,fontWeight:800,color:col,fontVariantNumeric:"tabular-nums"}}>{pts} pts {tx.away}</span> : null}
      </span>
    );
  };
  return (
    <div className={CARD_CLASS} {...tapProps(props.go, tx.rangeTitle)} data-testid="home-range-card" data-tall="1" style={tallStyle(c)}>
      <CardArrow c={c}/>
      <TallHead c={c} title={tx.rangeTitle} testid="home-range-open" go={props.go}/>
      <span style={{fontSize:13.5,fontWeight:800,color:headCol,marginTop:2}}>{head}</span>
      <span style={{display:"flex",flexDirection:"column",justifyContent:"center",flex:"1 1 auto",minHeight:0,gap:4}}>
        <span style={{position:"relative",display:"block",height:20}}>
          <span data-testid="home-range-now" style={{position:"absolute",left:tag,width:68,textAlign:"center",fontSize:13,fontWeight:900,color:c.blue,fontVariantNumeric:"tabular-nums"}}>{fmtLevel(r.ltp)}</span>
        </span>
        <span aria-hidden="true" style={{position:"relative",display:"block",height:10,borderRadius:5,background:c.border}}>
          <span data-testid="home-range-dot" data-pos={r.pos} style={{position:"absolute",top:-4,left:"clamp(0px, calc(" + pct + "% - 9px), calc(100% - 18px))",width:18,height:18,borderRadius:9,background:c.blue,border:"3px solid " + c.card,boxSizing:"border-box"}}/>
        </span>
        <span style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginTop:4}}>
          {level("sup", lo, r.sup != null ? r.supPts : null, c.text1)}
          {level("res", hi, r.res != null ? r.resPts : null, c.text1)}
        </span>
      </span>
      <span style={{fontSize:11.5,fontWeight:600,color:c.text3,fontVariantNumeric:"tabular-nums"}}>{tx.low3m} {fmtLevel(r.low3m)} {"\u2022"} {tx.high3m} {fmtLevel(r.high3m)}</span>
    </div>
  );
}

// Candle Psychology: NIFTY, BANK NIFTY and SENSEX all at once, one row each - the candle, the
// index, the candle's name and its one line. No turning, no dots.
export function CandleTallCard(props){
  var c = props.c, list = props.list || [];
  return (
    <div className={CARD_CLASS} {...tapProps(props.go, "Candle Psychology")} data-testid="home-candle-card" data-tall="1" style={tallStyle(c)}>
      <CardArrow c={c}/>
      <TallHead c={c} title="Candle Psychology" testid="home-candle-open" go={props.go} right={props.when}/>
      <span style={{display:"flex",flexDirection:"column",justifyContent:"space-evenly",flex:"1 1 auto",minHeight:0}}>
        {list.map(function(k, i){
          var col = k.green ? c.up : c.down;
          return (
            <span key={k.key} data-testid="home-candle-row" data-index={k.key}
              style={{display:"flex",alignItems:"center",gap:10,padding:"4px 0",borderTop:i ? "1px solid " + c.border : "none",minWidth:0}}>
              <CandleSvg k={k} c={c} h={38}/>
              <span style={{display:"block",minWidth:0,flex:1}}>
                <span style={{display:"flex",alignItems:"baseline",gap:8,minWidth:0}}>
                  <b data-testid="home-candle-label" style={{fontSize:12.5,color:c.text1,flex:"0 0 auto"}}>{k.label}</b>
                  <span data-testid="home-candle-name" style={{fontSize:15.5,fontWeight:900,color:col,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{k.name}</span>
                </span>
                <span data-testid="home-candle-line" style={{display:"block",fontSize:12.5,fontWeight:600,color:c.text2,lineHeight:1.3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{k.line}</span>
              </span>
            </span>
          );
        })}
      </span>
    </div>
  );
}

// Breakouts / Breakdowns: the counts on top, then the top 5 with their % - each row opens that
// stock's page. A breakdown is never called a breakout.
export function BreakoutsTallCard(props){
  var c = props.c;
  var items = (props.items || []).filter(function(b){ return b.kind == "up" || b.kind == "down"; });
  var today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  var date = (items[0] && items[0].date) || (props.info && props.info.date) || null;
  var h = brkHead(items, date, today);
  var when = h.text.slice(h.text.lastIndexOf(" on ") > 0 ? h.text.lastIndexOf(" on ") + 1 : h.text.lastIndexOf(" ") + 1);
  var rows = items.slice(0, 5);
  var count = function(n, word, col){
    return <span style={{display:"inline-flex",alignItems:"baseline",gap:5}}><span style={tallBig(c, n ? col : c.text1)}>{n}</span><span style={{fontSize:13,fontWeight:700,color:c.text2}}>{word}</span></span>;
  };
  return (
    <div className={CARD_CLASS} {...tapProps(props.go, "Breakouts / Breakdowns")} data-testid="home-breakouts-card" data-tall="1" data-empty={items.length ? "0" : "1"} style={tallStyle(c)}>
      <CardArrow c={c}/>
      <TallHead c={c} title="Breakouts / Breakdowns" testid="home-breakouts-open" go={props.go} right={when}/>
      <span data-testid="home-breakouts-head" style={{display:"flex",alignItems:"baseline",gap:16,marginTop:2}}>
        {count(h.up, h.up == 1 ? "breakout" : "breakouts", c.up)}
        {count(h.down, h.down == 1 ? "breakdown" : "breakdowns", c.down)}
      </span>
      <span style={{display:"flex",flexDirection:"column",justifyContent:rows.length ? "space-evenly" : "center",flex:"1 1 auto",minHeight:0,marginTop:4}}>
        {rows.map(function(b){
          var p = typeof b.chgPct == "number" && isFinite(b.chgPct) ? b.chgPct : null;
          var col = p > 0 ? c.up : (p < 0 ? c.down : c.text2);
          return (
            <button key={b.sym} type="button" data-testid="home-brk-row" onClick={function(e){ e.stopPropagation(); if(props.onStock) props.onStock({ sym:b.sym }); }} title={"Open " + b.sym}
              style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) auto 64px",gap:10,alignItems:"baseline",padding:"3px 0",border:"none",borderTop:"1px solid " + c.border,background:"none",cursor:"pointer",fontFamily:"inherit",textAlign:"left",fontSize:14,fontVariantNumeric:"tabular-nums",color:c.text1}}>
              <b style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{b.sym}</b>
              <span style={{fontSize:11.5,fontWeight:700,color:b.kind == "up" ? c.up : c.down}}>{b.kind == "up" ? "Breakout" : "Breakdown"}</span>
              <span style={{fontWeight:800,color:col,textAlign:"right"}}>{pctText(p)}</span>
            </button>
          );
        })}
        {!rows.length && props.info ? <span style={{fontSize:13,fontWeight:600,color:c.text2}}>{props.info.checked} stocks checked against their 15-day high and low</span> : null}
      </span>
    </div>
  );
}
