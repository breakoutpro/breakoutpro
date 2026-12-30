import { useState } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useResponsive } from "../hooks/useResponsive";
import { useStockSearch } from "../market/instruments";
import BrandLogo from "./BrandLogo";
import MarketStatusDot from "./MarketStatusDot";
import MainNav from "./MainNav";
import LangPicker from "./LangPicker";
import AuthButton from "./AuthButton";
import { MicNavButton } from "../voice/CopilotParts";
import { headerBg, BellIcon, GetProButton, ThemeSwitch } from "./AppHeader";

// BreakoutPro - components/GlobalHeader.jsx
// The laptop / desktop top bar (1024 px and wider).
// Dec 24 (his ask, Bloomberg India + Investing.com look): two clean rows.
//   Row 1 (black bar, Light and Dark): B BREAKOUT PRO logo + market dot | search | voice, bell,
//         orange "Get Pro" (hidden for Pro members), theme switch, profile
//   Row 2 (page colour): the tab row Home | Markets | Scanner | Options | FII/DII | News | More
// A visitor sees only row 1 with the theme switch and Login / Sign Up.
// headerLayout(winW) keeps everything inside the window at 100% zoom from 1024 px up.
// Rules: no backtick, no triple-equals, ASCII only.

export function headerLayout(winW){
  var w = winW || 1366;
  return {
    padX: w < 1180 ? 12 : 20,
    gap: w < 1180 ? 8 : 12,
    logoCompact: false,
    searchMin: w < 1180 ? 170 : 220,
    searchMax: w < 1440 ? 300 : 360,
    placeholder: w < 1180 ? "Search stocks..." : "Search any NSE stock...",
    navPad: w < 1180 ? "6px 7px" : (w < 1366 ? "7px 9px" : "7px 11px"),
    navFont: w < 1180 ? 13 : 13.5
  };
}

function IconBtn(props){
  var c = useTheme().c;
  return (
    <button type="button" onClick={props.onClick} onBlur={props.onBlur} title={props.title} aria-label={props.title}
      style={{width:32,height:32,flexShrink:0,display:"inline-flex",alignItems:"center",justifyContent:"center",background:"none",
        border:props.bordered ? "1px solid #3A4558" : "none",borderRadius:8,cursor:"pointer",color:"#FFFFFF",padding:0,fontFamily:"inherit"}}>
      {props.children}
    </button>
  );
}

