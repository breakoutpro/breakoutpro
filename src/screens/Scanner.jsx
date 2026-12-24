import { useState, useMemo } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { t, useLang } from "../i18n/translations";
import { useResponsive } from "../hooks/useResponsive";
import { useLiveScanner } from "../state/liveFeeds";
import { useCustomScan } from "../state/customScan";
import { MATRIX_CHIPS, matrixRows, filterMatrix, chipCounts, topGainers, byGain, TOP_N } from "./scannerModel";
import MiniCandles from "../components/MiniCandles";
import { ScannerProLock, AddStockBox } from "./scanner/ScannerParts";
import QuoteRow from "../components/flat/QuoteRow";
import { changeText, changeDir } from "../market/priceFormat.js";
import { quoteSubtitle } from "../market/sectorOf";
import { useLiveRows } from "../market/useLiveRows";
import { useLiveScan, useLiveCustom } from "../market/useLiveScan";

// BreakoutPro - Scanner.jsx
// "Live Scanner Results" (Dec 23, his ask):
//  - Top 10 only, strictly by % change, highest green gain first (#1 to #10).
//  - Pro only: free and signed-out users get the Pro lock screen, no results.
//  - "+ Add Any Stock": any NSE stock (large, mid or small cap) goes into
//    "My Custom Scan" (state/customScan.js) and is scanned at once.
//  - Clean cards: mini candles + pattern tag, Volume, RSI, at most 2 filter
//    tags. The disclaimer lives only in the app footer.
// DATA: the shared live scanner store (/api/scanner-data, daily candles) for the
// candles, RSI, volume and filters. Dec 24 (his ask: one live price): the price and
// % change (and the tags, market/liveScan.js) come from the ONE live quote store, the same
// number Home and Watchlist show, with "Live 09:42" / "Close 23 Dec" beside it.
// The daily close is used only when the quote store has no price, labelled with its date.
// Custom stocks use /api/scanner-data?symbols=. No demo stocks, no simulated values.
// Tapping a stock opens Range Intelligence (props.onStock). Analysis only.
// Rules: no backtick, no triple-equals, ASCII only.

var MAX_TAGS = 2;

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
  var mobile = useResponsive().isMobile;
  if(!props.isPrem) return <ScannerProLock mobile={mobile} setTab={props.setTab}/>;
  return <LiveScanner {...props} mobile={mobile}/>;
}

