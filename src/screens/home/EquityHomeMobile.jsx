import { useTheme } from "../../theme/ThemeProvider";
import { useMarketMood } from "../../hooks/useMarketMood";
import { useSharedMood } from "../../state/sharedMood";
import TickerBar from "../../components/TickerBar";
import MarketNewsTicker from "../../components/MarketNewsTicker";
import BrandLogo from "../../components/BrandLogo";
import MarketStatusDot from "../../components/MarketStatusDot";
import { useAlertCenter } from "../../hooks/useAlertCenter";
import AuthButton from "../../components/AuthButton";
import { useResponsive } from "../../hooks/useResponsive";
import HomeHub from "./HomeHub";
import MainNav from "../../components/MainNav";
import { MicNavButton } from "../../voice/CopilotParts";

// BreakoutPro - EquityHomeMobile.jsx
// Mobile Home (360-430px). Dec 18 follow-up (his feedback): same design as
// the laptop Home. Before login: logo, theme and ONE Login button in the
// header, then the short about-the-app landing (HomeLanding). No index
// ticker, no news and no menu before login. After login: menu, logo,
// search, alerts and theme; ONE nav row (Home / Markets / Scanner /
// Options / FII/DII / News / Portfolio / More, no bottom bar); the slim index ticker and breaking news line; then the
// feature grid (HomeHub). Language lives in Settings only.
// No raw price tables: Breakout Pro is analysis and education, not a broker.
// Scalper Mode opens from the first tool card on Home.
// The single disclaimer line is the app shell's footer (not repeated here).
// DATA RULES (real data only): indices from the ONE app-wide market feed
// (MoodProvider); radar / breadth / CPR from /api/scanner-data; options from
// the real option chain; FII / DII from NSE. Missing -> "Data unavailable".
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
  var theme = useTheme();
  var c = theme.c;
  var isDark = c.scheme!="light";
  var BG = c.bg, BD = c.border, RED = c.down, T1 = c.text1;
  var setTab = props.setTab || function(){};
  var mm = props.mm;
  var alertCenter = useAlertCenter();
  var armedRules = 0;
  alertCenter.rules.forEach(function(r){ if(r.enabled) armedRules++; });
  // Signed out: a Login / Sign Up button sits at the right end of the header.
  var guest = !props.user && !!props.onLogin;
  var narrow = useResponsive().breakpoint=="xs" || theme.winW < 540;
  var iconBtn = {background:"none",border:"none",width:36,height:36,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",position:"relative"};

  return (
    <div data-testid="mobile-home" style={{background:BG,minHeight:"100vh",width:"100%",boxSizing:"border-box",overflowX:"hidden",fontFamily:"'Inter',Arial,sans-serif",paddingBottom:24,color:T1}}>

      {/* HEADER */}
      <div style={{background:BG,borderBottom:"1px solid "+BD,padding:"8px 10px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:6,boxSizing:"border-box"}}>
        <div style={{display:"flex",alignItems:"center",gap:4,minWidth:0,flex:"1 1 auto",overflow:"hidden"}}>
          {props.onMenu && !guest ? <button onClick={props.onMenu} aria-label="Menu" style={{...iconBtn,width:32,flexShrink:0}}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={T1} strokeWidth="2.2" strokeLinecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
          </button> : null}
          <BrandLogo size={narrow ? 24 : 26} fontSize={narrow ? 14 : 16}/>
          {!guest ? <MarketStatusDot size={8}/> : null}
        </div>
        <div style={{display:"flex",alignItems:"center",gap:2,flexShrink:0}}>
          {!guest ? <MicNavButton onClick={function(){setTab("voice");}} color={T1} style={iconBtn}/> : null}
          {!guest ? <button onClick={function(){setTab("search");}} aria-label="Search" style={iconBtn}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T1} strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          </button> : null}
          {!guest ? <button onClick={function(){setTab("alerts");}} aria-label="Alerts" style={iconBtn}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T1} strokeWidth="2" strokeLinecap="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
            {armedRules>0 ? <span style={{position:"absolute",top:7,right:8,width:7,height:7,borderRadius:"50%",background:RED,border:"1px solid "+BG}}></span> : null}
          </button> : null}
          <button onClick={function(){ theme.setTheme(isDark ? "light" : "dark"); }} aria-label={isDark ? "Switch to Light" : "Switch to Dark"} style={iconBtn}>
            {isDark ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T1} strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T1} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/></svg>
            )}
          </button>
          {guest ? <span style={{marginLeft:4,display:"flex"}}><AuthButton short={narrow} height={28} fontSize={11} onClick={props.onLogin}/></span> : null}
        </div>
      </div>

      {!guest ? <MainNav variant="row" tab="home" setTab={setTab} isAdmin={props.isAdmin} onMore={props.onMenu}/> : null}

      {/* INDEX STRIP + NEWS + MARKET INTELLIGENCE */}
      <div style={{padding:"8px 10px 0",boxSizing:"border-box",display:"flex",flexDirection:"column",gap:10}}>
        {!guest ? <TickerBar mm={mm} setTab={setTab}/> : null}
        {!guest ? <MarketNewsTicker compact={true} radius={8} mb={0}/> : null}
        <HomeHub variant="mobile" mm={mm} setTab={setTab} onStock={props.onStock} onScalp={props.onScalp} onOptions={props.onOptions} user={props.user} isPrem={props.isPrem} isAdmin={props.isAdmin} onLogin={props.onLogin}/>
      </div>
    </div>
  );
}