export default function GlobalHeader(props){
  var theme = useTheme();
  var c = theme.c;
  var L = headerLayout(useResponsive().winW);
  var [query, setQuery] = useState("");
  var [open, setOpen] = useState(false);
  var [profileOpen, setProfileOpen] = useState(false);
  var results = useStockSearch(query, 8).hits;
  var BD2 = c.border2, T1 = c.text1, T2 = c.text2, T3 = c.text3, BLUE = c.blue;
  function selectStock(s){ props.onSelectStock(s); setQuery(""); }

  return (
    <div style={{flexShrink:0,width:"100%"}}>
    <div data-testid="global-header" style={{height:46,display:"flex",alignItems:"center",padding:"0 " + L.padX + "px",gap:L.gap,background:headerBg(c),width:"100%",boxSizing:"border-box",minWidth:0}}>
      <div style={{display:"flex",alignItems:"center",gap:8,flexShrink:0}}>
        <BrandLogo size={28} fontSize={17} textColor="#FFFFFF" onClick={function(){ props.setTab("home"); }}/>
        <MarketStatusDot/>
      </div>
      <div style={{flex:"1 1 auto",minWidth:0,display:"flex",justifyContent:"flex-end"}}>
        {props.user ? <div style={{position:"relative",flex:"1 1 " + L.searchMax + "px",minWidth:L.searchMin,maxWidth:L.searchMax}}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9AA4B5" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"
            style={{position:"absolute",left:11,top:"50%",transform:"translateY(-50%)",pointerEvents:"none"}}><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input
            value={query}
            aria-label="Search any NSE stock"
            onChange={function(e){ setQuery(e.target.value); }}
            onFocus={function(){ setOpen(true); }}
            onBlur={function(){ setTimeout(function(){ setOpen(false); }, 150); }}
            placeholder={L.placeholder}
            style={{width:"100%",boxSizing:"border-box",background:"#1B212C",border:"1px solid #2E3746",borderRadius:6,padding:"8px 10px 8px 31px",color:"#FFFFFF",fontSize:13,fontFamily:"inherit",outline:"none",textOverflow:"ellipsis"}}
          />
          {open && results.length > 0 ? (
            <div style={{position:"absolute",top:"110%",left:0,minWidth:"100%",width:320,maxWidth:"80vw",background:c.card,border:"1px solid " + c.border,borderRadius:8,overflow:"hidden",zIndex:30,boxShadow:"0 8px 24px rgba(0,0,0,0.25)"}}>
              {results.map(function(s){
                return (
                  <div key={s.sym} onMouseDown={function(){ selectStock(s); }} style={{padding:"8px 14px",cursor:"pointer",display:"flex",justifyContent:"space-between",borderBottom:"1px solid " + BD2}}>
                    <span style={{fontSize:12,fontWeight:700,color:T1}}>{s.sym}</span>
                    <span style={{fontSize:11,color:T2,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",marginLeft:10}}>{s.name}</span>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div> : null}
      </div>
      {/* RIGHT: theme, voice, alerts, profile (and Get Pro). flexShrink 0: always fully inside the window. */}
      <div style={{display:"flex",alignItems:"center",gap:4,flexShrink:0}}>
        {props.user ? <MicNavButton onClick={function(){ props.setTab("voice"); }} color="#FFFFFF" style={{width:34,height:34}}/> : null}
        {props.user ? <IconBtn onClick={function(){ props.setTab("alerts"); }} title="Alerts"><BellIcon size={19}/></IconBtn> : null}
        {props.user && !props.isPrem ? <span style={{margin:"0 4px",display:"flex"}}><GetProButton onClick={function(){ props.setTab("sub"); }} height={32}/></span> : null}
        <LangPicker color="#FFFFFF" height={32}/>
        <ThemeSwitch/>
        {!props.user ? <AuthButton onClick={props.onLogin}/> : (
          <div style={{position:"relative",flexShrink:0}}>
            <IconBtn onClick={function(){ setProfileOpen(function(p){ return !p; }); }} onBlur={function(){ setTimeout(function(){ setProfileOpen(false); }, 150); }} title="Profile">
              <span style={{width:26,height:26,borderRadius:"50%",background:BLUE,color:"#FFFFFF",fontSize:12,fontWeight:900,display:"inline-flex",alignItems:"center",justifyContent:"center"}}>{(props.user.name || "U")[0].toUpperCase()}</span>
            </IconBtn>
            {profileOpen ? (
              <div style={{position:"absolute",top:"130%",right:0,minWidth:200,background:c.card,border:"1px solid " + c.border,borderRadius:10,overflow:"hidden",zIndex:30,boxShadow:"0 8px 24px rgba(0,0,0,0.25)"}}>
                <div style={{display:"flex",alignItems:"center",gap:10,padding:"12px 14px",borderBottom:"1px solid " + BD2}}>
                  <div style={{width:32,height:32,borderRadius:"50%",background:BLUE,display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:900,color:"#FFFFFF",flexShrink:0}}>{(props.user.name || "U")[0].toUpperCase()}</div>
                  <div style={{minWidth:0}}>
                    <div style={{fontSize:12,fontWeight:800,color:T1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{props.user.name}</div>
                    <div style={{fontSize:11,color:T3}}>{props.user.phone}</div>
                  </div>
                </div>
                <button onMouseDown={function(){ props.setTab("profile"); }} style={{width:"100%",boxSizing:"border-box",background:"none",border:"none",textAlign:"left",padding:"10px 14px",color:T2,fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>View Profile</button>
                <button onMouseDown={function(){ props.setTab("account"); }} style={{width:"100%",boxSizing:"border-box",background:"none",border:"none",textAlign:"left",padding:"10px 14px",color:T2,fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>Settings &amp; Subscription</button>
                <button onMouseDown={props.onLogout} style={{width:"100%",boxSizing:"border-box",background:"rgba(239,68,68,0.08)",border:"none",textAlign:"left",padding:"10px 14px",color:c.down,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>Logout</button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
    {props.user ? <MainNav variant="header" tab={props.tab} setTab={props.setTab} isAdmin={props.isAdmin} font={L.navFont} padX={L.padX} onLogout={props.onLogout}/> : null}
    </div>
  );
}
