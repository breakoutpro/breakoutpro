import { useTheme } from "../../theme/ThemeProvider";
import { useLiveChain } from "./useLiveChain";
import { shortOi } from "../../state/optionsModel";

// BreakoutPro - screens/options/ChainPreview.jsx
// Compact option chain preview for the Options Intelligence desktop dashboard (Dec 23 audit):
// the 11 strikes around ATM with call / put LTP and OI, from the same live chain the OI buildup
// and payoff analyzer use (useLiveChain, fetched once). "Open full chain" opens the OI Chain screen.
// Props: sym, onOpenChain. Rules: no backtick, no triple-equals, ASCII only.

var NUM = { fontVariantNumeric:"tabular-nums" };
function fmt(v, d){ return v == null || !isFinite(v) ? "--" : Number(v).toLocaleString("en-IN", { minimumFractionDigits:d || 0, maximumFractionDigits:d || 0 }); }

export function previewStrikes(oc, n){
  if(!oc || !oc.strikes || !oc.strikes.length) return [];
  var list = oc.strikes.slice().sort(function(a, b){ return a.strike - b.strike; });
  var i = 0, best = Infinity;
  list.forEach(function(s, k){ var d = Math.abs(s.strike - oc.atmStrike); if(d < best){ best = d; i = k; } });
  var half = Math.floor((n || 11) / 2);
  var from = Math.max(0, Math.min(i - half, list.length - (n || 11)));
  return list.slice(from, from + (n || 11));
}

export default function ChainPreview(props){
  var c = useTheme().c;
  var live = useLiveChain(props.sym);
  var oc = live.chain;
  var rows = live.state == "ok" ? previewStrikes(oc, 11) : [];
  var head = Object.assign({ fontSize:10, fontWeight:800, color:c.text3, padding:"7px 8px" }, NUM);
  var cell = Object.assign({ fontSize:12, padding:"6px 8px", color:c.text1 }, NUM);
  return (
    <div style={{ background:c.card, border:"1px solid " + c.border, borderRadius:12, overflow:"hidden", minWidth:0 }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:8, padding:"10px 12px", borderBottom:"1px solid " + c.border }}>
        <div style={{ fontSize:13, fontWeight:900, color:c.text1 }}>Option Chain ({props.sym == "BANKNIFTY" ? "BANK NIFTY" : props.sym}){oc && oc.expiry ? <span style={{ fontSize:11, color:c.text3, fontWeight:700, marginLeft:6 }}>{oc.expiry}</span> : null}</div>
        {props.onOpenChain ? <button onClick={props.onOpenChain} style={{ background:"none", border:"none", color:c.blue, fontSize:12, fontWeight:800, cursor:"pointer", fontFamily:"inherit" }}>Open full chain &#8250;</button> : null}
      </div>
      {live.state == "loading" ? <div style={{ padding:14, fontSize:12, color:c.text2 }}>Reading the option chain...</div> : null}
      {live.state == "unavailable" ? <div style={{ padding:14, fontSize:12, color:c.text3 }}>Option chain data unavailable right now.</div> : null}
      {rows.length ? <div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 0.9fr 1fr 1fr", borderBottom:"1px solid " + c.border }}>
          <span style={Object.assign({}, head, { textAlign:"left" })}>CALL OI</span><span style={Object.assign({}, head, { textAlign:"right" })}>CALL LTP</span>
          <span style={Object.assign({}, head, { textAlign:"center" })}>STRIKE</span>
          <span style={Object.assign({}, head, { textAlign:"left" })}>PUT LTP</span><span style={Object.assign({}, head, { textAlign:"right" })}>PUT OI</span>
        </div>
        {rows.map(function(s){
          var atm = s.strike == oc.atmStrike;
          var ce = s.ce || {}, pe = s.pe || {};
          return (
            <div key={s.strike} style={{ display:"grid", gridTemplateColumns:"1fr 1fr 0.9fr 1fr 1fr", borderBottom:"1px solid " + c.border2, background:atm ? c.blueSoft : "transparent" }}>
              <span style={Object.assign({}, cell, { textAlign:"left", color:c.text2 })}>{shortOi(ce.oi)}</span>
              <span style={Object.assign({}, cell, { textAlign:"right" })}>{fmt(ce.ltp, 2)}</span>
              <span style={Object.assign({}, cell, { textAlign:"center", fontWeight:900, color:atm ? c.blue : c.text1 })}>{fmt(s.strike)}</span>
              <span style={Object.assign({}, cell, { textAlign:"left" })}>{fmt(pe.ltp, 2)}</span>
              <span style={Object.assign({}, cell, { textAlign:"right", color:c.text2 })}>{shortOi(pe.oi)}</span>
            </div>
          );
        })}
      </div> : null}
    </div>
  );
}
