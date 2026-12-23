import { useTheme } from "../../theme/ThemeProvider";
import { rupees, rangeSummary, RANGE_LANGS } from "./rangeLang";
import { NEAR_EDGE_PCT, TIGHT_RANGE_PCT, TREND_MOVE_PCT } from "../../utils/rangeIntel";

// BreakoutPro - screens/range/RangeParts.jsx
// Building blocks of the Range Intelligence stock view (screens/StockRange.jsx). Every value comes
// from /api/market?action=profile (range3m, sector, capCategory); a missing value shows
// "Data unavailable", never a guess. Data words only: past prices, not a buy or sell call.
// Rules: no backtick, no triple-equals, ASCII only.

export var UNAVAILABLE = "Data unavailable";

function isNum(v){ return typeof v == "number" && isFinite(v); }
export function rs(v){ var t = rupees(v); return t == null ? null : "\u20b9" + t; }

export function Card(props){
  var c = useTheme().c;
  return (
    <div style={{ background:c.card, border:"1px solid " + c.border, borderRadius:14, padding:"14px", marginBottom:12 }}>
      {props.title ? <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:8, marginBottom:10 }}>
        <div style={{ fontSize:13, fontWeight:900, color:c.text1, letterSpacing:0.3 }}>{props.title}</div>
        {props.right || null}
      </div> : null}
      {props.children}
    </div>
  );
}

export function Tag(props){
  var c = useTheme().c;
  var col = props.color || c.text2;
  return <span style={{ display:"inline-block", fontSize:11, fontWeight:800, color:col, border:"1px solid " + col + "66", background:col + "14", borderRadius:20, padding:"3px 10px", whiteSpace:"nowrap", maxWidth:"100%", overflow:"hidden", textOverflow:"ellipsis" }}>{props.children}</span>;
}

export function CapTag(props){
  var c = useTheme().c;
  var col = props.cap == "Large Cap" ? c.blue : (props.cap == "Mid Cap" ? "#D4AF37" : (props.cap == "Small Cap" ? "#A855F7" : c.text3));
  return <Tag color={col}>{props.cap || "Cap: " + UNAVAILABLE}</Tag>;
}

// "Sector: Nifty Pharma" (NSE sector index), else Yahoo's sector, plus the industry when known.
export function SectorTags(props){
  var c = useTheme().c;
  var s = props.sector;
  if(!s) return <Tag color={c.text3}>Sector: {UNAVAILABLE}</Tag>;
  var out = [];
  if(s.indexes && s.indexes.length) s.indexes.slice(0, 2).forEach(function(n){ out.push(<Tag key={n} color={c.blue}>Sector: {n}</Tag>); });
  else if(s.sector) out.push(<Tag key="ys" color={c.blue}>Sector: {s.sector}</Tag>);
  if(s.industry) out.push(<Tag key="ind" color={c.text2}>Industry: {s.industry}</Tag>);
  return <span style={{ display:"flex", gap:6, flexWrap:"wrap" }}>{out}</span>;
}

export function statusColor(st, c){
  if(!st) return c.text3;
  if(st.key == "near_breakout") return "#D4AF37";
  if(st.key == "trending") return st.dir == "down" ? c.down : c.up;
  if(st.key == "tight") return c.blue;
  return c.text2;
}

function statusDetail(r){
  var st = r.status || {};
  if(st.key == "near_breakout") return st.edge == "low" ? r.distLowPct + "% above the 3-month low" : r.distHighPct + "% below the 3-month high";
  if(st.key == "trending") return (st.dir == "down" ? "Down " : "Up ") + Math.abs(r.chg3m) + "% over 3 months";
  if(st.key == "tight") return "Whole 3-month range is " + r.rangePct + "%";
  return "Moving inside a " + r.rangePct + "% range";
}

function Stat(props){
  var c = useTheme().c;
  return (
    <div style={{ background:c.bg, border:"1px solid " + c.border, borderRadius:10, padding:"9px 10px", minWidth:0 }}>
      <div style={{ fontSize:10, color:c.text3, fontWeight:800, letterSpacing:0.5 }}>{props.label}</div>
      <div style={{ fontSize:15, fontWeight:900, color:props.color || c.text1, marginTop:3 }}>{props.value || UNAVAILABLE}</div>
      {props.sub ? <div style={{ fontSize:10, color:c.text2, marginTop:2 }}>{props.sub}</div> : null}
    </div>
  );
}

