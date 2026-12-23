import { useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useResponsive } from "../../hooks/useResponsive";
import { usePortfolioAnalytics } from "../../hooks/usePortfolioAnalytics";
import { useWatchlist } from "../../hooks/useWatchlist";
import { useQuotes } from "../../market/useQuotes";
import { useStockSearch, findInstrument } from "../../market/instruments";
import AddHoldingForm from "../AddHoldingForm";
import { holdingRows, portfolioTotals } from "../../utils/portfolioMath";

// BreakoutPro - screens/portfolio/PortfolioTracker.jsx
// Portfolio tab (Dec 23 audit, his ask): opens instantly, never a "Loading..." spinner. It is
// bundled with the app (not a lazy chunk) and reads only the phone's own saved holdings and
// watchlist, so there is nothing to wait for. Prices fill in from the shared live quote store.
//   P&L summary strip: Invested, Current value, Total P&L, Day's P&L
//   Holdings table: symbol, qty, avg, LTP, value, P&L (live LTP when the feed has it, else the
//                   price the user typed, marked "your price")
//   Quick Watchlist: the same watchlist as the Smart Watchlist / right sidebar, with live LTP
// Laptop / desktop: two columns (holdings left, watchlist right). Phone: one column.
// Data only, not advice. Rules: no backtick, no triple-equals, ASCII only.

function inr(v){
  if(v == null || !isFinite(v)) return "--";
  return "\u20b9" + Number(v).toLocaleString("en-IN", { maximumFractionDigits:2 });
}
function signed(v, c){ return v == null ? c.text2 : (v >= 0 ? c.up : c.down); }

