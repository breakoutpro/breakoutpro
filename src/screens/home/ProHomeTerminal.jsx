import { useTheme } from "../../theme/ThemeProvider";
import { useSharedMood } from "../../state/sharedMood";
import { useMarketMood } from "../../hooks/useMarketMood";
import HomeIndexStrip from "./HomeIndexStrip";
import HomeHub from "./HomeHub";
import HomeWatchlistLine from "./HomeWatchlistLine";

// BreakoutPro - ProHomeTerminal.jsx
// ONE shared Home for Tablet / Laptop / Desktop (the EquityHome* wrappers
// pass variant="tablet" | "laptop" | "desktop"). Mobile uses the same
// Market Intelligence body in EquityHomeMobile.jsx.
//
// Dec 18 follow-up (his feedback): Home is clear and simple and fits a
// laptop at 100% zoom. Before login: only the short about-the-app landing
// (no index ticker, no news); the one Login button is in the top header.
// After login: the one nav row (in the header on laptop), the slim index ticker, the breaking news line and
// the feature grid (HomeHub). Language lives in Settings only.
// DATA RULES (nothing invented):
//  - Indices: the ONE app-wide market feed (MoodProvider). Outside the app
//    shell (no provider) it starts its own useMarketMood.
//  - Radar, breadth, CPR: the shared live scanner store (/api/scanner-data).
//    Options: the real option chain. FII / DII: NSE daily report. Missing
//    data -> "Data unavailable".
// Rules: no backtick, no triple-equals, ASCII only, theme via useTheme().

// Dec 28 (his ask: the whole laptop Home on one screen at 1366 x 768, 100% zoom, no empty space):
// the app header + tab row (83 px since Dec 29) and the one-line disclaimer under Home (33 px) are taken from
// the window height, and Home fills the rest (the feature grid grows to the footer).
export var PC_CHROME_PX = 116;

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
  var setTab = props.setTab || function(){};
  var mm = props.mm;
  var guest = !props.user;

  // Dec 28 (his ask): the big index cards left Home; one slim index line (HomeIndexStrip) is on top.
  // Dec 24 (his ask, Bloomberg India look): the header and tab row live in the app shell. Home =
  // Top Securities strip, then (Dec 24, his ask) one row: NIFTY Range Intelligence | Market Mood
  // (HomeRangeMoodRow), then the editorial feed (HomeHub: news 65% | signal rows 35% on laptop).
  return (
    <div data-testid="pro-home" style={{background:c.bg,width:"100%",boxSizing:"border-box",display:"flex",flexDirection:"column",height:!guest && props.variant != "tablet" ? "calc(100vh - " + PC_CHROME_PX + "px)" : undefined,minHeight:!guest && props.variant != "tablet" ? 420 : undefined,padding:guest ? "6px 10px 12px" : (props.variant != "tablet" ? 0 : "0 0 12px"),fontFamily:"'Inter',Arial,sans-serif",color:c.text1}}>
      {!guest ? <HomeIndexStrip setTab={setTab} wide={props.variant != "tablet"}/> : null}
      {/* Dec 31 (his ask): My Watchlist in one line on top of Home. */}
      {!guest ? <HomeWatchlistLine setTab={setTab} wide={props.variant != "tablet"}/> : null}
      <HomeHub variant={props.variant} mm={mm} news={props.news} setTab={setTab} onStock={props.onStock} onScalp={props.onScalp} onOptions={props.onOptions} user={props.user} isPrem={props.isPrem} isAdmin={props.isAdmin} onLogin={props.onLogin}/>
    </div>
  );
}
