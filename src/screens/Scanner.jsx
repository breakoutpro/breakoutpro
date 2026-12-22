import { useState, useMemo } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { t, useLang } from "../i18n/translations";
import { useResponsive } from "../hooks/useResponsive";
import { useLiveScanner } from "../state/liveFeeds";
import { MATRIX_CHIPS, matrixRows, filterMatrix, chipCounts } from "./scannerModel";
import MiniCandles from "../components/MiniCandles";

// BreakoutPro - Scanner.jsx
// ONE-SCREEN "Live Scanner Results": every scanned NIFTY 50 stock in one
// table with colour-coded signal badges (15D BREAKOUT, VOL 3.2x, 20 EMA
// CROSS, RSI > 60, NEAR 52W HIGH ...) and multi-select filter chips for
// the 11 scans that used to be separate tabs (Breakout, Breakdown,
// Volume, Gap Up, Gap Down, EMA Cross, RSI, 52W High, 52W Low, Momentum,
// Uptrend). "Any" keeps stocks with at least one selected signal, "All"
// only stocks with every selected signal.
// DATA: the shared live scanner store (/api/scanner-data, daily Yahoo
// candles, delayed) - the same fetch Home uses, so prices and % change
// match Home exactly. No demo stocks, no simulated indicators.
// Free plan shows the first 5 results; subscribers see every stock (Dec 18).
// Dec 22: each row shows a mini chart of the last 5 daily candles and the latest
// candle's pattern tag (src/utils/miniPattern.js, computed on the server).
// Tapping a stock opens Range Intelligence (props.onStock). Full width on
// laptop/desktop, cards on phones. Analysis only, no order buttons.
// Rules: no backtick, no triple-equals, ASCII only.

function fmt(v, d){ return typeof v == "number" && isFinite(v) ? v.toLocaleString("en-IN", { minimumFractionDigits:d, maximumFractionDigits:d }) : "--"; }
function clock(ms){
  if(!ms) return "";
  try{ return new Date(ms).toLocaleTimeString("en-IN", { hour:"2-digit", minute:"2-digit", timeZone:"Asia/Kolkata" }) + " IST"; }catch(e){ return ""; }
}

function Badge(p){
  var c = useTheme().c;
  var col = p.tone == "up" ? c.up : (p.tone == "down" ? c.down : c.warn);
  return <span style={{ fontSize:10, fontWeight:800, color:col, border:"1px solid " + col, borderRadius:4, padding:"1px 5px", whiteSpace:"nowrap", letterSpacing:0.2 }}>{p.label}</span>;
}

