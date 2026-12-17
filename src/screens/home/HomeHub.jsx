import { useScannerData } from "./hooks/useScannerData";
import HomeIntelHeader from "./HomeIntelHeader";
import HomeBreakoutRadar from "./HomeBreakoutRadar";
import HomeOptionsPulse from "./HomeOptionsPulse";
import HomeVoiceCopilot from "./HomeVoiceCopilot";
import HomeQuickTiles from "./HomeQuickTiles";
import HomeTraderDesk from "./HomeTraderDesk";

// BreakoutPro - home/HomeHub.jsx
// The Market Intelligence body of Home, shared by Mobile, Tablet, Laptop and
// Desktop (Dec 2026 redesign). Breakout Pro is analysis and education, not a
// brokerage, so Home has no raw price tables. Below the index strip and the
// breaking news ticker (rendered by the layout files) it shows:
//   1 Intelligence Search Header + 4 market mood badges
//   2 three intelligence cards: Live Breakout Radar | Options & Smart Money
//     Pulse | 24x7 Voice Co-Pilot & Smart Watchlist Bot
//   3 Pro Trader Desk quick card: journal win rate / net P&L, Log trade,
//     Ask AI Mentor (one slim row)
//   4 Quick Access Suite: 6 feature tiles
// variant: "mobile" (1 column, tiles 2 across), "tablet" (cards 2 + 1,
// tiles 3 across), "laptop" / "desktop" (cards 3 across, tiles 6 across).
// props: variant, mm, setTab, onStock(sym), onOptions, user, isPrem
// Rules: no backtick, no triple-equals, ASCII only.

export default function HomeHub(props){
  var v = props.variant || "desktop";
  var mobile = v == "mobile", tablet = v == "tablet";
  var setTab = props.setTab || function(){};
  var onStock = function(sym){ if(props.onStock) props.onStock({ sym:sym }); };
  var scan = useScannerData();
  var gap = mobile ? 10 : 14;

  var cardsCols = mobile ? "minmax(0, 1fr)" : (tablet ? "repeat(2, minmax(0, 1fr))" : "repeat(3, minmax(0, 1fr))");
  return (
    <div data-testid="home-hub" style={{display:"flex",flexDirection:"column",gap:gap,width:"100%",minWidth:0}}>
      <HomeIntelHeader mm={props.mm} scan={scan} onStock={onStock} setTab={setTab} compact={mobile}/>
      <div data-testid="home-intel-cards" style={{display:"grid",gridTemplateColumns:cardsCols,gap:gap,alignItems:"stretch"}}>
        <HomeBreakoutRadar scan={scan} onStock={onStock} setTab={setTab} max={5}/>
        <HomeOptionsPulse onOptions={props.onOptions}/>
        <div style={tablet ? {gridColumn:"1 / -1",display:"flex"} : {display:"flex"}}>
          <HomeVoiceCopilot setTab={setTab} user={props.user} isPrem={props.isPrem}/>
        </div>
      </div>
      <HomeTraderDesk setTab={setTab}/>
      <HomeQuickTiles setTab={setTab} onOptions={props.onOptions} cols={mobile ? 2 : (tablet ? 3 : 6)}/>
    </div>
  );
}