// 3-month box: high / low / range %, a bar with the price marker and the key levels, and the status badge.
export function RangeBox(props){
  var c = useTheme().c;
  var r = props.range;
  if(props.loading) return <div style={{ fontSize:12, color:c.text2 }}>Reading 3 months of daily candles...</div>;
  if(!r || !r.ok) return <div style={{ fontSize:12, color:c.text3 }}>{UNAVAILABLE}: not enough daily candles for the last 3 months.</div>;
  var span = r.high - r.low;
  function at(v){ return Math.max(0, Math.min(100, ((v - r.low) / span) * 100)); }
  var marks = [];
  (r.resistance || []).slice(0, 1).forEach(function(x){ marks.push({ p:at(x.level), col:c.down }); });
  (r.support || []).slice(0, 1).forEach(function(x){ marks.push({ p:at(x.level), col:c.up }); });
  var sc = statusColor(r.status, c);
  return (
    <div>
      <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap", marginBottom:10 }}>
        <span style={{ fontSize:12, fontWeight:900, color:sc, border:"1px solid " + sc, background:sc + "1f", borderRadius:20, padding:"4px 12px" }}>{r.statusLabel || UNAVAILABLE}</span>
        <span style={{ fontSize:11, color:c.text2 }}>{statusDetail(r)}</span>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8 }}>
        <Stat label="3M HIGH" value={rs(r.high)} sub={r.highOn}/>
        <Stat label="3M LOW" value={rs(r.low)} sub={r.lowOn}/>
        <Stat label="TOTAL RANGE" value={isNum(r.rangePct) ? r.rangePct + "%" : null} sub={r.sessions + " sessions"}/>
      </div>
      <div style={{ position:"relative", height:14, margin:"18px 4px 6px", borderRadius:8, background:c.bg, border:"1px solid " + c.border }}>
        <div style={{ position:"absolute", left:0, top:0, bottom:0, width:r.posPct + "%", borderRadius:8, background:c.blue + "33" }}/>
        {marks.map(function(m, i){ return <div key={i} style={{ position:"absolute", left:"calc(" + m.p + "% - 1px)", top:-3, bottom:-3, width:2, background:m.col }}/>; })}
        <div aria-label={"Price at " + r.posPct + "% of the 3-month range"} style={{ position:"absolute", left:"calc(" + Math.max(0, Math.min(100, r.posPct)) + "% - 8px)", top:-3, width:16, height:16, borderRadius:16, background:c.blue, border:"2px solid " + c.card, boxSizing:"border-box" }}/>
      </div>
      <div style={{ display:"flex", justifyContent:"space-between", fontSize:10, color:c.text2 }}>
        <span>Low {rs(r.low)}</span><span style={{ color:c.text1, fontWeight:800 }}>Price {rs(r.ltp)} &bull; {r.posPct}% of range</span><span>High {rs(r.high)}</span>
      </div>
      <div style={{ fontSize:10, color:c.text3, marginTop:8, lineHeight:1.5 }}>{r.basis}, {r.from} to {r.to}. Near Breakout = within {NEAR_EDGE_PCT}% of the 3M high or low. Tight = whole range {TIGHT_RANGE_PCT}% or less. Trending = moved {TREND_MOVE_PCT}%+ and most of the range in one direction.</div>
    </div>
  );
}

function LevelRow(props){
  var c = useTheme().c;
  var x = props.x, res = props.kind == "res";
  var col = res ? c.down : c.up;
  var tag = res ? (props.first ? "Major Resistance" : "Resistance") : (props.first ? "Strong Support" : "Support");
  return (
    <div style={{ display:"flex", alignItems:"center", gap:10, padding:"10px", borderRadius:10, marginBottom:6, background:col + "12", border:"1px solid " + col + "44" }}>
      <div style={{ width:4, alignSelf:"stretch", borderRadius:4, background:col }}/>
      <div style={{ flex:1, minWidth:0 }}>
        <div style={{ fontSize:14, fontWeight:900, color:c.text1 }}>{res ? "Rejected " : "Bounced "}{x.count} times near {rs(x.level)} <span style={{ color:col }}>({tag})</span></div>
        <div style={{ fontSize:10, color:c.text2, marginTop:2 }}>Zone {rs(x.low)} to {rs(x.high)}{x.lastOn ? " \u2022 last touch " + x.lastOn : ""}</div>
      </div>
      <div style={{ fontSize:12, fontWeight:900, color:col, whiteSpace:"nowrap" }}>{x.distPct > 0 ? "+" : ""}{x.distPct}%</div>
    </div>
  );
}

// Rejection and bounce counts from the last 3 months of daily candles.
export function LevelCounter(props){
  var c = useTheme().c;
  var r = props.range;
  if(props.loading) return <div style={{ fontSize:12, color:c.text2 }}>Counting touches...</div>;
  if(!r || !r.ok) return <div style={{ fontSize:12, color:c.text3 }}>{UNAVAILABLE}: not enough daily candles for the last 3 months.</div>;
  return (
    <div>
      {(r.resistance || []).length ? r.resistance.map(function(x, i){ return <LevelRow key={"r" + i} x={x} kind="res" first={i == 0}/>; })
        : <div style={{ fontSize:12, color:c.text3, marginBottom:8 }}>No resistance above the price was tested more than once in 3 months.</div>}
      {(r.support || []).length ? r.support.map(function(x, i){ return <LevelRow key={"s" + i} x={x} kind="sup" first={i == 0}/>; })
        : <div style={{ fontSize:12, color:c.text3 }}>No support below the price was tested more than once in 3 months.</div>}
      <div style={{ fontSize:10, color:c.text3, marginTop:8, lineHeight:1.5 }}>Rejected = the day&#39;s high reached the zone and the candle closed below it. Bounced = the day&#39;s low reached the zone and the candle closed above it. A new touch counts only after the price has moved clearly away from the zone, so days sitting at the level count once.</div>
    </div>
  );
}

