// BreakoutPro - UpgradeModal.jsx
// "Upgrade to Breakout Pro" sheet shown when a free user tries to add a 3rd stock to the
// Smart Watchlist Bot. UI only: it charges nothing and starts no payment. "See Pro plans"
// opens the existing Go Premium page; "Not now" closes the sheet.
// Rules: no backtick, no triple-equals, ASCII only.

import { FREE_LIMIT } from "../hooks/useSmartWatch.js";

var BG = "#090d16", CARD = "#111827", BORDER = "#1e293b", T1 = "#FFFFFF", T2 = "#A0A7B4", BLUE = "#3B82F6", GOLD = "#D4AF37", GREEN = "#00e676";

var PERKS = [
  "Unlimited stocks in the Smart Watchlist Bot",
  "Candle + breakout alerts on 1m, 3m, 5m, 10m and 15m",
  "Voice and push alerts for every watched stock",
  "Range Intelligence for every stock: 3-month range and key levels"
];

export default function UpgradeModal(props){
  if(!props.open) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label="Upgrade to Breakout Pro" onClick={props.onClose}
      style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.72)", zIndex:9999, display:"flex", alignItems:"flex-end", justifyContent:"center" }}>
      <div onClick={function(e){ e.stopPropagation(); }}
        style={{ width:"100%", maxWidth:440, background:CARD, borderTop:"1px solid " + BORDER, borderLeft:"1px solid " + BORDER, borderRight:"1px solid " + BORDER,
          borderRadius:"20px 20px 0 0", padding:"22px 20px 26px", boxShadow:"0 -10px 40px rgba(0,0,0,0.6)", color:T1 }}>
        <div style={{ width:40, height:4, background:BORDER, borderRadius:4, margin:"0 auto 16px" }}/>
        <div style={{ display:"inline-flex", alignItems:"center", gap:6, background:"rgba(212,175,55,0.12)", border:"1px solid rgba(212,175,55,0.4)", borderRadius:20, padding:"4px 10px", marginBottom:10 }}>
          <span aria-hidden="true" style={{ color:GOLD, fontSize:12 }}>&#9733;</span>
          <span style={{ fontSize:11, fontWeight:800, color:GOLD, letterSpacing:1 }}>BREAKOUT PRO</span>
        </div>
        <div style={{ fontSize:20, fontWeight:900, marginBottom:6 }}>Upgrade to Breakout Pro</div>
        <div style={{ fontSize:13, color:T2, lineHeight:1.5, marginBottom:14 }}>
          The free plan watches {FREE_LIMIT} stocks. {props.symbol ? (props.symbol + " needs a Pro plan to join the bot.") : "Pro removes the limit."}
        </div>
        <div style={{ background:BG, border:"1px solid " + BORDER, borderRadius:12, padding:"12px 14px", marginBottom:16 }}>
          {PERKS.map(function(p){
            return <div key={p} style={{ display:"flex", gap:8, alignItems:"flex-start", padding:"5px 0", fontSize:13, color:T1 }}>
              <span aria-hidden="true" style={{ color:GREEN, fontWeight:900 }}>&#10003;</span><span>{p}</span>
            </div>;
          })}
        </div>
        <button onClick={props.onPlans}
          style={{ width:"100%", background:"linear-gradient(90deg, " + BLUE + ", #1d4ed8)", border:"none", borderRadius:12, padding:"14px", color:"#FFFFFF",
            fontSize:14, fontWeight:800, cursor:"pointer", fontFamily:"inherit", marginBottom:8 }}>See Pro plans</button>
        <button onClick={props.onClose}
          style={{ width:"100%", background:"transparent", border:"1px solid " + BORDER, borderRadius:12, padding:"12px", color:T2,
            fontSize:13, fontWeight:700, cursor:"pointer", fontFamily:"inherit" }}>Not now</button>
        <div style={{ fontSize:10, color:T2, textAlign:"center", marginTop:10, opacity:0.8 }}>Nothing is charged here. Plans and prices are on the next page.</div>
      </div>
    </div>
  );
}
