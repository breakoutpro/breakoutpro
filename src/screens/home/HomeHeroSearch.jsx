import { useTheme } from "../../theme/ThemeProvider";
import HomeSearch from "./HomeSearch";
import { pctLabel, QUICK_CHIPS } from "./heatColor";

// BreakoutPro - home/HomeHeroSearch.jsx
// Hero search for Home, right under the index strip: one wide search bar
// (shared searchStocks list via HomeSearch) plus 1-click chips for the most
// watched names. Picking a result or a chip opens that stock's 360 view.
// A chip shows the live % change only when the shared scanner store has it.
// props: scan (useScannerData), onStock(sym), size ("lg" | "sm")
// Rules: no backtick, no triple-equals, ASCII only.


export default function HomeHeroSearch(props){
  var c = useTheme().c;
  var onStock = props.onStock || function(){};
  var by = {};
  ((props.scan && props.scan.movers) || []).forEach(function(r){ by[r.sym] = r; });
  var small = props.size == "sm";
  return (
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:small ? 7 : 9,padding:small ? "4px 0 8px" : "6px 0 10px"}}>
      <HomeSearch size={small ? "sm" : "lg"} onSelectStock={function(s){ onStock(s && s.sym ? s.sym : s); }}/>
      <div data-testid="hero-chips" style={{display:"flex",flexWrap:"wrap",justifyContent:"center",gap:6,maxWidth:760}}>
        {QUICK_CHIPS.map(function(sym){
          var r = by[sym];
          var p = r ? r.chgPct : null;
          var col = p == null ? c.text3 : (p >= 0 ? c.up : c.down);
          return (
            <button key={sym} onClick={function(){ onStock(sym); }} aria-label={"Open 360 view of " + sym}
              style={{display:"flex",alignItems:"center",gap:6,background:c.card,border:"1px solid " + c.border,borderRadius:999,padding:small ? "5px 10px" : "6px 12px",cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap"}}>
              <span style={{fontSize:small ? 11 : 12,fontWeight:800,color:c.text1}}>{sym}</span>
              {p != null ? <span style={{fontSize:small ? 10 : 11,fontWeight:700,color:col,fontVariantNumeric:"tabular-nums"}}>{pctLabel(p)}</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
