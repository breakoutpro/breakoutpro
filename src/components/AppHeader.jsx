import { useTheme } from "../theme/ThemeProvider";
import BrandLogo from "./BrandLogo";
import AuthButton from "./AuthButton";
import LangPicker from "./LangPicker";
import BellButton from "./BellButton";

// BreakoutPro - components/AppHeader.jsx
// Dec 24 (his ask, Bloomberg India + Investing.com look): the clean top header.
//   Left : B BREAKOUT PRO logo (tap = Home)
//   Right: notification bell (Dec 31: red number for today's watchlist alerts, BellButton.jsx), search icon and a crisp orange "Get Pro" button
// A black bar in Light and Dark mode, like the Bloomberg app. A Pro member sees no Get Pro
// button. A visitor (not logged in) sees the theme switch and the Login / Sign Up button.
// Used on phone and tablet by App.jsx; the laptop header (GlobalHeader) uses the same pieces.
// props: user, isPrem, setTab, onLogin, compact
// Rules: no backtick, no triple-equals, ASCII only.

export var HEADER_BG = { light:"#0B0E13", dark:"#0A0D13" };
export var PRO_ORANGE = "#FF7A1A";

export function headerBg(c){ return c.scheme == "dark" ? HEADER_BG.dark : HEADER_BG.light; }

export function BellIcon(props){
  return <svg width={props.size || 20} height={props.size || 20} viewBox="0 0 24 24" fill="none" stroke={props.color || "#FFFFFF"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>;
}
export function SearchIcon(props){
  return <svg width={props.size || 20} height={props.size || 20} viewBox="0 0 24 24" fill="none" stroke={props.color || "#FFFFFF"} strokeWidth="2.3" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>;
}

export function GetProButton(props){
  return (
    <button type="button" data-testid="get-pro" onClick={props.onClick}
      style={{height:props.height || 32,padding:"0 " + (props.padX || 14) + "px",background:PRO_ORANGE,color:"#111111",border:"none",borderRadius:4,fontSize:props.fontSize || 13.5,fontWeight:800,cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap",flexShrink:0,letterSpacing:0.1}}>Get Pro</button>
  );
}

export function ThemeSwitch(props){
  var theme = useTheme();
  var dark = theme.c.scheme == "dark";
  var col = props.color || "#FFFFFF";
  return (
    <button type="button" onClick={function(){ theme.setTheme(dark ? "light" : "dark"); }} aria-label={dark ? "Switch to Light" : "Switch to Dark"} title={dark ? "Switch to Light" : "Switch to Dark"}
      style={{width:34,height:34,display:"inline-flex",alignItems:"center",justifyContent:"center",background:"none",border:"none",cursor:"pointer",padding:0,flexShrink:0}}>
      {dark ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/></svg>
      )}
    </button>
  );
}

export default function AppHeader(props){
  var c = useTheme().c;
  var setTab = props.setTab || function(){};
  var guest = !props.user;
  var icon = {width:33,height:40,display:"inline-flex",alignItems:"center",justifyContent:"center",background:"none",border:"none",cursor:"pointer",padding:0,flexShrink:0};
  return (
    <header data-testid="app-header" style={{background:headerBg(c),height:56,display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,padding:"0 10px 0 14px",boxSizing:"border-box",flexShrink:0}}>
      <BrandLogo size={26} fontSize={16} textColor="#FFFFFF" onClick={function(){ setTab("home"); }}/>
      <div style={{display:"flex",alignItems:"center",gap:2,flexShrink:0}}>
        <LangPicker color="#FFFFFF" compact={true} height={40} fontSize={11.5}/>
        {guest ? <ThemeSwitch/> : null}
        {guest ? <span style={{marginLeft:4,display:"flex"}}><AuthButton short={true} height={30} fontSize={12} onClick={props.onLogin}/></span> : null}
        {!guest ? <BellButton setTab={setTab}/> : null}
        {!guest ? <button type="button" aria-label="Search" title="Search" onClick={function(){ setTab("search"); }} style={icon}><SearchIcon/></button> : null}
        {!guest && !props.isPrem ? <span style={{marginLeft:4,display:"flex"}}><GetProButton padX={10} onClick={function(){ setTab("sub"); }}/></span> : null}
      </div>
    </header>
  );
}
