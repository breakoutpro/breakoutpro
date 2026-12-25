import { useMarketMood } from "../../hooks/useMarketMood";
import { useSharedMood } from "../../state/sharedMood";
import { useTheme } from "../../theme/ThemeProvider";
import HomeHub from "./HomeHub";

// BreakoutPro - EquityHomeMobile.jsx
// Mobile Home (360-430px).
// Dec 25 (his ask): the app shell draws the header ([B] BREAKOUT PRO and the search icon) and the
// bottom bar. Home itself is HomeHub, in his order: live ticker, Range | Mood | Breakouts,
// Expiry Countdown | Results Today, "Why is it moving?", then Smart Scanners, Options Intelligence,
// Smart Alerts and Big Deals. Before login: the short landing (HomeLanding), no market data.
// DATA RULES (real data only): indices from the ONE app-wide market store; a section with no real
// data is not drawn.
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
      <div style={{padding:guest ? "8px 10px 0" : 0,boxSizing:"border-box"}}>
        <HomeHub variant="mobile" mm={props.mm} news={props.news} setTab={props.setTab} onStock={props.onStock} onScalp={props.onScalp} onOptions={props.onOptions} user={props.user} isPrem={props.isPrem} isAdmin={props.isAdmin} onLogin={props.onLogin}/>
      </div>
    </div>
  );
}
