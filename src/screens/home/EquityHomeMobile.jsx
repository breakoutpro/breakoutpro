import { useMarketMood } from "../../hooks/useMarketMood";
import { useSharedMood } from "../../state/sharedMood";
import { useTheme } from "../../theme/ThemeProvider";
import HomeIndexStrip from "./HomeIndexStrip";
import HomeHub from "./HomeHub";
import HomeWatchlistLine from "./HomeWatchlistLine";

// BreakoutPro - EquityHomeMobile.jsx
// Mobile Home (360-430px).
// Dec 28 (his ask): the big index cards left Home; one slim index line (HomeIndexStrip) that
// scrolls sideways is on top, then one small card per feature (HomeHub).
// Dec 24 (his ask, Bloomberg India look): the app shell draws the clean black header (logo | bell,
// search, Get Pro), the tab row and the 5-icon bottom bar. Home itself is:
//   1 "Top Securities" - NIFTY 50, SENSEX, BANK NIFTY, GIFT NIFTY dark mini cards with sparklines
//   1b (Dec 24, his ask) one row of two half cards: NIFTY Range Intelligence | Market Mood
//      (HomeRangeMoodRow; a card with no real data is not drawn)
//   2 the editorial feed (HomeHub): full-width featured story, then flat news rows, then Live
//     Breakout Signals and Bullish Swing Picks as borderless rows
// Before login: the short about-the-app landing (HomeLanding), no market data.
// DATA RULES (real data only): indices from the ONE app-wide market store; news from the live RSS
// feed; rows from /api/scanner-data. Missing -> "Data unavailable" / "--" / "No feed".
// Rules: no backtick, no triple-equals, ASCII only, inline styles.

export default function EquityHomeMobile(props){
  var shared = useSharedMood();
  if(shared) return <MobileHome {...props} mm={shared}/>;
  return <OwnFeed {...props}/>;
}

// Outside the app shell (no MoodProvider) Home starts its own feed.
function OwnFeed(props){
  var mm = useMarketMood();
  return <MobileHome {...props} mm={mm}/>;
}

function MobileHome(props){
  var c = useTheme().c;
  var guest = !props.user;
  return (
    <div data-testid="mobile-home" style={{background:c.bg,minHeight:"100%",width:"100%",boxSizing:"border-box",overflowX:"hidden",fontFamily:"'Inter',Arial,sans-serif",paddingBottom:16,color:c.text1}}>
      {!guest ? <HomeIndexStrip setTab={props.setTab}/> : null}
      {/* Dec 31 (his ask): My Watchlist in one line on top of Home. */}
      {!guest ? <HomeWatchlistLine setTab={props.setTab}/> : null}
      <div style={{padding:guest ? "8px 10px 0" : 0,boxSizing:"border-box"}}>
        <HomeHub variant="mobile" mm={props.mm} news={props.news} setTab={props.setTab} onStock={props.onStock} onScalp={props.onScalp} onOptions={props.onOptions} user={props.user} isPrem={props.isPrem} isAdmin={props.isAdmin} onLogin={props.onLogin}/>
      </div>
    </div>
  );
}
