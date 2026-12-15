import { useTheme } from "../../theme/ThemeProvider";
import { pctLabel } from "./heatColor";
import { sectorPills } from "./homeCleanModel";
import { requestSector } from "../../state/sectorModel";
import Marquee from "../../components/Marquee";

// BreakoutPro - home/HomeSectorStrip.jsx
// ONE compact row of 7 sector pills: BANK, IT, AUTO, PHARMA, ENERGY, METAL,
// FMCG, each with the latest-session % change of its NSE sector index.
// The row scrolls smoothly by itself and pauses while touched.
// Tap a pill = that sector's stocks (LTP, % change, breakout status) in the Sector view.
// DATA: scan.sectors from the shared /api/scanner-data store. A sector with
// no data shows "--" in grey (never a made-up number).
// props: scan (useScannerData), setTab, mb
// Rules: no backtick, no triple-equals, ASCII only.

export default function HomeSectorStrip(props){
  var c = useTheme().c;
  var scan = props.scan || { state:"loading", sectors:[] };
  var pills = sectorPills(scan.sectors);
  var go = props.setTab || function(){};
  var loading = scan.state == "loading" && !(scan.sectors || []).length;
  function open(key){ requestSector(key); go("sector"); }
  return (
    <div data-testid="sector-strip" style={{display:"flex",alignItems:"center",gap:6,height:32,marginBottom:props.mb == null ? 8 : props.mb,minWidth:0,overflow:"hidden"}}>
      <button type="button" onClick={function(){ go("rotation"); }} title="Sector rotation"
        style={{fontSize:10,fontWeight:800,color:c.text3,whiteSpace:"nowrap",flexShrink:0,background:"none",border:"none",padding:0,cursor:"pointer",fontFamily:"inherit"}}>SECTORS</button>
      <Marquee testid="sector-marquee" estWidth={pills.length * 120} speed={30}>
        {pills.map(function(p){
          var has = p.chgPct != null;
          var col = !has ? c.text3 : (p.chgPct > 0 ? c.up : (p.chgPct < 0 ? c.down : c.text2));
          return (
            <button key={p.key} type="button" onClick={function(){ open(p.key); }} title={"NIFTY " + p.label + (has ? " " + pctLabel(p.chgPct) : (loading ? " loading" : " data unavailable")) + " - tap for stocks"}
              style={{display:"flex",alignItems:"center",justifyContent:"center",gap:6,height:26,padding:"0 12px",marginRight:6,background:c.card,border:"1px solid "+c.border,borderRadius:13,cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap",fontVariantNumeric:"tabular-nums",alignSelf:"center"}}>
              <span style={{fontSize:11,fontWeight:800,color:c.text2}}>{p.label}</span>
              <span style={{fontSize:11,fontWeight:800,color:col}}>{has ? pctLabel(p.chgPct) : "--"}</span>
            </button>
          );
        })}
      </Marquee>
    </div>
  );
}
