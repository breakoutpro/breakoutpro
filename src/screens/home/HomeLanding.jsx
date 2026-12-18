import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { landingText, accentParts } from "./homeLandingLang";
import { breadthBadge } from "./homeHubModel";
import { signedNum } from "./homeCleanModel";
import HomeDailyBanner from "./HomeDailyBanner";
import { num, NUMF } from "./HomeUi";
import { FeatureGlyph } from "../../brand/FeatureIcons";
import { LandingNoise, LandingFeatures, LandingNeeds, LandingWhy, LandingStart } from "./HomeLandingSections";

// BreakoutPro - home/HomeLanding.jsx
// Pre-login Home. Dec 18: rebuilt to the Breakout Pro concept look (dark
// navy, blue accent, bold uppercase headings):
//   1 hero: "All-in-one trading platform for serious traders", the brand
//     tagline, 4 icon pills, one "Login / Get Started Free" button and the
//     Pro tools as locked chips (each opens login)
//   2 one small Market snapshot panel: NIFTY 50 breadth bar + top 3 movers,
//     with the Daily Market Banner bar (download / share) under it
//   3 "No tips. No noise. Just powerful data & tools." bar
//   4 "Powerful features for traders" list (real features only) beside
//     "Why traders choose Breakout Pro?" and the "Free to start" button
//   5 "Everything a trader needs" icon row
// Sections 3 to 5 live in HomeLandingSections.jsx. The index ticker and the
// breaking news ticker sit above it (layout files). The full pro workspace
// shows only after login (HomeHub).
// DATA: the shared live scanner store (breadth + movers). Missing data ->
// "Data unavailable", nothing invented.
// props: scan, onLogin, onStock(sym), variant ("mobile" | "tablet" | ...)
// Rules: no backtick, no triple-equals, ASCII only.

export function topMovers(movers, n){
  return (movers || []).filter(function(r){
    return r && r.sym && typeof r.chgPct == "number" && isFinite(r.chgPct) && r.chgPct != 0;
  }).slice().sort(function(a, b){ return Math.abs(b.chgPct) - Math.abs(a.chgPct); }).slice(0, n || 3);
}

// Pro tools shown as locked chips before login. Each chip opens login.
var LOCKED_FEATURES = ["Scalping", "F&O Options Lab", "Swing scans", "Delivery research", "Learn for beginners", "Breakout Radar", "Voice Co-Pilot"];

function LockIcon(props){
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke={props.color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="11" width="14" height="10" rx="2"></rect>
      <path d="M8 11V7a4 4 0 0 1 8 0v4"></path>
    </svg>
  );
}