// Plain-language summary with the one-tap language selector.
export function SummaryCard(props){
  var c = useTheme().c;
  var lines = rangeSummary(props.range, props.sym, props.lang);
  var pills = (
    <span role="group" aria-label="Summary language" style={{ display:"inline-flex", border:"1px solid " + c.border, borderRadius:16, overflow:"hidden" }}>
      {RANGE_LANGS.map(function(l){
        var on = props.lang == l.code;
        return <button key={l.code} aria-pressed={on} onClick={function(){ props.onLang(l.code); }}
          style={{ background:on ? c.blue : "none", color:on ? "#FFFFFF" : c.text2, border:"none", padding:"5px 10px", fontSize:12, fontWeight:on ? 800 : 600, cursor:"pointer", fontFamily:"inherit" }}>{l.label}</button>;
      })}
    </span>
  );
  return (
    <Card title="Range Summary" right={pills}>
      {props.loading ? <div style={{ fontSize:12, color:c.text2 }}>Loading...</div> : null}
      {!props.loading && !lines.length ? <div style={{ fontSize:12, color:c.text3 }}>{UNAVAILABLE}: not enough daily candles for the last 3 months.</div> : null}
      {lines.map(function(t, i){
        var last = i == lines.length - 1;
        return <div key={i} style={{ fontSize:last ? 11 : 14, lineHeight:1.6, color:last ? c.text3 : c.text1, fontWeight:i == 0 ? 700 : 500, marginBottom:6 }}>{t}</div>;
      })}
    </Card>
  );
}

// Key Technical Levels (Dec 23 audit): the levels a trader checks next to the chart, all from the
// same profile response: 52-week high / low, prior-session floor pivots, 3-month high / low and the
// most tested resistance / support zones. Distance is from the one header price (props.ltp).
export function KeyLevels(props){
  var c = useTheme().c;
  var d = props.data, r = props.range, px = props.ltp;
  if(props.loading) return <div style={{ fontSize:12, color:c.text2 }}>Loading levels...</div>;
  var rows = [];
  function add(label, v, col){ if(isNum(v)) rows.push({ label:label, v:v, col:col }); }
  if(d && d.week52){ add("52W High", d.week52.high, c.text1); add("52W Low", d.week52.low, c.text1); }
  if(r && r.ok){ add("3M High", r.high, c.text1); add("3M Low", r.low, c.text1); }
  if(r && r.resistance && r.resistance[0]) add("Major Resistance", r.resistance[0].level, c.down);
  if(r && r.support && r.support[0]) add("Strong Support", r.support[0].level, c.up);
  if(d && d.pivots){ add("Pivot R1", d.pivots.r1, c.down); add("Pivot P", d.pivots.p, c.text1); add("Pivot S1", d.pivots.s1, c.up); }
  if(!rows.length) return <div style={{ fontSize:12, color:c.text3 }}>{UNAVAILABLE}</div>;
  rows.sort(function(a, b){ return b.v - a.v; });
  return (
    <div>
      <div style={{ display:"grid", gridTemplateColumns:"minmax(0, 1fr) auto auto", columnGap:12, fontSize:12 }}>
        {rows.map(function(x){
          var dist = isNum(px) && px > 0 ? ((x.v - px) / px) * 100 : null;
          return [
            <div key={x.label + "l"} style={{ padding:"6px 0", borderBottom:"1px solid " + c.border2, color:c.text2, fontWeight:700 }}>{x.label}</div>,
            <div key={x.label + "v"} style={{ padding:"6px 0", borderBottom:"1px solid " + c.border2, color:x.col, fontWeight:900, textAlign:"right", fontVariantNumeric:"tabular-nums" }}>{rs(x.v)}</div>,
            <div key={x.label + "d"} style={{ padding:"6px 0", borderBottom:"1px solid " + c.border2, color:c.text3, textAlign:"right", fontVariantNumeric:"tabular-nums" }}>{dist == null ? "" : (dist > 0 ? "+" : "") + dist.toFixed(2) + "%"}</div>
          ];
        })}
      </div>
      <div style={{ fontSize:10, color:c.text3, marginTop:8 }}>% = distance from the current price shown above.{d && d.pivots && d.pivots.basis ? " Pivots: " + d.pivots.basis + "." : ""}</div>
    </div>
  );
}
