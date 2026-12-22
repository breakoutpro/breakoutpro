import { useTheme } from "../theme/ThemeProvider";
import { useResponsive } from "../hooks/useResponsive";
import { useScannerData } from "./home/hooks/useScannerData";
import HomeNiftyHeatmap from "./home/HomeNiftyHeatmap";

// BreakoutPro - screens/MarketHeatmapLive.jsx
// More -> Market Heatmap. The 50-tile Nifty 50 heatmap moved here from
// Home (Dec 2026 clean-up) so Home stays compact. Same live data as before:
// the shared /api/scanner-data store. Tap a tile = Range Intelligence.
// (Replaces the old static HEAT_STOCKS demo grid.)
// props: onStock(stockObj)
// Rules: no backtick, no triple-equals, ASCII only.

export default function MarketHeatmapLive(props){
  var c = useTheme().c;
  var r = useResponsive();
  var scan = useScannerData();
  var cols = r.isMobile ? 5 : (r.breakpoint == "md" ? 8 : 10);
  var onStock = function(sym){ if(props.onStock) props.onStock({ sym:sym }); };
  return (
    <div data-testid="market-heatmap" style={{background:c.bg,minHeight:"100%",padding:r.isMobile ? "10px 10px 80px" : "12px 12px 24px",boxSizing:"border-box",fontFamily:"Inter,Arial,sans-serif",color:c.text1}}>
      <HomeNiftyHeatmap scan={scan} onStock={onStock} cols={cols} tileH={r.isMobile ? 44 : 56} showLtp={!r.isMobile}/>
    </div>
  );
}
