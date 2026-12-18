import { useTheme } from "../../theme/ThemeProvider";
import { useSharedMood } from "../../state/sharedMood";
import { useMarketMood } from "../../hooks/useMarketMood";
import MarketStatusDot from "../../components/MarketStatusDot";
import LangSwitch from "../../components/LangSwitch";
import AuthButton from "../../components/AuthButton";
import IndexStrip from "../../components/IndexStrip";
import MarketNewsTicker from "../../components/MarketNewsTicker";
import HomeHub from "./HomeHub";
import SectionTabs from "../../components/SectionTabs";

// BreakoutPro - ProHomeTerminal.jsx
// ONE shared Home for Tablet / Laptop / Desktop (the EquityHome* wrappers
// pass variant="tablet" | "laptop" | "desktop"). Mobile uses the same
// Market Intelligence body in EquityHomeMobile.jsx.
//
// Market Intelligence Home (Dec 2026 redesign). Breakout Pro is an
// analysis, breakout radar, options analytics and education hub - not a
// brokerage - so Home has no raw price tables:
//   1 slim index ticker (NIFTY 50 | BANK NIFTY | SENSEX | INDIA VIX |
//     GIFT NIFTY | CRUDE OIL) + the clickable breaking news ticker
//   2 Intelligence Search Header + 4 mood badges (HomeIntelHeader)
//   3 Live Breakout Radar | Options & Smart Money Pulse | 24x7 Voice
//     Co-Pilot & Smart Watchlist Bot (HomeHub)
//   4 Quick Access Suite: 6 feature tiles
// No disclaimer here: the app shell shows the single one. Analysis only:
// no order buttons. Terminal look (Dec 17): fills the full browser width
// (no centred cap) and fits one laptop screen at 100% zoom.
//
// DATA RULES (nothing invented):
//  - Indices: the ONE app-wide market feed (MoodProvider). Outside the app
//    shell (no provider) it starts its own useMarketMood.
//  - Radar, breadth, CPR: the shared live scanner store (/api/scanner-data).
//    Options: the real option chain. FII / DII: NSE daily report. Missing
//    data -> "Data unavailable".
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
  var mm = props.mm;

  return (
    <div data-testid="pro-home" style={{background:c.bg,width:"100%",boxSizing:"border-box",padding:"6px 10px 12px",fontFamily:"'Inter',Arial,sans-serif",color:c.text1}}>
      {props.user ? <div style={{marginBottom:8}}><SectionTabs tab="home" setTab={setTab} flush={!tablet}/></div> : null}
      <div style={{display:"flex",gap:8,marginBottom:6,alignItems:"stretch",minWidth:0}}>
        <IndexStrip mm={mm} slim={true} setTab={setTab}/>
        {tablet ? <div style={{display:"flex",alignItems:"center",gap:6,flexShrink:0}}><MarketStatusDot compact={true} fontSize={11}/><LangSwitch/>{!props.user && props.onLogin ? <AuthButton height={28} fontSize={11} onClick={props.onLogin}/> : null}</div> : null}
      </div>
      <MarketNewsTicker radius={6} mb={8}/>
      <HomeHub variant={props.variant} mm={mm} setTab={setTab} onStock={props.onStock} onOptions={props.onOptions} user={props.user} isPrem={props.isPrem} onLogin={props.onLogin}/>
    </div>
  );
}
