import { useTheme } from "../../theme/ThemeProvider";
import { pctLabel } from "./heatColor";
import { sectorPills } from "./homeCleanModel";

// BreakoutPro - home/HomeSectorStrip.jsx
// ONE compact row of 7 sector pills: BANK, IT, AUTO, PHARMA, ENERGY, METAL,
// FMCG, each with the latest-session % change of its NSE sector index.
// Replaces the big Sector Heatmap on Home. Tap a pill = Scanner.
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
  return (
    <div data-testid="sector-strip" style={{display:"flex",alignItems:"center",gap:6,overflowX:"auto",WebkitOverflowScrolling:"touch",scrollbarWidth:"none",marginBottom:props.mb == null ? 8 : props.mb,minWidth:0}}>
      <span style={{fontSize:10,fontWeight:800,color:c.text3,whiteSpace:"nowrap",flexShrink:0}}>SECTORS</span>
      {pills.map(function(p){
        var has = p.chgPct != null;
        var col = !has ? c.text3 : (p.chgPct > 0 ? c.up : (p.chgPct < 0 ? c.down : c.text2));
        return (
          <button key={p.key} type="button" onClick={function(){ go("scan"); }} title={"NIFTY " + p.label + (has ? " " + pctLabel(p.chgPct) : (loading ? " loading" : " data unavailable"))}
            style={{flex:"1 0 auto",display:"flex",alignItems:"center",justifyContent:"center",gap:6,height:26,padding:"0 10px",background:c.card,border:"1px solid "+c.border,borderRadius:13,cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap",fontVariantNumeric:"tabular-nums"}}>
            <span style={{fontSize:10.5,fontWeight:800,color:c.text2}}>{p.label}</span>
            <span style={{fontSize:11,fontWeight:800,color:col}}>{has ? pctLabel(p.chgPct) : "--"}</span>
          </button>
        );
      })}
    </div>
  );
}
