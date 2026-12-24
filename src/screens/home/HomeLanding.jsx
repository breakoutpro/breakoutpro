import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { landingText } from "./homeLandingLang";
import { BRAND } from "../../brand/brandMark";
import { FeatureGlyph } from "../../brand/FeatureIcons";
import { Accent, LandingFeatureGrid, LandingWhy } from "./HomeLandingSections";

// BreakoutPro - home/HomeLanding.jsx
// Pre-login Home. Dec 18 follow-up (his feedback on the concept build):
// short, simple and the same on phone and laptop. "About the app" comes
// first, with no market data before login:
//   1 hero: brand tagline, "All-in-one trading platform for serious
//     traders", one short line, 4 icon pills
//   2 "Powerful features for traders": 8 feature tiles (real features only)
//   3 "Why traders choose Breakout Pro?" in one row
// No index ticker, breaking news, market snapshot or daily poster here:
// those show after login (poster for admins only). No Login button here
// either: the one Login button is in the header. A feature tile tap opens
// the login too, because every tool needs login.
// props: onLogin, variant ("mobile" | "tablet" | "laptop" | "desktop")
// Rules: no backtick, no triple-equals, ASCII only.

export function topMovers(movers, n){
  return (movers || []).filter(function(r){
    return r && r.sym && typeof r.chgPct == "number" && isFinite(r.chgPct) && r.chgPct != 0;
  }).slice().sort(function(a, b){ return Math.abs(b.chgPct) - Math.abs(a.chgPct); }).slice(0, n || 3);
}

export default function HomeLanding(props){
  var c = useTheme().c;
  var tx = landingText(useLang());
  var mobile = props.variant == "mobile";
  var tablet = props.variant == "tablet";
  var onLogin = function(){ if(props.onLogin) props.onLogin(); };
  var pills = [["realtime", tx.p1], ["advanced", tx.p2], ["analytics", tx.p3], ["learn", tx.p4]];

  return (
    <div data-testid="home-landing" style={{width:"100%",maxWidth:1120,margin:"0 auto",boxSizing:"border-box",padding:mobile ? "14px 2px 24px" : "18px 8px 28px",display:"flex",flexDirection:"column",gap:mobile ? 22 : 28}}>
      <div data-testid="landing-hero" style={{textAlign:"center",position:"relative"}}>
        <div aria-hidden="true" style={{position:"absolute",left:"50%",top:-40,transform:"translateX(-50%)",width:mobile ? 280 : 520,height:mobile ? 180 : 240,borderRadius:"50%",background:c.blueSoft,filter:"blur(48px)",pointerEvents:"none"}}></div>
        <div style={{position:"relative"}}>
          <div style={{display:"inline-block",fontSize:mobile ? 10.5 : 12,fontWeight:800,letterSpacing:1.4,textTransform:"uppercase",color:c.blue,background:c.blueSoft,border:"1px solid " + c.border,borderRadius:999,padding:mobile ? "5px 11px" : "6px 14px",marginBottom:mobile ? 12 : 16}}>{tx.eyebrow}</div>
          <h1 aria-label={tx.title} style={{margin:0,fontFamily:BRAND.headFont,fontWeight:800,letterSpacing:mobile ? -0.6 : -1.2,lineHeight:1.08,color:c.text1}}>
            <span style={{display:"block",fontSize:mobile ? 26 : 42}}>{tx.t1}</span>
            <span style={{display:"block",fontSize:mobile ? 30 : 50,marginTop:2}}><Accent text={tx.t2} color={c.blue}/></span>
          </h1>
          <div style={{fontSize:mobile ? 14 : 17,color:c.text2,fontWeight:500,lineHeight:1.5,margin:mobile ? "12px auto 0" : "16px auto 0",maxWidth:620}}>
            <Accent text={tx.short} color={c.up}/>
          </div>
          <div data-testid="landing-pills" style={{display:"flex",flexWrap:"wrap",justifyContent:"center",gap:mobile ? 8 : 12,marginTop:mobile ? 14 : 20}}>
            {pills.map(function(p){
              return (
                <span key={p[0]} style={{display:"inline-flex",alignItems:"center",gap:7,fontSize:mobile ? 11.5 : 13,fontWeight:800,color:c.text1,background:c.card,border:"1px solid " + c.border,borderRadius:10,padding:mobile ? "7px 10px" : "8px 13px"}}>
                  <FeatureGlyph id={p[0]} size={mobile ? 16 : 18} color={BRAND.logoBlue} stroke={2}/>{p[1]}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      <LandingFeatureGrid title={tx.feat} mobile={mobile} tablet={tablet} onLogin={onLogin}/>
      <LandingWhy title={tx.why} mobile={mobile} items={[tx.w1, tx.w2, tx.w3, tx.w4, tx.w5]}/>
    </div>
  );
}
