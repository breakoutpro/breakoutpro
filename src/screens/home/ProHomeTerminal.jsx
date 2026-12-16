import { useTheme } from "../../theme/ThemeProvider";
import { useSharedMood } from "../../state/sharedMood";
import { useMarketMood } from "../../hooks/useMarketMood";
import { useScannerData } from "./hooks/useScannerData";
import MarketStatusDot from "../../components/MarketStatusDot";
import LangSwitch from "../../components/LangSwitch";
import AuthButton from "../../components/AuthButton";
import IndexStrip from "../../components/IndexStrip";
import MarketNewsTicker from "../../components/MarketNewsTicker";
import HomeBreadthBar from "./HomeBreadthBar";
import HomeSectorStrip from "./HomeSectorStrip";
import HomeSetupsTable from "./HomeSetupsTable";
import HomeGainLose from "./HomeGainLose";
import HomeCprCard from "./HomeCprCard";
import HomeOptionsMini from "./HomeOptionsMini";

// BreakoutPro - ProHomeTerminal.jsx
// ONE shared Home for Tablet / Laptop / Desktop (the EquityHome* wrappers
// pass variant="tablet" | "laptop" | "desktop"). Mobile uses the same
// sections in EquityHomeMobile.jsx.
//
// Clean, compact layout that fits at 100% browser zoom (Dec 2026 clean-up):
//   1 slim index ticker (one line, max 44px): NIFTY 50 | BANK NIFTY |
//     SENSEX | INDIA VIX | GIFT NIFTY | CRUDE OIL - name, LTP, points and %
//     only. Market status sits in the top header (MarketStatusDot); the
//     Alert Radar switch lives on the Alerts screen.
//   2 breaking news line (Home only, can be hidden with its x button)
//   3 breadth bar (tap = split view)
//   4 1-row sector strip (BANK IT AUTO PHARMA ENERGY METAL FMCG)
//   5 3-column workspace (laptop + desktop):
//       Today's Breakout Setups | Top Gainers / Losers |
//       CPR Narrow Watchlist + Options Intelligence Pro summary
//     Tablet: setups | gainers, then CPR | options.
// The ONE search box is in the top navigation bar. The 50-stock heatmap
// lives in More -> Market Heatmap. No disclaimer here: the app shell shows
// the single one. Analysis only: no order buttons.
//
// DATA RULES (nothing invented):
//  - Indices: the ONE app-wide market feed (MoodProvider). Outside the app
//    shell (no provider) it starts its own useMarketMood.
//  - Setups, movers, breadth, sectors, CPR: the shared live scanner store
//    (/api/scanner-data). Options: the real option chain. Missing data ->
//    "Data unavailable".
// Rules: no backtick, no triple-equals, ASCII only, theme via useTheme().

export default function ProHomeTerminal(props){
  var shared = useSharedMood();
  if(shared) return <Terminal {...props} mm={shared}/>;
  return <OwnFeed {...props}/>;
}

function OwnFeed(props){
  var mm = useMarketMood();
  return <Terminal {...props} mm={mm}/>;
}

function Terminal(props){
  var c = useTheme().c;
  var tablet = props.variant=="tablet";
  var setTab = props.setTab || function(){};
  var onStock = function(sym){ if(props.onStock) props.onStock({sym:sym}); };
  var mm = props.mm;
  var scan = useScannerData();

  var setups = <HomeSetupsTable scan={scan} onStock={onStock} setTab={setTab} rows={8}/>;
  var movers = <HomeGainLose scan={scan} onStock={onStock} rows={8}/>;
  var cpr = <HomeCprCard scan={scan} layout="table" radius={6} mb={0} max={5}/>;
  var opts = <HomeOptionsMini onOptions={props.onOptions}/>;

  var grid;
  if(!tablet){
    grid = (
      <div data-testid="home-3col" style={{display:"grid",gridTemplateColumns:"repeat(3, minmax(0, 1fr))",gap:8,alignItems:"start"}}>
        {setups}
        {movers}
        <div style={{display:"flex",flexDirection:"column",gap:8,minWidth:0}}>{cpr}{opts}</div>
      </div>
    );
  } else {
    grid = (
      <div style={{display:"grid",gridTemplateColumns:"repeat(2, minmax(0, 1fr))",gap:8,alignItems:"start"}}>
        {setups}{movers}{cpr}{opts}
      </div>
    );
  }

  return (
    <div data-testid="pro-home" style={{background:c.bg,width:"100%",boxSizing:"border-box",padding:"8px 12px 12px",fontFamily:"'Inter',Arial,sans-serif",color:c.text1}}>
      <div style={{display:"flex",gap:8,marginBottom:6,alignItems:"stretch",minWidth:0}}>
        <IndexStrip mm={mm} slim={true} setTab={setTab}/>
        {tablet ? <div style={{display:"flex",alignItems:"center",gap:6,flexShrink:0}}><MarketStatusDot compact={true} fontSize={11}/><LangSwitch/>{!props.user && props.onLogin ? <AuthButton height={28} fontSize={11} onClick={props.onLogin}/> : null}</div> : null}
      </div>
      <MarketNewsTicker radius={6} mb={6}/>
      <HomeBreadthBar scan={scan} radius={6} mb={6} onStock={onStock}/>
      <HomeSectorStrip scan={scan} setTab={setTab} mb={8}/>
      {grid}
    </div>
  );
}
