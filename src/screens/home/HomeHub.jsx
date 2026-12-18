import { useScannerData } from "./hooks/useScannerData";
import HomeIntelHeader from "./HomeIntelHeader";
import HomeBreakoutRadar from "./HomeBreakoutRadar";
import HomeOptionsPulse from "./HomeOptionsPulse";
import HomeVoiceCopilot from "./HomeVoiceCopilot";
import HomeQuickTiles from "./HomeQuickTiles";
import HomeTraderDesk from "./HomeTraderDesk";
import HomeLanding from "./HomeLanding";
import HomeDailyBanner from "./HomeDailyBanner";

// BreakoutPro - home/HomeHub.jsx
// The Market Intelligence body of Home, shared by Mobile, Tablet, Laptop and
// Desktop (Dec 2026 redesign). Breakout Pro is analysis and education, not a
// brokerage, so Home has no raw price tables. Below the index strip and the
// breaking news ticker (rendered by the layout files) it shows:
//   1 Intelligence Search Header + 4 market mood badges
//   2 three intelligence cards: Live Breakout Radar | Options & Smart Money
//     Pulse | 24x7 Voice Co-Pilot & Smart Watchlist Bot
//   3 dock row: Pro Trader Desk slim bar (win rate / net P&L, Log trade,
//     Ask AI Mentor) over the Daily Market Banner bar (download / share
//     today's banner), beside the Trader Modes panel (Scalping / F&O /
//     Swing / Delivery / Learn tabs, 6 keys each)
// Terminal look (Dec 17): dense panels with amber function codes, one font
// for words and numbers (Dec 18), fills the full width so the whole Home
// fits one laptop screen at 100% zoom.
// variant: "mobile" (1 column, keys 2 across), "tablet" (cards 2 + 1,
// keys 3 across), "laptop" / "desktop" (cards 3 across, desk + 6 keys in
// one row).
// Before login (no user) Home is the clean landing page (HomeLanding):
// hero + one Market snapshot panel. The pro workspace below shows only
// after login (Dec 17 2026).
// props: variant, mm, setTab, onStock(sym), onOptions, user, isPrem, onLogin
// Rules: no backtick, no triple-equals, ASCII only.

export default function HomeHub(props){
  var v = props.variant || "desktop";
  var mobile = v == "mobile", tablet = v == "tablet";
  var setTab = props.setTab || function(){};
  var onStock = function(sym){ if(props.onStock) props.onStock({ sym:sym }); };
  var scan = useScannerData();
  var gap = mobile ? 8 : 10;
  var wide = !mobile && !tablet;

  if(!props.user) return <HomeLanding scan={scan} variant={v} onLogin={props.onLogin} onStock={onStock}/>;

  var cardsCols = mobile ? "minmax(0, 1fr)" : (tablet ? "repeat(2, minmax(0, 1fr))" : "repeat(3, minmax(0, 1fr))");
  return (
    <div data-testid="home-hub" style={{display:"flex",flexDirection:"column",gap:gap,width:"100%",minWidth:0}}>
      <HomeIntelHeader mm={props.mm} scan={scan} onStock={onStock} setTab={setTab} compact={mobile}/>
      <div data-testid="home-intel-cards" style={{display:"grid",gridTemplateColumns:cardsCols,gap:gap,alignItems:"stretch"}}>
        <HomeBreakoutRadar scan={scan} onStock={onStock} setTab={setTab} max={5} compact={mobile}/>
        <HomeOptionsPulse onOptions={props.onOptions}/>
        <div style={tablet ? {gridColumn:"1 / -1",display:"flex"} : {display:"flex"}}>
          <HomeVoiceCopilot setTab={setTab} user={props.user} isPrem={props.isPrem}/>
        </div>
      </div>
      <div data-testid="home-dock" style={{display:"grid",gridTemplateColumns:wide ? "minmax(340px, 1.2fr) minmax(0, 3.2fr)" : "minmax(0, 1fr)",gap:gap,alignItems:"stretch"}}>
        <div style={{display:"flex",flexDirection:"column",gap:gap,minWidth:0}}>
          <HomeTraderDesk setTab={setTab}/>
          <HomeDailyBanner compact={mobile}/>
        </div>
        <HomeQuickTiles setTab={setTab} onOptions={props.onOptions} cols={mobile ? 2 : (tablet ? 3 : 6)}/>
      </div>
    </div>
  );
}
