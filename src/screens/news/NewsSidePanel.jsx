import { useTheme } from "../../theme/ThemeProvider";
import { useScannerData } from "../home/hooks/useScannerData";
import { sectorPills } from "../home/homeCleanModel";
import { requestSector } from "../../state/sectorModel";
import HomeGainLose from "../home/HomeGainLose";
import { sectorMentions } from "./newsImpact";

// BreakoutPro - screens/news/NewsSidePanel.jsx
// Right column (35%) of Market News on laptop / desktop (Dec 23 audit, his ask):
//   1. Trending Market Movers: Top Gainers / Top Losers (same shared scanner store as Home)
//   2. Sector Impact: each NSE sector index's % change and how many headlines mention it
// Tap a mover = Range Intelligence; tap a sector = that sector's stocks.
// Props: news, onStock, setTab. Rules: no backtick, no triple-equals, ASCII only.

function Panel(props){
  var c = useTheme().c;
  return (
    <div style={{ background:c.card, border:"1px solid " + c.border, borderRadius:12, padding:12, marginBottom:12, minWidth:0 }}>
      <div style={{ fontSize:13, fontWeight:900, color:c.text1, marginBottom:8 }}>{props.title}</div>
      {props.children}
    </div>
  );
}

export default function NewsSidePanel(props){
  var c = useTheme().c;
  var scan = useScannerData();
  var pills = sectorPills(scan.sectors);
  var mentions = sectorMentions(props.news);
  var go = props.setTab || function(){};
  return (
    <div data-testid="news-side-panel" style={{ minWidth:0 }}>
      <div style={{ fontSize:13, fontWeight:900, color:c.text1, margin:"0 0 6px 2px" }}>Trending Market Movers</div>
      <div style={{ marginBottom:12 }}><HomeGainLose scan={scan} rows={6} onStock={function(s){ if(props.onStock) props.onStock(typeof s == "string" ? { sym:s } : s); }}/></div>
      <Panel title="Sector Impact">
        <div style={{ display:"grid", gridTemplateColumns:"minmax(0, 1fr) auto auto", columnGap:12, fontSize:12 }}>
          <span style={{ fontSize:10, fontWeight:800, color:c.text3, paddingBottom:4 }}>SECTOR</span>
          <span style={{ fontSize:10, fontWeight:800, color:c.text3, paddingBottom:4, textAlign:"right" }}>% CHG</span>
          <span style={{ fontSize:10, fontWeight:800, color:c.text3, paddingBottom:4, textAlign:"right" }}>IN NEWS</span>
          {pills.map(function(p){
            var has = p.chgPct != null && isFinite(p.chgPct);
            var n = mentions[p.key] || 0;
            var cell = { padding:"6px 0", borderTop:"1px solid " + c.border2, cursor:"pointer", fontVariantNumeric:"tabular-nums" };
            function open(){ requestSector(p.key); go("sector"); }
            return [
              <span key={p.key + "n"} onClick={open} style={Object.assign({}, cell, { fontWeight:800, color:c.text1 })}>NIFTY {p.label}</span>,
              <span key={p.key + "c"} onClick={open} style={Object.assign({}, cell, { textAlign:"right", fontWeight:800, color:!has ? c.text3 : (p.chgPct >= 0 ? c.up : c.down) })}>{has ? (p.chgPct >= 0 ? "+" : "") + p.chgPct.toFixed(2) + "%" : "--"}</span>,
              <span key={p.key + "m"} onClick={open} style={Object.assign({}, cell, { textAlign:"right", color:n ? c.text1 : c.text3, fontWeight:n ? 800 : 600 })}>{n}</span>
            ];
          })}
        </div>
        {!pills.length ? <div style={{ fontSize:11, color:c.text3 }}>{scan.state == "loading" ? "Loading sectors..." : "Sector data unavailable right now."}</div> : null}
        <div style={{ fontSize:10, color:c.text3, marginTop:8 }}>In news = headlines above that name the sector or its large stocks.</div>
      </Panel>
    </div>
  );
}
