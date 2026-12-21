import { useState, useEffect } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { NUM } from "../../theme/numeric";
import { healthCells } from "./stockPulseModel.js";

// BreakoutPro - screens/stock/StockHealth.jsx
// "30-Second Fundamental Health" mini box (Dec 21, his ask, Screener style): market cap with the
// Large / Mid / Small badge, ROE %, Debt / Equity and the latest promoter / FII holding change.
// Sources: /api/market?action=profile (market cap) and action=fundamentals (Yahoo Finance ratios,
// NSE shareholding pattern). A value a source does not give shows "Data unavailable".
// props: sym, profile (optional: the profile body the screen already has; fetched here if absent)
// Rules: no backtick, no triple-equals, ASCII only.

export default function StockHealth(props){
  var c = useTheme().c;
  var sym = props.sym;
  var [fun, setFun] = useState({ loading:true, data:null });
  var [own, setOwn] = useState(null);
  var hasProfile = "profile" in props;

  useEffect(function(){
    if(!sym) return;
    var live = true;
    setFun({ loading:true, data:null });
    fetch("/api/market?action=fundamentals&symbol=" + encodeURIComponent(sym))
      .then(function(r){ return r.json(); })
      .then(function(d){ if(live) setFun({ loading:false, data:d && d.ok ? d : null }); })
      .catch(function(){ if(live) setFun({ loading:false, data:null }); });
    if(!hasProfile){
      setOwn(null);
      fetch("/api/market?action=profile&symbol=" + encodeURIComponent(sym))
        .then(function(r){ return r.json(); })
        .then(function(d){ if(live) setOwn(d && d.ok ? d : null); })
        .catch(function(){});
    }
    return function(){ live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sym]);

  var cells = healthCells(hasProfile ? props.profile : own, fun.data);
  var f = fun.data || {};
  var src = [];
  if(f.ratiosSource) src.push("Ratios: " + f.ratiosSource);
  if(f.holdingSource) src.push("Holding: " + f.holdingSource);
  return (
    <div data-testid="stock-health" style={{ background:c.card, border:"1px solid " + c.border, borderLeft:"2px solid " + c.blue, borderRadius:10, padding:"8px 10px", marginBottom:12, minWidth:0 }}>
      <div style={{ fontSize:11, fontWeight:900, letterSpacing:0.6, color:c.text2, marginBottom:6 }}>30-SECOND FUNDAMENTAL HEALTH</div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(120px, 1fr))", gap:6 }}>
        {cells.map(function(x){
          var col = x.value == null ? c.text3 : (x.tone == "up" ? c.up : (x.tone == "down" ? c.down : c.text1));
          return (
            <div key={x.id} data-testid="health-cell" style={{ background:c.bg, border:"1px solid " + c.border, borderRadius:8, padding:"6px 8px", minWidth:0 }}>
              <div style={{ fontSize:10, fontWeight:800, color:c.text3, letterSpacing:0.4 }}>{x.label}</div>
              <div style={{ ...NUM, color:col, marginTop:2 }}>{x.value != null ? x.value : (fun.loading ? "..." : "Data unavailable")}</div>
              <div style={{ fontSize:10, color:c.text3, marginTop:1 }}>{x.sub}</div>
            </div>
          );
        })}
      </div>
      <div style={{ fontSize:10, color:c.text3, marginTop:6, lineHeight:1.4 }}>{src.length ? src.join(" | ") + " | " : ""}Holding change in percentage points vs the quarter before. Data only, not advice.</div>
    </div>
  );
}
