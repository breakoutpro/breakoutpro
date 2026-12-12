import { useTheme } from "../../theme/ThemeProvider";
import { heatColor, pctLabel, sectorTiles } from "./heatColor";
import { HeatCard } from "./HeatLegend";
import { num } from "./HomeUi";

// BreakoutPro - home/HomeSectorHeatmap.jsx
// Sector Heatmap: NIFTY BANK, NIFTY IT, NIFTY AUTO, NIFTY PHARMA,
// NIFTY ENERGY, NIFTY METAL and NIFTY FMCG as colour tiles (latest-session
// % change of the real NSE sector index, daily Yahoo candles).
// DATA: scan.sectors from the ONE shared /api/scanner-data store. Any index
// that returned no candles shows a grey "Data unavailable" tile - never a
// made-up number. Tapping a sector opens the Scanner, where its stocks are.
// props: scan (useScannerData), cols, tileH, setTab
// Rules: no backtick, no triple-equals, ASCII only.

export default function HomeSectorHeatmap(props){
  var c = useTheme().c;
  var scan = props.scan || { state:"loading", sectors:[] };
  var cols = props.cols || 2;
  var tileH = props.tileH || 54;
  var tiles = sectorTiles(scan.sectors);
  var loading = scan.state == "loading" && !(scan.sectors || []).length;
  var have = tiles.filter(function(t){ return t.chgPct != null; }).length;
  var best = null, worst = null;
  tiles.forEach(function(t){
    if(t.chgPct == null) return;
    if(!best || t.chgPct > best.chgPct) best = t;
    if(!worst || t.chgPct < worst.chgPct) worst = t;
  });
  var go = props.setTab || function(){};
  var date = null;
  tiles.forEach(function(t){ if(t.date && !date) date = t.date; });

  var right = best && worst && best.key != worst.key ? (
    <span style={{fontSize:10,fontWeight:700,color:c.text2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>
      Lead <span style={{color:c.up}}>{best.label.replace("NIFTY ","")}</span> - Lag <span style={{color:c.down}}>{worst.label.replace("NIFTY ","")}</span>
    </span>
  ) : null;

  return (
    <HeatCard title="Sector Heatmap" right={right}
      foot={loading ? "Loading sector indices..." : (have + " of " + tiles.length + " NSE sector indices with live daily data" + (date ? " (session " + date + ")" : "") + ".")}>
      <div data-testid="sector-heatmap" style={{display:"grid",gridTemplateColumns:"repeat(" + cols + ", minmax(0, 1fr))",gap:4}}>
        {tiles.map(function(t, i){
          var h = heatColor(t.chgPct, c.scheme);
          var span = cols == 2 && i == tiles.length - 1 && tiles.length % 2 == 1 ? "1 / -1" : undefined;
          return (
            <button key={t.key} onClick={function(){ go("scan"); }} title={t.label + (t.chgPct != null ? " " + pctLabel(t.chgPct) : " data unavailable")}
              style={{gridColumn:span,height:tileH,minWidth:0,background:h.bg,color:h.fg,border:"1px solid " + h.border,borderRadius:6,padding:"4px 8px",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"flex-start",justifyContent:"center",gap:2,fontFamily:"inherit",textAlign:"left",overflow:"hidden"}}>
              <span style={{fontSize:10.5,fontWeight:800,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",maxWidth:"100%"}}>{t.label}</span>
              {t.chgPct != null ? (
                <span style={{display:"flex",alignItems:"baseline",gap:6,fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap"}}>
                  <span style={{fontSize:13,fontWeight:900}}>{pctLabel(t.chgPct)}</span>
                  {tileH >= 50 && t.ltp != null ? <span style={{fontSize:9.5,opacity:0.85}}>{num(t.ltp, 0)}</span> : null}
                </span>
              ) : (
                <span style={{fontSize:10,fontWeight:700}}>{loading ? "Loading..." : "Data unavailable"}</span>
              )}
            </button>
          );
        })}
      </div>
    </HeatCard>
  );
}
