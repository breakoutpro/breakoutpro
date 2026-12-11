import { useState, useEffect } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { t, useLang } from "../i18n/translations";
import { useDensity } from "../theme/density";
import { SCANS, runScan } from "./scannerModel";

// BreakoutPro - Scanner.jsx
// Pro Scanner on the REAL scanner feed (/api/scanner-data: daily Yahoo candles for the top 20
// NIFTY 50 stocks). No demo stocks and no simulated indicators. Tapping a stock opens the
// 360 Stock Intelligence view (props.onStock). Rules: no backtick, no triple-equals, ASCII only.

export default function ScannerScreen(props){
  var D = useDensity();
  useLang();
  var c = useTheme().c;
  var [active, setActive] = useState("breakout");
  var [feed, setFeed] = useState({ loading:true, data:null, error:false });

  function load(){
    setFeed(function(f){ return { loading:true, data:f.data, error:false }; });
    fetch("/api/scanner-data")
      .then(function(r){ return r.json(); })
      .then(function(d){ setFeed({ loading:false, data:d && d.ok ? d : null, error:!(d && d.ok) }); })
      .catch(function(){ setFeed({ loading:false, data:null, error:true }); });
  }
  useEffect(load, []);

  var data = feed.data;
  var rows = data ? runScan(active, data) : [];
  var scan = SCANS.find(function(s){ return s.id == active; }) || SCANS[0];
  var asOf = data && data.movers && data.movers[0] ? data.movers[0].date : null;

  return (
    <div style={{ background:c.bg, minHeight:"100%", paddingBottom:80, fontFamily:"Inter,Arial,sans-serif", color:c.text1 }}>
      <div style={{ display:"flex", gap:8, overflowX:"auto", padding:D.on ? "8px 16px" : "12px 16px", background:c.card, borderBottom:"1px solid " + c.border }}>
        {SCANS.map(function(sc){
          var act = active == sc.id;
          return <button key={sc.id} onClick={function(){ setActive(sc.id); }}
            style={{ background:act ? c.blue : "rgba(255,255,255,0.04)", border:"1px solid " + (act ? c.blue : c.border), borderRadius:20, padding:D.on ? "6px 14px" : "8px 16px",
              color:act ? "#FFFFFF" : c.text2, fontSize:12, fontWeight:act ? 800 : 600, cursor:"pointer", fontFamily:"inherit", flexShrink:0 }}>{sc.label}</button>;
        })}
      </div>

      <div style={{ background:"rgba(59,130,246,0.06)", borderBottom:"1px solid " + c.border, padding:"8px 16px", display:"flex", justifyContent:"space-between", alignItems:"center", gap:8 }}>
        <span style={{ fontSize:12, color:c.text2 }}>{scan.desc}</span>
        <span style={{ fontSize:12, fontWeight:800, color:c.blue, whiteSpace:"nowrap" }}>{data ? rows.length + " " + t("sc.found", "found") : ""}</span>
      </div>

      <div style={{ padding:D.on ? "8px 16px" : "12px 16px" }}>
        <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:12, flexWrap:"wrap" }}>
          <span style={{ fontSize:11, fontWeight:900, color:c.up, background:"rgba(0,230,118,0.10)", border:"1px solid rgba(0,230,118,0.35)", padding:"3px 8px", borderRadius:5, letterSpacing:0.5 }}>REAL DATA</span>
          <span style={{ fontSize:11, color:c.text3 }}>Top {data ? data.scanned : 20} NIFTY 50 stocks &bull; daily candles &bull; Yahoo Finance, delayed{asOf ? " \u2022 session " + asOf : ""}</span>
          <button onClick={load} style={{ marginLeft:"auto", background:"none", border:"1px solid " + c.border, borderRadius:8, padding:"4px 10px", color:c.text2, fontSize:11, fontWeight:700, cursor:"pointer", fontFamily:"inherit" }}>{feed.loading ? "Loading..." : "Refresh"}</button>
        </div>

        {feed.loading && !data ? <div style={{ textAlign:"center", padding:"40px 0", fontSize:13, color:c.text2 }}>Scanning real market data...</div> : null}
        {!feed.loading && !data ? <div style={{ textAlign:"center", padding:"40px 0" }}>
          <div style={{ fontSize:14, color:c.text2, marginBottom:6 }}>Data unavailable</div>
          <div style={{ fontSize:12, color:c.text3 }}>The scanner feed did not answer. Tap Refresh to try again.</div>
        </div> : null}
        {data && !rows.length ? <div style={{ textAlign:"center", padding:"40px 0" }}>
          <div style={{ fontSize:14, color:c.text2, marginBottom:6 }}>{t("sc.none", "No stocks match this scan right now")}</div>
          <div style={{ fontSize:12, color:c.text3 }}>{t("sc.try_other", "Try another scan")}</div>
        </div> : null}

        {rows.length ? <div style={D.on ? { display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(min(100%, 420px), 1fr))", gap:8 } : { background:c.card, borderRadius:16, border:"1px solid " + c.border, overflow:"hidden" }}>
          {rows.map(function(s){
            var up = typeof s.chgPct == "number" ? s.chgPct >= 0 : true;
            return <div key={s.sym} onClick={function(){ if(props.onStock) props.onStock({ sym:s.sym }); }}
              style={D.on ? { display:"flex", alignItems:"center", gap:12, padding:"8px 12px", background:c.card, border:"1px solid " + c.border, borderRadius:12, cursor:"pointer", minWidth:0 }
                : { display:"flex", alignItems:"center", gap:12, padding:"12px 16px", borderBottom:"1px solid " + c.border, cursor:"pointer" }}>
              <div style={{ width:38, height:38, borderRadius:10, background:"rgba(59,130,246,0.1)", border:"1px solid rgba(59,130,246,0.25)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                <span style={{ fontSize:11, fontWeight:900, color:c.blue }}>{s.sym.slice(0, 3)}</span>
              </div>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ fontSize:13, fontWeight:800, color:c.text1 }}>{s.sym}</div>
                <div style={{ fontSize:11, color:c.text2, marginTop:3, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{s.note}</div>
              </div>
              <div style={{ textAlign:"right", minWidth:78 }}>
                <div style={{ fontFamily:"monospace", fontSize:12, fontWeight:800, color:c.text1 }}>Rs {typeof s.ltp == "number" ? s.ltp.toFixed(2) : "-"}</div>
                {typeof s.chgPct == "number" ? <div style={{ background:up ? "rgba(0,230,118,0.12)" : "rgba(255,82,82,0.12)", borderRadius:5, padding:"3px 6px", fontSize:11, fontWeight:800, color:up ? c.up : c.down, marginTop:4 }}>{up ? "+" : ""}{s.chgPct.toFixed(2)}%</div> : null}
              </div>
              <span style={{ color:c.text3, fontSize:14 }}>&#8250;</span>
            </div>;
          })}
        </div> : null}

        <div style={{ fontSize:10, color:c.text3, textAlign:"center", marginTop:14 }}>Tap any stock for the 360&deg; view. Educational only, not a trade signal.</div>
      </div>
    </div>
  );
}