function Stat(props){
  var c = useTheme().c;
  return (
    <div style={{ minWidth:0, padding:"10px 12px", borderRight:props.last ? "none" : "1px solid " + c.border }}>
      <div style={{ fontSize:10, fontWeight:800, color:c.text3, letterSpacing:0.5 }}>{props.label}</div>
      <div style={{ fontSize:16, fontWeight:900, color:props.color || c.text1, marginTop:3, fontVariantNumeric:"tabular-nums", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{props.value}</div>
      {props.sub ? <div style={{ fontSize:10, color:props.color || c.text2, marginTop:1, fontWeight:700 }}>{props.sub}</div> : null}
    </div>
  );
}

function Box(props){
  var c = useTheme().c;
  return (
    <div style={{ background:c.card, border:"1px solid " + c.border, borderRadius:12, marginBottom:12, overflow:"hidden", minWidth:0 }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:8, padding:"10px 12px", borderBottom:"1px solid " + c.border }}>
        <div style={{ fontSize:13, fontWeight:900, color:c.text1 }}>{props.title}</div>
        {props.right || null}
      </div>
      {props.children}
    </div>
  );
}

function QuickWatchlist(props){
  var c = useTheme().c;
  var wl = useWatchlist();
  var [q, setQ] = useState("");
  var hits = useStockSearch(q, 5).hits;
  var list = wl.hasStoredWatchlist ? wl.list : [];
  var quotes = useQuotes(list).quotes;
  return (
    <Box title={"Quick Watchlist (" + list.length + ")"}>
      <div style={{ padding:"8px 12px", position:"relative" }}>
        <input value={q} onChange={function(e){ setQ(e.target.value); }} placeholder="Add any NSE stock..." aria-label="Add a stock to the watchlist"
          style={{ width:"100%", boxSizing:"border-box", background:c.bg, border:"1px solid " + c.border, borderRadius:8, padding:"8px 10px", color:c.text1, fontSize:12, fontFamily:"inherit", outline:"none" }}/>
        {q && hits.length ? <div style={{ position:"absolute", left:12, right:12, top:"100%", background:c.card, border:"1px solid " + c.border, borderRadius:8, zIndex:5, overflow:"hidden" }}>
          {hits.map(function(s){
            return <div key={s.sym} onClick={function(){ wl.add(s.sym); setQ(""); }} style={{ padding:"8px 10px", cursor:"pointer", fontSize:12, borderBottom:"1px solid " + c.border2 }}>
              <b style={{ color:c.text1 }}>{s.sym}</b> <span style={{ color:c.text2 }}>{s.name}</span></div>;
          })}
        </div> : null}
      </div>
      {!list.length ? <div style={{ padding:"4px 12px 14px", fontSize:12, color:c.text3 }}>No stocks yet. Search above to add one.</div> : list.map(function(sym){
        var qt = quotes[sym];
        var px = qt && typeof qt.price == "number" ? qt.price : null;
        var pct = qt && typeof qt.changePct == "number" ? qt.changePct : null;
        var inst = findInstrument(sym);
        return (
          <div key={sym} style={{ display:"flex", alignItems:"center", gap:8, padding:"8px 12px", borderTop:"1px solid " + c.border2 }}>
            <div onClick={function(){ if(props.onStock) props.onStock({ sym:sym, name:inst ? inst.name : null }); }} style={{ flex:1, minWidth:0, cursor:"pointer" }}>
              <div style={{ fontSize:13, fontWeight:800, color:c.text1 }}>{sym}</div>
              <div style={{ fontSize:10, color:c.text3, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{inst ? inst.name : ""}</div>
            </div>
            <div style={{ textAlign:"right", fontVariantNumeric:"tabular-nums" }}>
              <div style={{ fontSize:13, fontWeight:800, color:c.text1 }}>{px != null ? inr(px) : "--"}</div>
              <div style={{ fontSize:11, fontWeight:700, color:pct == null ? c.text3 : (pct >= 0 ? c.up : c.down) }}>{pct == null ? "" : (pct >= 0 ? "+" : "") + pct.toFixed(2) + "%"}</div>
            </div>
            <button onClick={function(){ wl.remove(sym); }} aria-label={"Remove " + sym}
              style={{ background:"none", border:"none", color:c.text3, fontSize:16, cursor:"pointer", padding:"0 2px" }}>&times;</button>
          </div>
        );
      })}
    </Box>
  );
}

export default function PortfolioTracker(props){
  var c = useTheme().c;
  var wide = useResponsive().winW >= 1024;
  var pf = usePortfolioAnalytics();
  var [mode, setMode] = useState("list");
  var [editId, setEditId] = useState(null);
  var syms = pf.holdings.map(function(h){ return h.symbol; });
  var quotes = useQuotes(syms).quotes;
  var rows = holdingRows(pf.holdings, quotes);
  var tot = portfolioTotals(rows);

  if(mode == "create") return <AddHoldingForm portfolio={pf} onDone={function(){ setMode("list"); }} onCancel={function(){ setMode("list"); }}/>;
  if(mode == "edit"){
    var editing = pf.holdings.filter(function(h){ return h.id == editId; })[0];
    return <AddHoldingForm portfolio={pf} editing={editing} onDone={function(){ setMode("list"); setEditId(null); }} onCancel={function(){ setMode("list"); setEditId(null); }}/>;
  }

  var th = { fontSize:10, fontWeight:800, color:c.text3, letterSpacing:0.4, padding:"8px 10px", textAlign:"right", whiteSpace:"nowrap", borderBottom:"1px solid " + c.border };
  var td = { fontSize:12, color:c.text1, padding:"9px 10px", textAlign:"right", whiteSpace:"nowrap", fontVariantNumeric:"tabular-nums", borderBottom:"1px solid " + c.border2 };

  var summary = (
    <div data-testid="portfolio-summary" style={{ background:c.card, border:"1px solid " + c.border, borderRadius:12, display:"grid", gridTemplateColumns:wide ? "repeat(4, minmax(0, 1fr))" : "repeat(2, minmax(0, 1fr))", marginBottom:12, overflow:"hidden" }}>
      <Stat label="INVESTED" value={inr(tot.invested)}/>
      <Stat label="CURRENT VALUE" value={inr(tot.value)} last={!wide}/>
      <Stat label="TOTAL P&amp;L" value={inr(tot.pnl)} color={tot.count ? signed(tot.pnl, c) : null} sub={tot.pnlPct != null ? (tot.pnlPct >= 0 ? "+" : "") + tot.pnlPct + "%" : null}/>
      <Stat label="DAY'S P&amp;L" value={tot.dayPnl != null ? inr(tot.dayPnl) : "--"} color={signed(tot.dayPnl, c)} last={true}/>
    </div>
  );

  var holdings = (
    <Box title={"Holdings (" + rows.length + ")"} right={<button onClick={function(){ setMode("create"); }}
      style={{ background:c.blue, border:"none", borderRadius:8, padding:"6px 14px", color:"#FFFFFF", fontSize:12, fontWeight:800, cursor:"pointer", fontFamily:"inherit" }}>+ Add holding</button>}>
      {!rows.length ? <div style={{ padding:"18px 12px", fontSize:12, color:c.text3, textAlign:"center" }}>No holdings yet. Add a stock you hold to track its P&amp;L here.</div> :
      wide ? (
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse" }}>
            <thead><tr>
              <th style={Object.assign({}, th, { textAlign:"left" })}>INSTRUMENT</th><th style={th}>QTY</th><th style={th}>AVG</th><th style={th}>LTP</th>
              <th style={th}>CUR. VALUE</th><th style={th}>P&amp;L</th><th style={th}>NET CHG</th><th style={th}></th>
            </tr></thead>
            <tbody>{rows.map(function(r){
              return <tr key={r.id}>
                <td style={Object.assign({}, td, { textAlign:"left", fontWeight:800 })}>
                  <span onClick={function(){ if(props.onStock) props.onStock({ sym:r.symbol }); }} style={{ cursor:"pointer" }}>{r.symbol}</span>
                  {!r.live && r.ltp != null ? <span style={{ fontSize:9, color:c.text3, fontWeight:700, marginLeft:6 }}>your price</span> : null}
                </td>
                <td style={td}>{r.qty}</td><td style={td}>{inr(r.avg)}</td><td style={td}>{inr(r.ltp)}</td><td style={td}>{inr(r.value)}</td>
                <td style={Object.assign({}, td, { color:signed(r.pnl, c), fontWeight:800 })}>{inr(r.pnl)}</td>
                <td style={Object.assign({}, td, { color:signed(r.pnlPct, c) })}>{r.pnlPct == null ? "--" : (r.pnlPct >= 0 ? "+" : "") + r.pnlPct + "%"}</td>
                <td style={td}>
                  <button onClick={function(){ setEditId(r.id); setMode("edit"); }} style={{ background:"none", border:"none", color:c.blue, fontSize:11, fontWeight:800, cursor:"pointer", fontFamily:"inherit" }}>Edit</button>
                  <button onClick={function(){ pf.deleteHolding(r.id); }} style={{ background:"none", border:"none", color:c.down, fontSize:11, fontWeight:800, cursor:"pointer", fontFamily:"inherit" }}>Delete</button>
                </td>
              </tr>;
            })}</tbody>
          </table>
        </div>
      ) : rows.map(function(r){
        return (
          <div key={r.id} style={{ padding:"10px 12px", borderTop:"1px solid " + c.border2 }}>
            <div style={{ display:"flex", justifyContent:"space-between", gap:8 }}>
              <div style={{ fontSize:13, fontWeight:800, color:c.text1 }}>{r.symbol}{!r.live && r.ltp != null ? <span style={{ fontSize:9, color:c.text3, fontWeight:700, marginLeft:6 }}>your price</span> : null}</div>
              <div style={{ fontSize:13, fontWeight:800, color:signed(r.pnl, c), fontVariantNumeric:"tabular-nums" }}>{inr(r.pnl)}</div>
            </div>
            <div style={{ display:"flex", justifyContent:"space-between", gap:8, fontSize:11, color:c.text2, marginTop:3, fontVariantNumeric:"tabular-nums" }}>
              <span>Qty {r.qty} &bull; Avg {inr(r.avg)}</span>
              <span>LTP {inr(r.ltp)} {r.pnlPct == null ? "" : "(" + (r.pnlPct >= 0 ? "+" : "") + r.pnlPct + "%)"}</span>
            </div>
            <div style={{ display:"flex", gap:14, marginTop:6 }}>
              <button onClick={function(){ setEditId(r.id); setMode("edit"); }} style={{ background:"none", border:"none", padding:0, color:c.blue, fontSize:11, fontWeight:800, cursor:"pointer", fontFamily:"inherit" }}>Edit</button>
              <button onClick={function(){ pf.deleteHolding(r.id); }} style={{ background:"none", border:"none", padding:0, color:c.down, fontSize:11, fontWeight:800, cursor:"pointer", fontFamily:"inherit" }}>Delete</button>
            </div>
          </div>
        );
      })}
    </Box>
  );

  return (
    <div data-testid="portfolio-tracker" style={{ background:c.bg, padding:wide ? "12px 0 24px" : "10px 10px 90px", boxSizing:"border-box" }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:8, marginBottom:10 }}>
        <div style={{ fontSize:18, fontWeight:900, color:c.text1 }}>Portfolio &amp; Watchlist</div>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          {wide ? <span style={{ fontSize:11, color:c.text3 }}>Saved on this device</span> : null}
          {props.onAnalytics ? <button onClick={props.onAnalytics} style={{ background:"none", border:"1px solid " + c.border, borderRadius:8, padding:"4px 10px", color:c.text2, fontSize:11, fontWeight:800, cursor:"pointer", fontFamily:"inherit" }}>{wide ? "Health & risk analytics" : "Analytics"}</button> : null}
        </div>
      </div>
      {summary}
      {wide ? (
        <div style={{ display:"grid", gridTemplateColumns:"minmax(0, 1.9fr) minmax(280px, 1fr)", gap:12, alignItems:"start" }}>
          <div style={{ minWidth:0 }}>{holdings}</div>
          <div style={{ minWidth:0 }}><QuickWatchlist onStock={props.onStock}/></div>
        </div>
      ) : <div>{holdings}<QuickWatchlist onStock={props.onStock}/></div>}
      <div style={{ fontSize:10, color:c.text3, lineHeight:1.5 }}>LTP comes from the live market feed when it answers; otherwise the price you entered is used and marked &quot;your price&quot;.</div>
    </div>
  );
}
