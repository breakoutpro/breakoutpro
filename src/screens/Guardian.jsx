import { useState } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useResponsive } from "../hooks/useResponsive";
import { useMarketMood } from "../hooks/useMarketMood";
import { useSharedMood } from "../state/sharedMood";
import { useLiveScanner } from "../state/liveFeeds";
import { indexZones, volatilityAlerts, breadthSummary, searchSymbols } from "../state/guardianModel";
import IndexStrip from "../components/IndexStrip";

// BreakoutPro - Guardian.jsx (AI Market Guardian)
// A working dashboard (replaces the old placeholder screen):
//  1. Index support / rejection zones for NIFTY 50 and BANK NIFTY: CPR and
//     floor pivots from the PRIOR session's high / low / close, and where
//     the live price sits against them.
//  2. Volatility alerts: INDIA VIX level / change, and NIFTY 50 stocks that
//     moved 3% or more or traded 2x their average volume.
//  3. Market breadth summary (scanned NIFTY 50 stocks) + best / worst sector.
//  4. Instant 360 stock search (opens the 360 view, props.onStock).
// DATA: live index prices from the ONE shared market feed (same values as
// Home and Scanner) + the shared scanner store (/api/scanner-data, daily
// Yahoo candles, delayed). Rule-based from that data only: no prediction,
// no invented numbers, "Data unavailable" when a feed has nothing.
// Analysis only, no order buttons. Not SEBI-registered advice.
// Rules: no backtick, no triple-equals, ASCII only, theme via useTheme().

function fmt(v, d){ return typeof v == "number" && isFinite(v) ? v.toLocaleString("en-IN", { minimumFractionDigits:d, maximumFractionDigits:d }) : "--"; }
function toneCol(c, t){ return t == "up" ? c.up : (t == "down" ? c.down : c.warn); }

function Card(p){
  var c = useTheme().c;
  return (
    <div style={{ background:c.card, border:"1px solid " + c.border, borderRadius:8, padding:"10px 12px", minWidth:0, boxSizing:"border-box" }}>
      <div style={{ display:"flex", alignItems:"baseline", justifyContent:"space-between", gap:8, marginBottom:8 }}>
        <span style={{ fontSize:13, fontWeight:900, color:c.text1 }}>{p.title}</span>
        {p.right ? <span style={{ fontSize:10, color:c.text3, whiteSpace:"nowrap" }}>{p.right}</span> : null}
      </div>
      {p.children}
    </div>
  );
}

function Row(p){
  var c = useTheme().c;
  return (
    <div style={{ display:"flex", justifyContent:"space-between", gap:8, padding:"4px 0", borderTop:"1px solid " + c.border, fontSize:12, fontVariantNumeric:"tabular-nums" }}>
      <span style={{ color:c.text2 }}>{p.label}</span>
      <span style={{ fontWeight:800, color:p.col || c.text1, textAlign:"right" }}>{p.value}</span>
    </div>
  );
}

function ZoneCard(p){
  var c = useTheme().c;
  var z = p.zone;
  if(!z) return <Card title={p.name + " zones"}><div style={{ fontSize:12, color:c.text2 }}>{p.loading ? "Loading levels..." : "Data unavailable: no prior-session candles for " + p.name + " right now."}</div></Card>;
  return (
    <Card title={p.name + " zones"} right={"from " + (z.prevDate || "prior session")}>
      <div style={{ fontSize:20, fontWeight:900, color:c.text1, fontVariantNumeric:"tabular-nums" }}>{fmt(z.price, 2)} <span style={{ fontSize:10, fontWeight:700, color:c.text3 }}>{z.live ? "live price" : "last daily close"}</span></div>
      {z.position ? <div style={{ fontSize:12, fontWeight:800, color:toneCol(c, z.tone), margin:"2px 0 6px" }}>{z.position}</div> : null}
      <Row label="Rejection zone (prior high / R1)" value={fmt(z.rejection.low, 2) + " - " + fmt(z.rejection.high, 2)} col={c.down}/>
      <Row label={"CPR (width " + z.cpr.widthPct + "%)"} value={fmt(z.cpr.low, 2) + " - " + fmt(z.cpr.high, 2)}/>
      <Row label="Pivot" value={fmt(z.pivot, 2)}/>
      <Row label="Support zone (S1 / prior low)" value={fmt(z.support.low, 2) + " - " + fmt(z.support.high, 2)} col={c.up}/>
    </Card>
  );
}