export default function ScannerScreen(props){
  useLang();
  var c = useTheme().c;
  var mobile = useResponsive().isMobile;
  var scan = useLiveScanner();
  var [sel, setSel] = useState([]);
  var [mode, setMode] = useState("any");
  var [more, setMore] = useState({});
  // At most 4 tags on a card; "+N" shows the rest inside the same card (Dec 18).
  function tags(r){
    if(!r.signals.length) return <span style={{ fontSize:10, color:c.text3 }}>No filter match</span>;
    var all = !!more[r.sym], shown = all ? r.signals : r.signals.slice(0, 4), rest = r.signals.length - 4;
    var out = shown.map(function(s, i){ return <Badge key={i} label={s.label} tone={s.tone}/>; });
    if(rest > 0) out.push(<button key="more" aria-expanded={all} onClick={function(e){ e.stopPropagation(); var n = Object.assign({}, more); n[r.sym] = !all; setMore(n); }}
      style={{ fontSize:10, fontWeight:800, color:c.text2, background:"none", border:"1px dashed " + c.border, borderRadius:4, padding:"1px 6px", cursor:"pointer", fontFamily:"inherit" }}>{all ? "Less" : "+" + rest + " more"}</button>);
    return out;
  }

  // Dec 22 (speed): the 50-stock matrix is rebuilt only when the scan data
  // or the chosen filters change, not on every re-render.
  var all = useMemo(function(){ return matrixRows(scan); }, [scan]);
  var matched = useMemo(function(){ return filterMatrix(all, sel, mode); }, [all, sel, mode]);
  // Free plan: the first 5 results. Subscribers (and admins) see them all.
  var FREE_ROWS = 5;
  var locked = !props.isPrem && matched.length > FREE_ROWS;
  var rows = locked ? matched.slice(0, FREE_ROWS) : matched;
  var counts = useMemo(function(){ return chipCounts(all); }, [all]);
  var asOf = scan.movers && scan.movers[0] ? scan.movers[0].date : null;
  var has = scan.state == "ok";
  function toggle(id){ setSel(sel.indexOf(id) >= 0 ? sel.filter(function(x){ return x != id; }) : sel.concat([id])); }
  function open(sym){ if(props.onStock) props.onStock({ sym:sym }); }
  var cols = "minmax(96px,1fr) 92px 78px 64px 56px 170px minmax(0,3fr)";
  var pill = function(on){ return { background:on ? c.blue : "none", border:"1px solid " + (on ? c.blue : c.border), borderRadius:16, padding:"5px 11px", color:on ? "#FFFFFF" : c.text2, fontSize:12, fontWeight:on ? 800 : 600, cursor:"pointer", fontFamily:"inherit", flexShrink:0, whiteSpace:"nowrap" }; };

  return (
    <div style={{ background:c.bg, minHeight:"100%", paddingBottom:80, fontFamily:"Inter,Arial,sans-serif", color:c.text1, width:"100%", boxSizing:"border-box" }}>
      <div style={{ padding:mobile ? "10px 12px 6px" : "12px 16px 8px", display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
        <span style={{ fontSize:mobile ? 16 : 18, fontWeight:900 }}>Live Scanner Results</span>
        <span style={{ fontSize:10, fontWeight:900, color:c.up, border:"1px solid " + c.up, padding:"2px 7px", borderRadius:5, letterSpacing:0.5 }}>REAL DATA</span>
        <span style={{ fontSize:11, color:c.text3 }}>{has ? (scan.scanned || all.length) + " stocks" : "Stocks"} &bull; daily candles &bull; Market data{asOf ? " \u2022 session " + asOf : ""}{scan.fetchedAt ? " \u2022 updated " + clock(scan.fetchedAt) : ""}{scan.failed && has ? " \u2022 last good data" : ""}</span>
        <button onClick={scan.refresh} style={{ marginLeft:"auto", background:"none", border:"1px solid " + c.border, borderRadius:8, padding:"4px 10px", color:c.text2, fontSize:11, fontWeight:700, cursor:"pointer", fontFamily:"inherit" }}>{scan.state == "loading" ? "Loading..." : "Refresh"}</button>
      </div>

      <div data-testid="scanner-edu-note" style={{ margin:mobile ? "0 12px 8px" : "0 16px 8px", fontSize:11, color:c.warn, border:"1px solid " + c.border, borderRadius:6, padding:"4px 8px", display:"inline-block" }}>Education Only. Filter results from past data, not advice.</div>

      <div style={{ display:"flex", gap:6, overflowX:mobile ? "auto" : "visible", flexWrap:mobile ? "nowrap" : "wrap", padding:mobile ? "0 12px 8px" : "0 16px 8px", WebkitOverflowScrolling:"touch" }}>
        <button onClick={function(){ setSel([]); }} style={pill(sel.length == 0)}>All stocks</button>
        {MATRIX_CHIPS.map(function(ch){
          var on = sel.indexOf(ch.id) >= 0;
          return <button key={ch.id} aria-pressed={on} onClick={function(){ toggle(ch.id); }} style={pill(on)}>{ch.label}{has ? " (" + counts[ch.id] + ")" : ""}</button>;
        })}
        {sel.length > 1 ? (
          <span style={{ display:"inline-flex", border:"1px solid " + c.border, borderRadius:16, overflow:"hidden", flexShrink:0 }}>
            {["any", "all"].map(function(k){
              return <button key={k} onClick={function(){ setMode(k); }} style={{ background:mode == k ? c.card2 || c.card : "none", border:"none", padding:"5px 10px", fontSize:11, fontWeight:800, color:mode == k ? c.text1 : c.text3, cursor:"pointer", fontFamily:"inherit" }}>{k == "any" ? "Match any" : "Match all"}</button>;
            })}
          </span>
        ) : null}
      </div>

      <div style={{ padding:mobile ? "0 12px" : "0 16px" }}>
        <div style={{ fontSize:11, color:c.text2, marginBottom:6 }}>{has ? matched.length + " " + t("sc.found", "found") + (sel.length ? " for " + sel.length + " filter" + (sel.length > 1 ? "s" : "") : "") : ""}</div>

        {scan.state == "loading" && !all.length ? <div style={{ textAlign:"center", padding:"40px 0", fontSize:13, color:c.text2 }}>Scanning real market data...</div> : null}
        {scan.state == "error" ? <div style={{ textAlign:"center", padding:"40px 0" }}>
          <div style={{ fontSize:14, color:c.text2, marginBottom:6 }}>Data unavailable</div>
          <div style={{ fontSize:12, color:c.text3 }}>The scanner feed did not answer. Tap Refresh to try again.</div>
        </div> : null}
        {has && !rows.length ? <div style={{ textAlign:"center", padding:"40px 0" }}>
          <div style={{ fontSize:14, color:c.text2, marginBottom:6 }}>{t("sc.none", "No stocks match this scan right now")}</div>
          <div style={{ fontSize:12, color:c.text3 }}>{sel.length > 1 && mode == "all" ? "Try Match any, or fewer filters" : t("sc.try_other", "Try another scan")}</div>
        </div> : null}

        {rows.length && !mobile ? (
          <div style={{ background:c.card, border:"1px solid " + c.border, borderRadius:8, overflow:"hidden" }}>
            <div style={{ display:"grid", gridTemplateColumns:cols, gap:10, padding:"7px 12px", fontSize:10, fontWeight:800, color:c.text3, borderBottom:"1px solid " + c.border, position:"sticky", top:0, background:c.card }}>
              <span>SYMBOL</span><span style={{ textAlign:"right" }}>LTP</span><span style={{ textAlign:"right" }}>% CHG</span><span style={{ textAlign:"right" }}>VOL x</span><span style={{ textAlign:"right" }}>RSI</span><span>CANDLE</span><span>FILTERS</span>
            </div>
            {rows.map(function(r){
              var up = typeof r.chgPct == "number" && r.chgPct >= 0;
              return (
                <div key={r.sym} role="button" tabIndex={0} onClick={function(){ open(r.sym); }} onKeyDown={function(e){ if(e.key == "Enter") open(r.sym); }}
                  style={{ display:"grid", gridTemplateColumns:cols, gap:10, alignItems:"center", padding:"6px 12px", borderBottom:"1px solid " + c.border, cursor:"pointer", fontSize:12, fontVariantNumeric:"tabular-nums" }}>
                  <span style={{ fontWeight:800 }}>{r.sym}</span>
                  <span style={{ textAlign:"right" }}>{fmt(r.ltp, 2)}</span>
                  <span style={{ textAlign:"right", fontWeight:800, color:typeof r.chgPct == "number" ? (up ? c.up : c.down) : c.text3 }}>{typeof r.chgPct == "number" ? (up ? "+" : "") + r.chgPct.toFixed(2) + "%" : "--"}</span>
                  <span style={{ textAlign:"right", color:r.volRatio >= 1.5 ? c.warn : c.text2 }}>{fmt(r.volRatio, 1)}</span>
                  <span style={{ textAlign:"right", color:c.text2 }}>{fmt(r.rsi14, 0)}</span>
                  <MiniCandles mini={r.mini} tag={r.candleTag}/>
                  <span style={{ display:"flex", gap:4, flexWrap:"wrap", minWidth:0 }}>{tags(r)}</span>
                </div>
              );
            })}
          </div>
        ) : null}

        {rows.length && mobile ? (
          <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
            {rows.map(function(r){
              var up = typeof r.chgPct == "number" && r.chgPct >= 0;
              return (
                <div key={r.sym} onClick={function(){ open(r.sym); }} style={{ background:c.card, border:"1px solid " + c.border, borderRadius:8, padding:"8px 10px", cursor:"pointer" }}>
                  <div style={{ display:"flex", alignItems:"baseline", gap:8, fontVariantNumeric:"tabular-nums" }}>
                    <span style={{ fontSize:13, fontWeight:800, flex:1, minWidth:0, overflowWrap:"anywhere" }}>{r.sym}</span>
                    <span style={{ fontSize:12, fontWeight:700 }}>{fmt(r.ltp, 2)}</span>
                    <span style={{ fontSize:12, fontWeight:800, color:typeof r.chgPct == "number" ? (up ? c.up : c.down) : c.text3, minWidth:58, textAlign:"right" }}>{typeof r.chgPct == "number" ? (up ? "+" : "") + r.chgPct.toFixed(2) + "%" : "--"}</span>
                  </div>
                  <div style={{ display:"flex", alignItems:"center", gap:8, margin:"3px 0 5px", flexWrap:"wrap" }}>
                    <MiniCandles mini={r.mini} tag={r.candleTag}/>
                    <span style={{ fontSize:10, color:c.text3 }}>Vol {fmt(r.volRatio, 1)}x &bull; RSI {fmt(r.rsi14, 0)}</span>
                  </div>
                  <div style={{ display:"flex", gap:4, flexWrap:"wrap" }}>{tags(r)}</div>
                </div>
              );
            })}
          </div>
        ) : null}

        {locked ? (
          <div data-testid="scanner-free-limit" style={{ marginTop:10, background:c.card, border:"1px solid " + c.border, borderRadius:10, padding:"10px 12px", display:"flex", alignItems:"center", gap:10, flexWrap:"wrap" }}>
            <span style={{ fontSize:12.5, color:c.text1, fontWeight:700, flex:1, minWidth:180 }}>Showing 5 of {matched.length} stocks. Subscribe to see all results.</span>
            <button onClick={function(){ if(props.setTab) props.setTab("sub"); }} style={{ background:c.blue, color:"#FFFFFF", border:"none", borderRadius:8, padding:"7px 14px", fontSize:12, fontWeight:800, cursor:"pointer", fontFamily:"inherit" }}>See plans</button>
          </div>
        ) : null}

        <div style={{ fontSize:10, color:c.text3, textAlign:"center", marginTop:14 }}>Tap any stock for Range Intelligence. Candle tag = pattern on the latest daily candle (today&#39;s candle so far while the market is open). Filter results only. The decision is yours.</div>
      </div>
    </div>
  );
}
