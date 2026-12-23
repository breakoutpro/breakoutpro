import { useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useStockSearch } from "../../market/instruments";

// BreakoutPro - screens/scanner/ScannerParts.jsx
// Two pieces of the Live Scanner (Dec 23):
//   ScannerProLock - what a free (or signed-out) user sees on the Scanner tab:
//                    one institutional lock screen, no scanner results at all.
//                    The button opens the existing plans page; nothing is
//                    charged here.
//   AddStockBox    - Pro only: "+ Add Any Stock" search over the full NSE
//                    equity list (large, mid and small cap, no cap filter).
// Rules: no backtick, no triple-equals, ASCII only.

var LOCK_POINTS = [
  "Top 10 highest % gainers, live, sorted #1 to #10",
  "Add any NSE stock: large, mid or small cap",
  "Candle pattern, volume surge, RSI and % change for every stock"
];

export function ScannerProLock(props){
  var c = useTheme().c;
  var mobile = props.mobile;
  return (
    <div data-testid="scanner-pro-lock" style={{ background:c.bg, minHeight:"100%", paddingBottom:80, fontFamily:"Inter,Arial,sans-serif", color:c.text1, width:"100%", boxSizing:"border-box" }}>
      <div style={{ padding:mobile ? "10px 12px 6px" : "12px 16px 8px", display:"flex", alignItems:"center", gap:8 }}>
        <span style={{ fontSize:mobile ? 16 : 18, fontWeight:900 }}>Live Scanner</span>
        <span style={{ fontSize:10, fontWeight:900, color:c.gold, border:"1px solid " + c.gold, padding:"2px 7px", borderRadius:5, letterSpacing:0.5 }}>PRO</span>
      </div>
      <div style={{ margin:mobile ? "24px 12px" : "48px auto", maxWidth:520, background:c.card, border:"1px solid " + c.border, borderRadius:14, padding:mobile ? "22px 16px" : "30px 28px", textAlign:"center" }}>
        <div aria-hidden="true" style={{ width:52, height:52, borderRadius:26, margin:"0 auto 14px", border:"1px solid " + c.gold, display:"flex", alignItems:"center", justifyContent:"center", color:c.gold, fontSize:22 }}>&#128274;</div>
        <div style={{ fontSize:mobile ? 17 : 19, fontWeight:900, marginBottom:6 }}>Live Scanner is a Pro feature</div>
        <div style={{ fontSize:12.5, color:c.text2, lineHeight:1.5, marginBottom:16 }}>Scanner results are open to Pro subscribers only.</div>
        <div style={{ textAlign:"left", border:"1px solid " + c.border, borderRadius:10, padding:"10px 14px", marginBottom:18 }}>
          {LOCK_POINTS.map(function(p){
            return <div key={p} style={{ display:"flex", gap:8, padding:"4px 0", fontSize:12.5, color:c.text1 }}><span aria-hidden="true" style={{ color:c.up, fontWeight:900 }}>&#10003;</span><span>{p}</span></div>;
          })}
        </div>
        <button data-testid="scanner-pro-lock-btn" onClick={function(){ if(props.setTab) props.setTab("sub"); }}
          style={{ width:"100%", background:c.blue, color:"#FFFFFF", border:"none", borderRadius:10, padding:"13px 14px", fontSize:13.5, fontWeight:800, cursor:"pointer", fontFamily:"inherit", lineHeight:1.35 }}>
          Pro Feature &mdash; Subscribe to Unlock Live Scanner &amp; Custom Stock Scans
        </button>
      </div>
    </div>
  );
}

export function AddStockBox(props){
  var c = useTheme().c;
  var [q, setQ] = useState("");
  var [open, setOpen] = useState(false);
  var search = useStockSearch(q, 8);
  var hits = search.hits.filter(function(h){ return !h.index; });
  var have = props.list || [];
  function pick(sym){ props.onAdd(sym); setQ(""); setOpen(false); }
  return (
    <div style={{ position:"relative", margin:props.mobile ? "0 12px 10px" : "0 16px 10px" }}>
      <div style={{ display:"flex", alignItems:"center", gap:8, background:c.card, border:"1px solid " + (open ? c.blue : c.border), borderRadius:10, padding:"0 10px" }}>
        <span aria-hidden="true" style={{ color:c.blue, fontSize:18, fontWeight:900 }}>+</span>
        <input data-testid="scanner-add-stock" value={q} placeholder={props.full ? "Your custom list is full (" + have.length + " stocks). Remove one to add another." : "Add Any Stock (large, mid or small cap NSE)"}
          disabled={props.full} aria-label="Add Any Stock"
          onFocus={function(){ setOpen(true); }} onBlur={function(){ setTimeout(function(){ setOpen(false); }, 150); }}
          onChange={function(e){ setQ(e.target.value); setOpen(true); }}
          onKeyDown={function(e){ if(e.key == "Enter" && hits.length) pick(hits[0].sym); }}
          style={{ flex:1, minWidth:0, background:"none", border:"none", outline:"none", color:c.text1, fontSize:13, padding:"11px 0", fontFamily:"inherit" }}/>
      </div>
      {open && q.trim() ? (
        <div style={{ position:"absolute", left:0, right:0, top:"100%", marginTop:4, zIndex:20, background:c.card, border:"1px solid " + c.border, borderRadius:10, overflow:"hidden", boxShadow:"0 8px 24px rgba(0,0,0,0.35)" }}>
          {!search.ready && !search.failed ? <div style={{ padding:"10px 12px", fontSize:12, color:c.text2 }}>Loading NSE stock list...</div> : null}
          {search.failed ? <div style={{ padding:"10px 12px", fontSize:12, color:c.text2 }}>NSE stock list unavailable right now. Try again shortly.</div> : null}
          {search.ready && !hits.length ? <div style={{ padding:"10px 12px", fontSize:12, color:c.text2 }}>No NSE stock matches</div> : null}
          {hits.map(function(h){
            var added = have.indexOf(h.sym) >= 0;
            return (
              <div key={h.sym} role="button" tabIndex={0} onMouseDown={function(e){ e.preventDefault(); if(!added) pick(h.sym); }}
                style={{ display:"flex", alignItems:"center", gap:8, padding:"9px 12px", borderTop:"1px solid " + c.border, cursor:added ? "default" : "pointer" }}>
                <span style={{ fontSize:12.5, fontWeight:800, minWidth:84 }}>{h.sym}</span>
                <span style={{ fontSize:11.5, color:c.text2, flex:1, minWidth:0, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{h.name}</span>
                <span style={{ fontSize:11, fontWeight:800, color:added ? c.text3 : c.blue }}>{added ? "Added" : "+ Add"}</span>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
