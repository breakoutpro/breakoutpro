import { useState } from "react";
import { useSmartWatch, addSmart, removeSmart } from "../../hooks/useSmartWatch";
import { loadBotSettings, saveBotSettings, useBotLog, requestBotNotifications } from "../../hooks/useMarketBackgroundRun";
import { BOT_TIMEFRAMES } from "../../alerts/candleBot";
import { CPR_NARROW_PCT } from "../../utils/cprLevels";
import { symbolLabel } from "../../market/chartDatafeed";

// BreakoutPro - screens/scalper/ScalperSide.jsx
// Right-hand panel of Scalper Mode (under the chart on phones):
//   1. Candle pattern alerts for the open symbol (stock, index or option premium) on the
//      timeframes the trader picks, e.g. "NIFTY 25600 CE 5-minute Bullish Engulfing formed".
//      Uses the app's one alert bot (hooks/useMarketBackgroundRun.js) and its Smart Watchlist,
//      so there is no second alert system. Free plan: 2 symbols; Pro: more.
//   2. Prior-day CPR and levels, and where price stands (data only).
// props: c, sym ({ key, label, index }), levels ({ prevDate, cpr, prevHigh, prevLow, prevClose, ltp, ema9, ema21, rsi14 } or null),
//        loading, isPrem
// Rules: no backtick, no triple-equals, ASCII only.

var IDX = ["NIFTY", "BANKNIFTY"];

function fmt(v, d){
  if(v == null || !isFinite(Number(v))) return "--";
  return Number(v).toLocaleString("en-IN", { minimumFractionDigits:d, maximumFractionDigits:d });
}
function istTime(ms){
  var d = new Date(ms + 19800000);
  var h = d.getUTCHours(), m = d.getUTCMinutes();
  return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
}

