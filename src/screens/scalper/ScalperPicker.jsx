import { useState } from "react";
import { useStockSearch } from "../../market/instruments";
import { useOptionStrikes } from "../../market/useOptionStrikes";
import { optionKey } from "../../market/chartDatafeed";
import { parseOptionText } from "../../state/scalpList";

// BreakoutPro - screens/scalper/ScalperPicker.jsx
// Add anything to the Scalper list: search any NSE stock or index, type an option like
// "NIFTY 25600 CE", or pick a strike from the live option chain (nearest weekly expiry) with
// its CE / PE premium. props: c, onPick(sym), onClose
// Rules: no backtick, no triple-equals, ASCII only.

var UNDERLYINGS = [
  { key:"NIFTY", label:"NIFTY" }, { key:"BANKNIFTY", label:"BANK NIFTY" },
  { key:"FINNIFTY", label:"FIN NIFTY" }, { key:"SENSEX", label:"SENSEX" }
];

function fmt(v){ return v == null || !isFinite(v) ? "--" : Number(v).toLocaleString("en-IN", { minimumFractionDigits:2, maximumFractionDigits:2 }); }

export default function ScalperPicker(p){
  var c = p.c;
  var [mode, setMode] = useState("stock");
  var [q, setQ] = useState("");
  var [under, setUnder] = useState("NIFTY");
  var hits = useStockSearch(q, 8).hits;
  var typed = q.trim().toUpperCase();
  var optTyped = parseOptionText(q);
  var chain = useOptionStrikes(under, mode == "option");

  var tab = function(on){ return { flex:1, background:on ? c.blueSoft : "none", color:on ? c.blue : c.text2, border:"1px solid " + (on ? c.blue : c.border),
    borderRadius:8, padding:"8px", fontSize:12, fontWeight:800, cursor:"pointer", fontFamily:"inherit", minHeight:40 }; };
  var row = { display:"flex", width:"100%", alignItems:"center", gap:8, background:"none", border:"none", borderBottom:"1px solid " + c.border,
    padding:"10px 4px", cursor:"pointer", fontFamily:"inherit", textAlign:"left", minHeight:44, color:c.text1 };
  var prem = function(on){ return { flex:1, background:c.bg, border:"1px solid " + c.border, borderRadius:8, padding:"8px 6px", cursor:"pointer",
    fontFamily:"inherit", color:c.text1, fontSize:12, fontWeight:700, minHeight:40, fontVariantNumeric:"tabular-nums" }; };

  function pick(sym){ p.onPick(sym); setQ(""); }

  return (
    <div data-testid="scalper-picker" style={{ background:c.card, border:"1px solid " + c.border, borderRadius:12, padding:10, marginBottom:10 }}>
      <div style={{ display:"flex", gap:6, marginBottom:8 }}>
        <button onClick={function(){ setMode("stock"); }} aria-pressed={mode == "stock"} style={tab(mode == "stock")}>Stock / Index</button>
        <button onClick={function(){ setMode("option"); }} aria-pressed={mode == "option"} style={tab(mode == "option")}>Index options</button>
        <button onClick={p.onClose} style={Object.assign(tab(false), { flex:"none", padding:"8px 12px" })}>Close</button>
      </div>

      {mode == "stock" ? (
        <div>
          <label htmlFor="scalp-search" style={{ fontSize:11, color:c.text3, fontWeight:800 }}>Search any NSE stock or index, or type an option like NIFTY 25600 CE</label>
          <input id="scalp-search" autoFocus value={q} onChange={function(e){ setQ(e.target.value); }} placeholder="e.g. RELIANCE, HDFCBANK, NIFTY 25600 CE"
            onKeyDown={function(e){ if(e.key == "Enter"){ if(optTyped) pick(optTyped); else if(hits.length) pick(hits[0].sym); else if(/^[A-Z0-9&-]{2,20}$/.test(typed)) pick(typed); } }}
            style={{ width:"100%", boxSizing:"border-box", background:c.bg, border:"1px solid " + c.border, borderRadius:10, padding:"10px 12px", color:c.text1, fontSize:16, fontFamily:"inherit", outline:"none", marginTop:4 }}/>
          {optTyped ? <button onClick={function(){ pick(optTyped); }} style={Object.assign({}, row, { color:c.blue, fontWeight:800 })}>Add {optTyped.replace(/-/g, " ")} (nearest expiry)</button> : null}
          {hits.map(function(s){
            return <button key={s.sym} onClick={function(){ pick(s.sym); }} style={row}>
              <b>{s.sym}</b><span style={{ color:c.text2, fontSize:12 }}>{s.name}</span>
            </button>;
          })}
          {typed && !optTyped && /^[A-Z0-9&-]{2,20}$/.test(typed) && !hits.length ? <button onClick={function(){ pick(typed); }} style={Object.assign({}, row, { color:c.blue, fontWeight:800 })}>Add {typed}</button> : null}
        </div>
      ) : (
        <div>
          <div style={{ display:"flex", gap:6, overflowX:"auto", marginBottom:6 }}>
            {UNDERLYINGS.map(function(u){ return <button key={u.key} onClick={function(){ setUnder(u.key); }} aria-pressed={under == u.key} style={Object.assign(tab(under == u.key), { flex:"none", padding:"6px 12px" })}>{u.label}</button>; })}
          </div>
          <div style={{ fontSize:11, color:c.text3, marginBottom:4 }}>
            {chain.status == "loading" ? "Loading option chain..." : (chain.expiry ? "Nearest expiry " + chain.expiry + ". Tap a premium to add its chart." : "")}
          </div>
          {chain.status == "error" ? <div style={{ fontSize:12, color:c.text2, padding:"8px 0" }}>{chain.message}</div> : null}
          {chain.strikes.length ? (
            <div style={{ display:"grid", gridTemplateColumns:"1fr 80px 1fr", gap:6, alignItems:"center", fontSize:11, color:c.text3, fontWeight:800, marginBottom:4 }}>
              <span style={{ textAlign:"center" }}>CALL (CE)</span><span style={{ textAlign:"center" }}>STRIKE</span><span style={{ textAlign:"center" }}>PUT (PE)</span>
            </div>
          ) : null}
          <div style={{ maxHeight:320, overflowY:"auto" }}>
            {chain.strikes.map(function(s){
              var atm = s.strike == chain.atm;
              return (
                <div key={s.strike} style={{ display:"grid", gridTemplateColumns:"1fr 80px 1fr", gap:6, alignItems:"center", marginBottom:6 }}>
                  <button onClick={function(){ pick(optionKey(under, s.strike, "CE")); }} aria-label={under + " " + s.strike + " CE"} style={prem()}>{fmt(s.ce && s.ce.ltp)}</button>
                  <span style={{ textAlign:"center", fontWeight:900, fontSize:13, color:atm ? c.blue : c.text1 }}>{s.strike}{atm ? " ATM" : ""}</span>
                  <button onClick={function(){ pick(optionKey(under, s.strike, "PE")); }} aria-label={under + " " + s.strike + " PE"} style={prem()}>{fmt(s.pe && s.pe.ltp)}</button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