export default function HomeLanding(props){
  var c = useTheme().c;
  var tx = landingText(useLang());
  var scan = props.scan || { state:"loading" };
  var mobile = props.variant == "mobile";
  var onStock = props.onStock || function(){};
  var bd = breadthBadge(scan.breadth);
  var movers = topMovers(scan.movers, 3);
  var na = scan.state == "loading" ? tx.loading : tx.na;

  var cta = (
    <button type="button" data-testid="landing-cta" onClick={function(){ if(props.onLogin) props.onLogin(); }}
      style={{background:"linear-gradient(180deg, #3B8BFF 0%, #1D5BFF 100%)",color:"#FFFFFF",border:"none",borderRadius:10,padding:mobile ? "13px 18px" : "14px 28px",fontSize:15,fontWeight:900,letterSpacing:0.3,cursor:"pointer",fontFamily:"inherit",width:mobile ? "100%" : "auto",boxShadow:"0 6px 18px rgba(29,91,255,0.35)"}}>
      {tx.cta}
    </button>
  );

  var advPct = bd.total ? Math.round(bd.adv / bd.total * 100) : 0;
  var breadth = (
    <div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:8,marginBottom:6}}>
        <span style={{fontSize:12,fontWeight:700,color:c.text2}}>{tx.breadthT}</span>
        <span style={{fontSize:12,fontWeight:800,...NUMF}}>
          {bd.total ? <span><span style={{color:c.up}}>{bd.adv} {tx.up}</span><span style={{color:c.text3}}> / </span><span style={{color:c.down}}>{bd.dec} {tx.down}</span></span> : <span style={{color:c.text3}}>{na}</span>}
        </span>
      </div>
      <div aria-hidden="true" style={{display:"flex",height:6,borderRadius:3,overflow:"hidden",background:c.border}}>
        {bd.total ? <div style={{width:advPct + "%",background:c.up}}></div> : null}
        {bd.total ? <div style={{flex:1,background:c.down}}></div> : null}
      </div>
    </div>
  );

  var moverRows = movers.length ? movers.map(function(r){
    var p = signedNum(r.chgPct, 2);
    var col = r.chgPct > 0 ? c.up : c.down;
    return (
      <button key={r.sym} type="button" onClick={function(){ onStock(r.sym); }}
        style={{display:"grid",gridTemplateColumns:"minmax(0, 1fr) auto auto",gap:12,alignItems:"center",padding:"8px 0",background:"none",border:"none",borderTop:"1px solid "+c.border,cursor:"pointer",fontFamily:"inherit",textAlign:"left",color:c.text1,width:"100%"}}>
        <span style={{fontSize:13,fontWeight:800,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{r.sym}</span>
        <span style={{fontSize:13,color:c.text2,...NUMF}}>{num(r.ltp, 2)}</span>
        <span style={{fontSize:13,fontWeight:800,color:col,minWidth:60,textAlign:"right",...NUMF}}>{p}%</span>
      </button>
    );
  }) : <div style={{fontSize:12,color:c.text3,padding:"8px 0",borderTop:"1px solid "+c.border}}>{scan.state == "ok" ? tx.noMovers : na}</div>;

  var snapshot = (
    <div data-testid="landing-snapshot" style={{background:c.card,border:"1px solid "+c.border,borderRadius:12,padding:mobile ? "12px 14px" : "14px 18px",display:"flex",flexDirection:"column",gap:12,minWidth:0}}>
      <div style={{fontSize:11,fontWeight:800,letterSpacing:0.8,textTransform:"uppercase",color:c.text3}}>{tx.snapTitle}</div>
      {breadth}
      <div>
        <div style={{fontSize:12,fontWeight:700,color:c.text2,marginBottom:2}}>{tx.moversT}</div>
        {moverRows}
      </div>
      <div style={{fontSize:11,color:c.text3}}>{tx.scanNote}</div>
    </div>
  );

  var pills = [
    { id:"realtime", t:tx.p1 }, { id:"advanced", t:tx.p2 }, { id:"analytics", t:tx.p3 }, { id:"learn", t:tx.p4 }
  ];
  var hero = (
    <div style={{display:"flex",flexDirection:"column",gap:mobile ? 12 : 16,minWidth:0}}>
      <div style={{fontSize:mobile ? 11 : 12,fontWeight:800,letterSpacing:1.2,textTransform:"uppercase",color:c.text2}}>{tx.eyebrow}</div>
      <h1 aria-label={tx.title} style={{margin:0,fontWeight:900,textTransform:"uppercase",letterSpacing:-0.3,lineHeight:1.05,color:c.text1}}>
        <span style={{display:"block",fontSize:mobile ? 22 : 34}}>{tx.t1}</span>
        <span style={{display:"block",fontSize:mobile ? 32 : 54,marginTop:4}}>
          {accentParts(tx.t2).map(function(p, i){ return <span key={i} style={p.hl ? {color:c.blue} : null}>{p.t}</span>; })}
        </span>
      </h1>
      <div data-testid="landing-pills" style={{display:"grid",gridTemplateColumns:mobile ? "repeat(2, minmax(0, 1fr))" : "repeat(4, minmax(0, 1fr))",gap:mobile ? 8 : 10,maxWidth:640}}>
        {pills.map(function(p){
          return (
            <span key={p.id} style={{display:"flex",alignItems:"center",gap:8,minWidth:0}}>
              <FeatureGlyph id={p.id} size={mobile ? 24 : 28} color={c.text1}/>
              <span style={{fontSize:mobile ? 11.5 : 12,fontWeight:800,letterSpacing:0.4,textTransform:"uppercase",color:c.text1,lineHeight:1.2}}>{p.t}</span>
            </span>
          );
        })}
      </div>
      <p style={{margin:0,fontSize:mobile ? 14 : 16,lineHeight:1.55,color:c.text2,maxWidth:620}}>{tx.sub}</p>
      <div style={{marginTop:2}}>{cta}</div>
      <div data-testid="landing-features" style={{display:"flex",flexDirection:"column",gap:8,maxWidth:640}}>
        <span style={{fontSize:11,fontWeight:800,letterSpacing:0.8,textTransform:"uppercase",color:c.text3}}>{tx.unlockT}</span>
        <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
          {LOCKED_FEATURES.map(function(f){
            return (
              <button key={f} type="button" data-testid="landing-feature" aria-label={f + ", " + tx.unlockT} onClick={function(){ if(props.onLogin) props.onLogin(); }}
                style={{display:"inline-flex",alignItems:"center",gap:5,padding:"5px 10px",borderRadius:999,border:"1px solid "+c.border,background:c.card,color:c.text2,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap"}}>
                <LockIcon color={c.text3}/>{f}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  var onLogin = function(){ if(props.onLogin) props.onLogin(); };
  var wide = !mobile && props.variant != "tablet";
  var gap = mobile ? 14 : 20;
  return (
    <div data-testid="home-landing" style={{display:"flex",flexDirection:"column",gap:gap,padding:mobile ? "14px 2px 8px" : "32px 24px 24px",maxWidth:1200,width:"100%",margin:"0 auto",boxSizing:"border-box"}}>
      <div style={{display:"grid",gridTemplateColumns:wide ? "minmax(0, 1.35fr) minmax(320px, 1fr)" : "minmax(0, 1fr)",gap:mobile ? 16 : 40,alignItems:"center"}}>
        {hero}
        <div style={{display:"flex",flexDirection:"column",gap:10,minWidth:0}}>
          {snapshot}
          <HomeDailyBanner compact={mobile}/>
        </div>
      </div>
      <LandingNoise tx={tx} mobile={mobile}/>
      <div style={{display:"grid",gridTemplateColumns:wide ? "minmax(0, 1.5fr) minmax(300px, 1fr)" : "minmax(0, 1fr)",gap:gap,alignItems:"start"}}>
        <LandingFeatures tx={tx} mobile={mobile} onLogin={onLogin}/>
        <div style={{display:"flex",flexDirection:"column",gap:gap,minWidth:0}}>
          <LandingWhy tx={tx} mobile={mobile}/>
          <LandingStart tx={tx} mobile={mobile} onLogin={onLogin}/>
        </div>
      </div>
      <LandingNeeds tx={tx} mobile={mobile} onLogin={onLogin}/>
    </div>
  );
}
