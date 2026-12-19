import { useTheme } from "../theme/ThemeProvider";
import TickerBar from "./TickerBar";
import { useSharedMood } from "../state/sharedMood";
import BrandLogo from "./BrandLogo";
import AuthButton from "./AuthButton";
import { MicNavButton } from "../voice/CopilotParts";
import { useResponsive } from "../hooks/useResponsive";


export default function TopBar(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks
  // above so this bar actually switches with the selected theme.
  var BG = theme.c.bg, BD = theme.c.border, BLUE=theme.c.blue, T1 = theme.c.text1, T3 = theme.c.text3;
  var isDark = theme.c.text1=="#FFFFFF";
  var onMenu=props.onMenu||function(){};
  var setTab=props.setTab||function(){};
  // Signed out: the profile icon becomes a Login / Sign Up button that opens the login modal.
  var guest = !props.user && !!props.onLogin;
  var bp = useResponsive().breakpoint;
  var narrow = bp=="xs" || bp=="sm" || theme.winW < 560;
  var mm = useSharedMood();

  return (
    <div style={{background:BG,borderBottom:"1px solid "+BD,padding:"8px 10px",boxSizing:"border-box",width:"100%"}}>
      {/* Logo on the left, actions grouped on the right. The left group may shrink;
          the right group never does, so nothing is cut off at the right edge. */}
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:6}}>
        <div style={{display:"flex",alignItems:"center",gap:narrow ? 6 : 12,minWidth:0,flex:"1 1 auto",overflow:"hidden"}}>
          <button onClick={onMenu} style={{background:"none",border:"none",padding:4,cursor:"pointer",flexShrink:0}}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={T1} strokeWidth="2.2" strokeLinecap="round">
              <line x1="3" y1="6" x2="21" y2="6"/>
              <line x1="3" y1="12" x2="21" y2="12"/>
              <line x1="3" y1="18" x2="21" y2="18"/>
            </svg>
          </button>
          <BrandLogo size={narrow ? 22 : 26} fontSize={narrow ? 14 : 17} onClick={function(){setTab("home");}}/>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:narrow ? 6 : 10,flexShrink:0,position:"relative"}}>
          {/* Scalper lives only in the bottom navigation bar (one button app-wide). */}
          <button onClick={function(){theme.setTheme(isDark?"light":"dark");}} aria-label="Toggle theme" style={{background:"none",border:"1px solid "+BD,borderRadius:6,width:26,height:26,padding:0,cursor:"pointer",color:T1,fontSize:13}}>{isDark?"\u2600":"\u263E"}</button>
          {!guest ? <MicNavButton onClick={function(){setTab("voice");}} color={T1}/> : null}
          {!guest ? <button onClick={function(){setTab("search");}} aria-label="Search" style={{background:"none",border:"none",padding:4,cursor:"pointer"}}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T1} strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          </button> : null}
          <button onClick={function(){setTab("alerts");}} style={{background:"none",border:"none",padding:4,cursor:"pointer",position:"relative"}}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T1} strokeWidth="2" strokeLinecap="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
            <div style={{position:"absolute",top:1,right:1,width:5,height:5,borderRadius:"50%",background:BLUE,border:"1px solid "+BG}}/>
          </button>
          {guest ? <AuthButton short={true} height={26} fontSize={11} onClick={props.onLogin}/> : (
          <button onClick={function(){setTab("profile");}} style={{background:"none",border:"none",padding:4,cursor:"pointer"}}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={T1} strokeWidth="2" strokeLinecap="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
          </button>
          )}
        </div>
      </div>
      {/* Ticker sub-bar: market status pill + slim index ticker. */}
      <div style={{marginTop:8}}><TickerBar mm={mm} setTab={setTab}/></div>
    </div>
  );
}