export default function ScalperSide(p){
  var c = p.c, sym = p.sym, d = p.levels;
  var smart = useSmartWatch();
  var log = useBotLog();
  var [settings, setSettings] = useState(loadBotSettings);
  var [msg, setMsg] = useState(null);
  var [perm, setPerm] = useState(function(){ try{ return typeof Notification == "undefined" ? "unsupported" : Notification.permission; }catch(e){ return "unsupported"; } });

  var isIdx = IDX.indexOf(sym.key) >= 0;
  var on = isIdx ? !!settings.indices : smart.indexOf(sym.key) >= 0;

  function setS(k, v){ var n = Object.assign({}, settings); n[k] = v; setSettings(n); saveBotSettings(n); }
  function toggleAlert(){
    setMsg(null);
    if(isIdx){ setS("indices", !settings.indices); if(!settings.enabled) setS("enabled", true); return; }
    if(on){ removeSmart(sym.key); return; }
    var r = addSmart(sym.key, p.isPrem);
    if(!r.ok && r.reason == "limit") setMsg("Free plan alerts cover 2 symbols. Remove one, or go Pro for more.");
    else if(!r.ok && r.reason == "bad") setMsg("This symbol cannot be watched.");
    if(r.ok && !settings.enabled) setS("enabled", true);
    if(r.ok && perm == "default") requestBotNotifications().then(setPerm);
  }
  function toggleTf(m){
    var tfs = settings.tfs.indexOf(m) >= 0 ? settings.tfs.filter(function(x){ return x != m; }) : settings.tfs.concat([m]).sort(function(a, b){ return a - b; });
    setS("tfs", tfs);
  }

  var card = { background:c.card, border:"1px solid " + c.border, borderRadius:12, padding:12, marginBottom:10 };
  var label = { fontSize:11, fontWeight:800, color:c.text3, letterSpacing:0.5, marginBottom:8 };
  var chip = function(active){ return { background:active ? c.blueSoft : "none", color:active ? c.blue : c.text2, border:"1px solid " + (active ? c.blue : c.border),
    borderRadius:8, padding:"6px 10px", fontSize:12, fontWeight:800, cursor:"pointer", fontFamily:"inherit", minHeight:34 }; };
  function Cell(q){
    return (
      <div style={{ background:c.bg, border:"1px solid " + c.border, borderRadius:8, padding:"6px 4px", textAlign:"center", minWidth:0 }}>
        <div style={{ fontSize:10, color:c.text3, fontWeight:700 }}>{q.k}</div>
        <div style={{ fontSize:12, fontWeight:800, color:q.col || c.text1, fontVariantNumeric:"tabular-nums", overflow:"hidden", textOverflow:"ellipsis" }}>{fmt(q.v, 1)}</div>
      </div>
    );
  }

  var cpr = d ? d.cpr : null;
  var pos = null;
  if(d && cpr && d.ltp != null) pos = d.ltp > cpr.tc ? { t:"Above CPR", col:c.up } : (d.ltp < cpr.bc ? { t:"Below CPR", col:c.down } : { t:"Inside CPR", col:c.text2 });
  var emaTxt = d && d.ema9 != null && d.ema21 != null ? (d.ema9 >= d.ema21 ? { t:"EMA 9 above EMA 21", col:c.up } : { t:"EMA 9 below EMA 21", col:c.down }) : null;
  var rsiZone = d && d.rsi14 != null ? (d.rsi14 > 70 ? "Overbought zone" : (d.rsi14 < 30 ? "Oversold zone" : "Neutral zone")) : null;
  var mine = log.filter(function(x){ return x && x.sym == sym.key; }).slice(0, 4);
  var recent = mine.length ? mine : log.slice(0, 4);

  return (
    <div data-testid="scalper-side">
      <div style={card} role="region" aria-label="Candle pattern alerts">
        <div style={label}>CANDLE PATTERN ALERTS</div>
        <button onClick={toggleAlert} aria-pressed={on} style={Object.assign(chip(on), { width:"100%", minHeight:44, fontSize:13 })}>
          {on ? "Alerts on for " + sym.label + " (tap to stop)" : "Alert me on " + sym.label + " candle patterns"}
        </button>
        {msg ? <div style={{ fontSize:12, color:c.warn, marginTop:6 }}>{msg}</div> : null}
        <div style={{ fontSize:11, color:c.text3, margin:"10px 0 6px" }}>Timeframes (all your alert symbols)</div>
        <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
          {BOT_TIMEFRAMES.map(function(m){ return <button key={m} onClick={function(){ toggleTf(m); }} aria-pressed={settings.tfs.indexOf(m) >= 0} style={chip(settings.tfs.indexOf(m) >= 0)}>{m} min</button>; })}
        </div>
        <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginTop:8 }}>
          <button onClick={function(){ setS("voice", !settings.voice); }} aria-pressed={!!settings.voice} style={chip(!!settings.voice)}>Voice</button>
          <button onClick={function(){ if(perm == "default") requestBotNotifications().then(setPerm); else setS("push", !settings.push); }} aria-pressed={!!settings.push && perm == "granted"} style={chip(!!settings.push && perm == "granted")}>
            {perm == "default" ? "Allow notifications" : (perm == "denied" ? "Notifications blocked" : "Notifications")}
          </button>
        </div>
        <div style={{ fontSize:11, color:c.text3, marginTop:8, lineHeight:1.5 }}>
          Patterns: Doji, Hammer, Shooting Star, Engulfing, Harami, Morning / Evening Star, plus range breaks, on completed candles. Checks every minute in market hours while Breakout Pro is open and you are logged in. Option premiums use Dhan candles.
        </div>
        {recent.length ? (
          <div style={{ marginTop:8 }}>
            {recent.map(function(a, i){
              return <div key={i} style={{ fontSize:12, color:c.text1, padding:"6px 0", borderTop:"1px solid " + c.border }}>
                <span style={{ color:c.text3, fontVariantNumeric:"tabular-nums" }}>{istTime(a.at)} </span>{a.text || (symbolLabel(a.sym) + " alert")}
              </div>;
            })}
          </div>
        ) : null}
      </div>

      <div style={card}>
        <div style={label}>PRIOR-DAY CPR AND LEVELS{d && d.prevDate ? " (" + d.prevDate + ")" : ""}</div>
        {p.loading ? <div style={{ fontSize:12, color:c.text2 }}>Loading levels...</div> : null}
        {!p.loading && !cpr ? <div style={{ fontSize:12, color:c.text2 }}>Data unavailable right now.</div> : null}
        {cpr ? (
          <div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(5, minmax(0, 1fr))", gap:4 }}>
              <Cell k="S1" v={cpr.s1} col={c.down}/><Cell k="BC" v={cpr.bc}/><Cell k="PIVOT" v={cpr.pivot} col={c.blue}/><Cell k="TC" v={cpr.tc}/><Cell k="R1" v={cpr.r1} col={c.up}/>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(3, minmax(0, 1fr))", gap:4, marginTop:4 }}>
              <Cell k="PREV HIGH" v={d.prevHigh}/><Cell k="PREV LOW" v={d.prevLow}/><Cell k="PREV CLOSE" v={d.prevClose}/>
            </div>
            <div style={{ fontSize:11, color:c.text2, marginTop:6 }}>
              CPR width <b style={{ color:cpr.width < CPR_NARROW_PCT ? "#EAB308" : c.text1 }}>{cpr.width.toFixed(2)}%</b>{cpr.width < CPR_NARROW_PCT ? " - narrow CPR" : ""}
            </div>
          </div>
        ) : null}
        {d ? (
          <div style={{ fontSize:12, lineHeight:1.8, marginTop:8 }}>
            <div style={{ display:"flex", justifyContent:"space-between" }}><span style={{ color:c.text2 }}>Price vs CPR</span><b style={{ color:pos ? pos.col : c.text3 }}>{pos ? pos.t : "--"}</b></div>
            {emaTxt ? <div style={{ display:"flex", justifyContent:"space-between" }}><span style={{ color:c.text2 }}>EMA 9 / 21 (daily)</span><b style={{ color:emaTxt.col }}>{emaTxt.t}</b></div> : null}
            {d.rsi14 != null ? <div style={{ display:"flex", justifyContent:"space-between" }}><span style={{ color:c.text2 }}>RSI 14 (daily)</span><b>{d.rsi14.toFixed(1) + " - " + rsiZone}</b></div> : null}
          </div>
        ) : null}
      </div>
      <div style={{ fontSize:11, color:c.warn, padding:"0 2px 10px" }}>Scalping involves high risk and rapid decisions. Educational tool only, not investment advice.</div>
    </div>
  );
}
