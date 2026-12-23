import { useState, useEffect } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useLiveScanner } from "../../state/liveFeeds";
import { SECTOR_KEYS, STATUS_INFO, sortStocks, statusCounts, currentSector, requestSector, pct, price } from "../../state/sectorModel";
import SectorRotation from "./SectorRotation";

// BreakoutPro - screens/sector/SectorView.jsx
// Opens when a sector pill (BANK, IT, AUTO ...) is tapped on Home.
// "Stocks": the sector's main constituent stocks with LTP, % change and breakout status
// (15-session high / low rule, same as the scanner). Tap a stock = Range Intelligence.
// "Rotation": which sectors lead or lag NIFTY (SectorRotation).
// Data: /api/scanner-data?sector=KEY (daily candles, cached 60 s). A stock with no data is left
// out and the header says how many of the list answered. Never a made-up number.
// props: onBack, onStock(sym), initialView ("stocks" | "rotation")
// Rules: no backtick, no triple-equals, ASCII only.

function timeIst(ms){
  if(!ms) return "";
  var d = new Date(Number(ms) + 19800000);
  var h = d.getUTCHours(), m = d.getUTCMinutes();
  return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
}

var cache = {};

function useSectorStocks(key){
  var [st, setSt] = useState(function(){ return cache[key] || { state:"loading", data:null }; });
  useEffect(function(){
    var alive = true;
    setSt(cache[key] || { state:"loading", data:null });
    fetch("/api/scanner-data?sector=" + encodeURIComponent(key))
      .then(function(r){ return r.json(); })
      .then(function(j){
        if(!alive) return;
        var v = j && j.ok && j.stocks && j.stocks.length ? { state:"ok", data:j } : { state:"empty", data:j || null };
        if(v.state == "ok") cache[key] = v;
        setSt(v);
      })
      .catch(function(){ if(alive) setSt(cache[key] || { state:"error", data:null }); });
    return function(){ alive = false; };
  }, [key]);
  return st;
}