export default function Guardian(props){
  var shared = useSharedMood();
  if(shared) return <GuardianView {...props} mm={shared}/>;
  return <OwnFeed {...props}/>;
}

function OwnFeed(props){
  var mm = useMarketMood();
  return <GuardianView {...props} mm={mm}/>;
}

function GuardianView(props){
  var c = useTheme().c;
  var r = useResponsive();
  var mobile = r.isMobile;
  var scan = useLiveScanner();
  var [q, setQ] = useState("");
  var idx = props.mm && props.mm.data && props.mm.data.indices ? props.mm.data.indices : {};
  function lvl(sym){ var o = null; (scan.levels || []).forEach(function(l){ if(l && l.sym == sym) o = l; }); return o; }
  function live(k){ var d = idx[k]; return d && typeof d.ltp == "number" ? d.ltp : null; }
  var nz = indexZones(lvl("NIFTY"), live("NIFTY"));
  var bz = indexZones(lvl("BANKNIFTY"), live("BANKNIFTY"));
  var vix = idx.VIX && typeof idx.VIX.ltp == "number" ? idx.VIX : null;
  var alerts = volatilityAlerts(vix, scan.movers, 8);
  var br = breadthSummary(scan.breadth, scan.sectors);
  var hits = searchSymbols(q, scan.movers, 8);
  var loading = scan.state == "loading";
  function open(sym){ if(props.onStock) props.onStock({ sym:sym }); else if(props.setTab) props.setTab("search"); }
  var typed = q.trim().toUpperCase();

  return (
    <div style={{ background:c.bg, minHeight:"100%", padding:mobile ? "10px 12px 90px" : "10px 16px 24px", boxSizing:"border-box", width:"100%", color:c.text1, fontFamily:"Inter,Arial,sans-serif" }}>
      <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap", marginBottom:8 }}>
        {props.onBack && mobile ? <button onClick={props.onBack} aria-label="Back" style={{ background:"none", border:"none", color:c.text1, fontSize:20, cursor:"pointer", padding:"0 4px" }}>&#8249;</button> : null}
        <span style={{ fontSize:mobile ? 17 : 19, fontWeight:900 }}>AI Market Guardian</span>
        <span style={{ fontSize:10, fontWeight:900, color:c.up, border:"1px solid " + c.up, borderRadius:5, padding:"2px 7px" }}>REAL DATA</span>
        <span style={{ fontSize:11, color:c.text3 }}>Rule-based watch on live index prices and NIFTY 50 daily candles (delayed). Analysis only.</span>
      </div>

      <div style={{ marginBottom:8 }}><IndexStrip mm={props.mm} wide={!mobile} setTab={props.setTab}/></div>

      <div style={{ position:"relative", marginBottom:10 }}>
        <input value={q} onChange={function(e){ setQ(e.target.value); }} onKeyDown={function(e){ if(e.key == "Enter" && typed) open(hits.length ? hits[0].sym : typed); }}
          placeholder="Instant 360&deg; search: type a NIFTY 50 symbol, e.g. RELIANCE" aria-label="Search a stock for the 360 view"
          style={{ width:"100%", boxSizing:"border-box", background:c.card, border:"1px solid " + c.blue, borderRadius:8, padding:"10px 12px", fontSize:13, color:c.text1, fontFamily:"inherit", outline:"none" }}/>
        {typed ? (
          <div style={{ background:c.card, border:"1px solid " + c.border, borderRadius:8, marginTop:4, overflow:"hidden" }}>
            {hits.map(function(m){
              var up = typeof m.chgPct == "number" && m.chgPct >= 0;
              return (
                <button key={m.sym} type="button" onClick={function(){ open(m.sym); }} style={{ display:"flex", width:"100%", gap:10, alignItems:"center", background:"none", border:"none", borderBottom:"1px solid " + c.border, padding:"7px 12px", cursor:"pointer", fontFamily:"inherit", color:c.text1, fontVariantNumeric:"tabular-nums" }}>
                  <span style={{ fontWeight:800, fontSize:12, flex:1, textAlign:"left" }}>{m.sym}</span>
                  <span style={{ fontSize:12 }}>{fmt(m.ltp, 2)}</span>
                  <span style={{ fontSize:12, fontWeight:800, minWidth:60, textAlign:"right", color:typeof m.chgPct == "number" ? (up ? c.up : c.down) : c.text3 }}>{typeof m.chgPct == "number" ? (up ? "+" : "") + m.chgPct.toFixed(2) + "%" : "--"}</span>
                  <span style={{ fontSize:11, color:c.blue, fontWeight:800 }}>360&deg; &rarr;</span>
                </button>
              );
            })}
            {!hits.length ? <button type="button" onClick={function(){ open(typed); }} style={{ display:"block", width:"100%", textAlign:"left", background:"none", border:"none", padding:"8px 12px", cursor:"pointer", fontFamily:"inherit", fontSize:12, color:c.blue, fontWeight:800 }}>Open the 360&deg; view for {typed} &rarr;</button> : null}
          </div>
        ) : null}
      </div>

      <div style={{ display:"grid", gridTemplateColumns:mobile ? "minmax(0,1fr)" : "repeat(auto-fit, minmax(300px, 1fr))", gap:8, alignItems:"start" }}>
        <ZoneCard name="NIFTY 50" zone={nz} loading={loading}/>
        <ZoneCard name="BANK NIFTY" zone={bz} loading={loading}/>

        <Card title="Volatility alerts" right={vix ? "VIX live" : "VIX unavailable"}>
          {!alerts.length ? <div style={{ fontSize:12, color:c.text2 }}>{loading ? "Checking..." : (vix || scan.movers.length ? "No big moves or volume spikes in the scanned NIFTY 50 stocks." : "Data unavailable right now.")}</div> : null}
          {alerts.map(function(a, i){
            return (
              <div key={i} onClick={a.sym ? function(){ open(a.sym); } : undefined} style={{ display:"flex", gap:8, alignItems:"flex-start", padding:"4px 0", borderTop:i ? "1px solid " + c.border : "none", cursor:a.sym ? "pointer" : "default" }}>
                <span style={{ width:7, height:7, borderRadius:"50%", background:toneCol(c, a.tone), marginTop:5, flexShrink:0 }}></span>
                <span style={{ fontSize:12, color:c.text1, lineHeight:1.4 }}>{a.text}</span>
              </div>
            );
          })}
        </Card>

        <Card title="Market breadth" right={br ? br.total + " NIFTY 50 stocks" : null}>
          {!br ? <div style={{ fontSize:12, color:c.text2 }}>{loading ? "Loading breadth..." : "Data unavailable right now."}</div> : (
            <div>
              <div style={{ fontSize:13, fontWeight:900, color:toneCol(c, br.tone), marginBottom:4 }}>{br.verdict}</div>
              <div style={{ display:"flex", height:8, borderRadius:4, overflow:"hidden", background:c.border, marginBottom:4 }}>
                <span style={{ width:(br.adv / br.total * 100) + "%", background:c.up }}></span>
                <span style={{ width:(br.unch / br.total * 100) + "%", background:c.text3 }}></span>
                <span style={{ width:(br.dec / br.total * 100) + "%", background:c.down }}></span>
              </div>
              <Row label="Advancing / Declining / Unchanged" value={br.adv + " / " + br.dec + " / " + br.unch}/>
              <Row label="Advance-decline ratio" value={br.ratio != null ? br.ratio.toFixed(2) : "--"}/>
              {br.best ? <Row label={"Strongest sector: " + br.best.sym} value={(br.best.chgPct >= 0 ? "+" : "") + br.best.chgPct.toFixed(2) + "%"} col={br.best.chgPct >= 0 ? c.up : c.down}/> : null}
              {br.worst ? <Row label={"Weakest sector: " + br.worst.sym} value={(br.worst.chgPct >= 0 ? "+" : "") + br.worst.chgPct.toFixed(2) + "%"} col={br.worst.chgPct >= 0 ? c.up : c.down}/> : null}
            </div>
          )}
        </Card>
      </div>

      <div style={{ fontSize:9.5, color:c.text3, textAlign:"center", marginTop:12, lineHeight:1.5 }}>
        Zones are standard pivot / CPR levels from the prior session, not predictions. Breakout Pro is for education and information only and is not SEBI-registered investment advice.
      </div>
    </div>
  );
}