function LiveScanner(props){
  var c = useTheme().c;
  var mobile = props.mobile;
  var scan = useLiveScan(useLiveScanner());
  var custom = useCustomScan(true);
  var customLive = useLiveCustom(custom);
  var [view, setView] = useState("top");
  var [sel, setSel] = useState([]);
  var [mode, setMode] = useState("any");
  // At most 2 clean tags per card (Dec 23).
  function tags(r){ return r.signals.slice(0, MAX_TAGS).map(function(s, i){ return <Badge key={i} label={s.label} tone={s.tone}/>; }); }

  // Dec 22 (speed): the 50-stock matrix is rebuilt only when the scan data
  // or the chosen filters change, not on every re-render.
  var all = useLiveRows(useMemo(function(){ return matrixRows(scan); }, [scan]));
  var mine = useLiveRows(useMemo(function(){
    var keep = customLive.movers.filter(function(m){ return custom.list.indexOf(m.sym) >= 0; });
    return matrixRows({ movers:keep, results:customLive.rows });
  }, [customLive, custom.list]));
  var isMine = view == "custom";
  var base = isMine ? mine : all;
  var matched = useMemo(function(){ return filterMatrix(base, sel, mode); }, [base, sel, mode]);
  // Top 10 by % change (highest green first). My Custom Scan shows every added stock in the same order.
  var rows = useMemo(function(){ return isMine ? byGain(matched) : topGainers(matched, TOP_N); }, [matched, isMine]);
  var counts = useMemo(function(){ return chipCounts(base); }, [base]);
  var asOf = scan.movers && scan.movers[0] ? scan.movers[0].date : null;
  var has = isMine ? custom.state == "ok" : scan.state == "ok";
  var noData = custom.list.filter(function(s){ return custom.missing.indexOf(s) >= 0; });
  function toggle(id){ setSel(sel.indexOf(id) >= 0 ? sel.filter(function(x){ return x != id; }) : sel.concat([id])); }
  function open(sym){ if(props.onStock) props.onStock({ sym:sym }); }
  function addStock(sym){ custom.add(sym); setView("custom"); setSel([]); }
  function drop(e, sym){ e.stopPropagation(); custom.remove(sym); }
  var cols = "26px minmax(96px,1fr) 92px 150px 64px 56px 170px minmax(0,2fr)";
  var pill = function(on){ return { background:on ? c.blue : "none", border:"1px solid " + (on ? c.blue : c.border), borderRadius:16, padding:"5px 11px", color:on ? "#FFFFFF" : c.text2, fontSize:12, fontWeight:on ? 800 : 600, cursor:"pointer", fontFamily:"inherit", flexShrink:0, whiteSpace:"nowrap" }; };
  function chg(r){
    // Dec 24 (his ask): one format everywhere: "\u25BC -194.20 (-0.76%)".
    var txt = changeText(r.change, r.chgPct, r.ltp), d = changeDir(r.change, r.chgPct);
    return { color:txt ? (d > 0 ? c.up : (d < 0 ? c.down : c.text2)) : c.text3, text:txt || "--" };
  }
  function x(sym){
    if(!isMine) return null;
    return <button aria-label={"Remove " + sym} onClick={function(e){ drop(e, sym); }} style={{ background:"none", border:"1px solid " + c.border, borderRadius:4, color:c.text3, fontSize:10, fontWeight:800, padding:"0 5px", marginLeft:6, cursor:"pointer", fontFamily:"inherit" }}>&times;</button>;
  }

  return (
    <div style={{ background:c.bg, minHeight:"100%", paddingBottom:80, fontFamily:"Inter,Arial,sans-serif", color:c.text1, width:"100%", boxSizing:"border-box" }}>
      <div style={{ padding:mobile ? "10px 12px 6px" : "12px 16px 8px", display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
        <span style={{ fontSize:mobile ? 16 : 18, fontWeight:900 }}>Live Scanner Results</span>
        <span style={{ fontSize:10, fontWeight:900, color:c.up, border:"1px solid " + c.up, padding:"2px 7px", borderRadius:5, letterSpacing:0.5 }}>REAL DATA</span>
        <span style={{ fontSize:11, color:c.text3 }}>{scan.state == "ok" ? (scan.scanned || all.length) + " stocks" : "Stocks"} &bull; daily candles{asOf ? " \u2022 session " + asOf : ""}{scan.fetchedAt ? " \u2022 updated " + clock(scan.fetchedAt) : ""}{scan.failed && scan.state == "ok" ? " \u2022 last good data" : ""}</span>
        <button onClick={scan.refresh} style={{ marginLeft:"auto", background:"none", border:"1px solid " + c.border, borderRadius:8, padding:"4px 10px", color:c.text2, fontSize:11, fontWeight:700, cursor:"pointer", fontFamily:"inherit" }}>{scan.state == "loading" ? "Loading..." : "Refresh"}</button>
      </div>

      <AddStockBox mobile={mobile} list={custom.list} full={custom.full} onAdd={addStock}/>

      <div style={{ display:"flex", gap:6, overflowX:mobile ? "auto" : "visible", flexWrap:mobile ? "nowrap" : "wrap", padding:mobile ? "0 12px 8px" : "0 16px 8px", WebkitOverflowScrolling:"touch" }}>
        <button onClick={function(){ setView("top"); setSel([]); }} aria-pressed={!isMine} style={pill(!isMine)}>Top 10 Gainers</button>
        <button data-testid="scanner-my-custom" onClick={function(){ setView("custom"); setSel([]); }} aria-pressed={isMine} style={pill(isMine)}>My Custom Scan ({custom.list.length})</button>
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
        <div style={{ fontSize:11, color:c.text2, marginBottom:6 }}>{has ? (isMine ? rows.length + " of " + custom.list.length + " custom stocks" : "Top " + rows.length + " of " + matched.length + " by % change") + (sel.length ? " \u2022 " + sel.length + " filter" + (sel.length > 1 ? "s" : "") : "") : ""}</div>

        {isMine && !custom.list.length ? <div style={{ textAlign:"center", padding:"36px 0", fontSize:13, color:c.text2 }}>Add any NSE stock above to scan it here.</div> : null}
        {!has && (isMine ? custom.state == "loading" : scan.state == "loading" && !all.length) ? <div style={{ textAlign:"center", padding:"40px 0", fontSize:13, color:c.text2 }}>Scanning real market data...</div> : null}
        {(isMine ? custom.state : scan.state) == "error" ? <div style={{ textAlign:"center", padding:"40px 0" }}>
          <div style={{ fontSize:14, color:c.text2, marginBottom:6 }}>Data unavailable</div>
          <div style={{ fontSize:12, color:c.text3 }}>The scanner feed did not answer. Tap Refresh to try again.</div>
        </div> : null}
        {has && !rows.length && (!isMine || mine.length) ? <div style={{ textAlign:"center", padding:"40px 0" }}>
          <div style={{ fontSize:14, color:c.text2, marginBottom:6 }}>{t("sc.none", "No stocks match this scan right now")}</div>
          <div style={{ fontSize:12, color:c.text3 }}>{sel.length > 1 && mode == "all" ? "Try Match any, or fewer filters" : t("sc.try_other", "Try another scan")}</div>
        </div> : null}

        {rows.length && !mobile ? (
          <div data-testid="scanner-flat-table" style={{ borderTop:"1px solid " + c.border }}>
            <div style={{ display:"grid", gridTemplateColumns:cols, gap:10, padding:"8px 12px", fontSize:10.5, fontWeight:800, color:c.text3, borderBottom:"1px solid " + c.border, position:"sticky", top:0, background:c.bg, letterSpacing:0.4 }}>
              <span>#</span><span>SYMBOL</span><span style={{ textAlign:"right" }}>LTP</span><span style={{ textAlign:"right" }}>CHG (%)</span><span style={{ textAlign:"right" }}>VOL x</span><span style={{ textAlign:"right" }}>RSI</span><span>CANDLE</span><span>FILTERS</span>
            </div>
            {rows.map(function(r, i){
              var g = chg(r);
              return (
                <div key={r.sym} role="button" tabIndex={0} onClick={function(){ open(r.sym); }} onKeyDown={function(e){ if(e.key == "Enter") open(r.sym); }}
                  style={{ display:"grid", gridTemplateColumns:cols, gap:10, alignItems:"center", padding:"9px 12px", borderBottom:"1px solid " + (c.border2 || c.border), cursor:"pointer", fontSize:13, fontVariantNumeric:"tabular-nums" }}>
                  <span style={{ color:c.text3, fontWeight:800 }}>{i + 1}</span>
                  <span style={{ fontWeight:800, display:"flex", alignItems:"center" }}>{r.sym}{x(r.sym)}</span>
                  <span style={{ textAlign:"right", lineHeight:1.2 }}>{fmt(r.ltp, 2)}{r.stamp ? <span data-testid="price-stamp" style={{ display:"block", fontSize:10, fontWeight:700, color:r.live ? c.up : c.text3, whiteSpace:"nowrap" }}>{r.stamp}</span> : null}</span>
                  <span style={{ textAlign:"right", fontWeight:800, color:g.color, whiteSpace:"nowrap" }}>{g.text}</span>
                  <span style={{ textAlign:"right", color:r.volRatio >= 1.5 ? c.warn : c.text2 }}>{fmt(r.volRatio, 1)}</span>
                  <span style={{ textAlign:"right", color:c.text2 }}>{fmt(r.rsi14, 0)}</span>
                  <MiniCandles mini={r.mini} tag={r.candleTag}/>
                  <span style={{ display:"flex", gap:4, flexWrap:"wrap", minWidth:0 }}>{tags(r)}</span>
                </div>
              );
            })}
          </div>
        ) : null}

        {/* Dec 24 (his ask, Investing.com look): flat divider-line rows on phones, no card boxes.
            Left: bold symbol, scan time | NSE &bull; sector, then candle + filter words. Right: price and % change. */}
        {rows.length && mobile ? (
          <div data-testid="scanner-flat-list" style={{ borderTop:"1px solid " + c.border, margin:"0 -12px" }}>
            {rows.map(function(r){
              var sub = quoteSubtitle(null, r.sym);
              var words = r.signals.slice(0, MAX_TAGS);
              return (
                <QuoteRow key={r.sym} name={r.sym} time={r.stamp} venue={sub.venue} live={!!r.live}
                  price={r.ltp} change={r.change} pct={r.chgPct} onClick={function(){ open(r.sym); }}
                  extra={
                    <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
                      <MiniCandles mini={r.mini} tag={r.candleTag}/>
                      {words.map(function(w, i){ return <span key={i} style={{ fontSize:11.5, fontWeight:700, color:w.tone == "up" ? c.up : (w.tone == "down" ? c.down : c.warn), whiteSpace:"nowrap" }}>{w.label}</span>; })}
                      {isMine ? x(r.sym) : null}
                    </div>
                  }/>
              );
            })}
          </div>
        ) : null}

        {isMine && noData.length ? (
          <div style={{ marginTop:8, fontSize:11, color:c.text3 }}>
            Data unavailable for {noData.join(", ")}.{" "}
            {noData.map(function(s){ return <button key={s} onClick={function(e){ drop(e, s); }} style={{ background:"none", border:"none", color:c.blue, fontSize:11, fontWeight:700, cursor:"pointer", fontFamily:"inherit", padding:"0 4px" }}>Remove {s}</button>; })}
          </div>
        ) : null}

        <div style={{ fontSize:10, color:c.text3, textAlign:"center", marginTop:14 }}>Tap any stock for Range Intelligence. Candle tag = pattern on the latest daily candle (today&#39;s candle so far while the market is open). Filter results only. The decision is yours.</div>
      </div>
    </div>
  );
}