export default function SectorView(props){
  var c = useTheme().c;
  var [key, setKey] = useState(currentSector());
  var [view, setView] = useState(props.initialView || "stocks");
  var [sort, setSort] = useState("status");
  var st = useSectorStocks(key);
  var scan = useLiveScanner();
  var d = st.data || {};
  var rows = sortStocks(d.stocks || [], sort);
  var counts = statusCounts(d.stocks || []);
  var idx = d.index || (scan.sectors || []).filter(function(s){ return s.sym == key; })[0] || null;

  function pick(k){ requestSector(k); setKey(k); setView("stocks"); }
  function toneColor(tone){
    if(tone == "up") return c.up;
    if(tone == "down") return c.down;
    if(tone == "up2") return c.up;
    if(tone == "down2") return c.down;
    return c.text2;
  }
  var tab = function(on){ return { flex:1, height:34, background:on ? c.blueSoft : "none", color:on ? c.blue : c.text2, border:"1px solid " + (on ? c.blue : c.border), borderRadius:8, fontSize:12, fontWeight:800, cursor:"pointer", fontFamily:"inherit" }; };

  return (
    <div data-testid="sector-view" style={{ background:c.bg, minHeight:"100%", padding:"12px 12px 90px", boxSizing:"border-box", fontVariantNumeric:"tabular-nums" }}>
      <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:10 }}>
        {props.embedded ? null : <button onClick={props.onBack} aria-label="Back" style={{ width:36, height:36, borderRadius:8, background:c.card2, border:"1px solid " + c.border, color:c.text1, fontSize:16, cursor:"pointer", flexShrink:0 }}>&#8592;</button>}
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ fontSize:16, fontWeight:900, color:c.text1 }}>{view == "rotation" ? "Sector Rotation" : "NIFTY " + key}</div>
          <div style={{ fontSize:11, color:c.text3 }}>
            {view == "rotation" ? "Which sectors lead or lag NIFTY 50" : (idx ? price(idx.ltp) + "  " + pct(idx.chgPct) : "Sector index unavailable")}
          </div>
        </div>
      </div>

      <div style={{ display:"flex", gap:6, marginBottom:10 }}>
        <button onClick={function(){ setView("stocks"); }} style={tab(view == "stocks")}>Stocks</button>
        <button onClick={function(){ setView("rotation"); }} style={tab(view == "rotation")}>Rotation</button>
      </div>

      {view == "rotation" ? <SectorRotation scan={scan} onSector={pick}/> : (
        <div>
          <div style={{ display:"flex", gap:6, overflowX:"auto", paddingBottom:8, scrollbarWidth:"none" }}>
            {SECTOR_KEYS.map(function(k){
              var on = k == key;
              return <button key={k} onClick={function(){ pick(k); }} style={{ flexShrink:0, height:28, padding:"0 12px", borderRadius:14, background:on ? c.blue : c.card, color:on ? "#FFFFFF" : c.text2, border:"1px solid " + (on ? c.blue : c.border), fontSize:11, fontWeight:800, cursor:"pointer", fontFamily:"inherit" }}>{k}</button>;
            })}
          </div>

          {st.state == "ok" ? (
            <div style={{ display:"flex", flexWrap:"wrap", gap:"4px 12px", fontSize:11, color:c.text2, marginBottom:8 }}>
              <span><b style={{ color:c.up }}>{counts.adv}</b> up</span>
              <span><b style={{ color:c.down }}>{counts.dec}</b> down</span>
              <span><b style={{ color:c.up }}>{counts.breakout}</b> breakout</span>
              <span><b style={{ color:c.down }}>{counts.breakdown}</b> breakdown</span>
              <span style={{ color:c.text3 }}>{d.scanned} of {d.universe} stocks{d.generatedAt ? " \u00b7 as of " + timeIst(d.generatedAt) + " IST" : ""}</span>
            </div>
          ) : null}

          <div style={{ display:"flex", gap:6, marginBottom:8 }}>
            {[["status", "Breakouts first"], ["chg", "% change"], ["name", "A-Z"]].map(function(o){
              var on = sort == o[0];
              return <button key={o[0]} onClick={function(){ setSort(o[0]); }} style={{ height:26, padding:"0 10px", borderRadius:6, background:on ? c.blueSoft : "none", color:on ? c.blue : c.text3, border:"1px solid " + (on ? c.blue : c.border), fontSize:11, fontWeight:700, cursor:"pointer", fontFamily:"inherit" }}>{o[1]}</button>;
            })}
          </div>

          <div style={{ background:c.card, border:"1px solid " + c.border, borderRadius:10, overflow:"hidden" }}>
            <div style={{ display:"grid", gridTemplateColumns:"1.4fr 1fr 0.9fr 1.1fr", gap:6, padding:"8px 12px", fontSize:11, fontWeight:800, color:c.text3, borderBottom:"1px solid " + c.border }}>
              <span>STOCK</span><span style={{ textAlign:"right" }}>LTP</span><span style={{ textAlign:"right" }}>CHG</span><span style={{ textAlign:"right" }}>STATUS</span>
            </div>
            {st.state == "loading" ? <div style={{ padding:16, fontSize:12, color:c.text3 }}>Loading {key} stocks...</div> : null}
            {(st.state == "empty" || st.state == "error") && !rows.length ? <div style={{ padding:16, fontSize:12, color:c.text2 }}>Stock data for this sector is unavailable right now. Please try again in a minute.</div> : null}
            {rows.map(function(r, i){
              var info = STATUS_INFO[r.status] || STATUS_INFO.range;
              var col = r.chgPct > 0 ? c.up : (r.chgPct < 0 ? c.down : c.text2);
              return (
                <button key={r.sym} onClick={function(){ if(props.onStock) props.onStock(r.sym); }} title={info.help}
                  style={{ display:"grid", gridTemplateColumns:"1.4fr 1fr 0.9fr 1.1fr", gap:6, alignItems:"center", width:"100%", padding:"10px 12px", background:"none", border:"none", borderBottom:i < rows.length - 1 ? "1px solid " + c.border : "none", cursor:"pointer", fontFamily:"inherit", textAlign:"left", color:c.text1 }}>
                  <span style={{ fontSize:12, fontWeight:800, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{r.sym}</span>
                  <span style={{ fontSize:12, fontWeight:700, textAlign:"right" }}>{price(r.ltp)}</span>
                  <span style={{ fontSize:12, fontWeight:700, textAlign:"right", color:col }}>{pct(r.chgPct)}</span>
                  <span style={{ textAlign:"right" }}>
                    <span style={{ display:"inline-block", fontSize:11, fontWeight:800, padding:"2px 8px", borderRadius:10, color:toneColor(info.tone), border:"1px solid " + (info.tone == "flat" ? c.border : toneColor(info.tone)) }}>{info.label}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <div style={{ fontSize:11, color:c.text3, marginTop:8, lineHeight:1.5 }}>
            Breakout = daily close above the last 15 sessions' high. Main stocks of the NSE index; for learning and analysis only, not a buy or sell call.
          </div>
        </div>
      )}
    </div>
  );
}
