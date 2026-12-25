import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { landingText } from "./homeLandingLang";
import { BRAND } from "../../brand/brandMark";
import { BrandMark, BrandWordmark } from "../../components/BrandLogo";
import { LandingFeatureGrid, LandingWhy } from "./HomeLandingSections";

// BreakoutPro - home/HomeLanding.jsx
// The ONE screen a signed-out visitor sees when the app opens (Dec 24, his ask:
// "App open cheyagane rendu screens vastunnayi, okkate chey"). There is no
// splash screen any more: a signed-in user opens straight onto Home, everyone
// else opens straight onto this page. App.jsx draws it full page, with no app
// header, so the logo shows only once.
//   First screen (fills the window): his blue B + BREAKOUT PRO, his 4 lines
//   word for word, one big blue "Start Free" button (opens Create Account)
//   and under it "Already have an account? Login" (opens Login).
//   Below the first screen, on scroll: the feature cards and the "why" row.
// No tagline, no "serious traders", no "Powerful features" or "Everything a
// trader needs" titles, no loading bar, no market data before login.
// props: onStart (Start Free), onLogin (Login), variant ("mobile" | "tablet" | "laptop" | "desktop")
// Rules: no backtick, no triple-equals, ASCII only.

// His four lines under the logo (Dec 24), in English (Dec 25, his ask: the app is English only).
export var LANDING_LINES = [
  "Live market data in one app.",
  "Breakout scanners, options data, smart alerts.",
  "Practise with paper trading, learn with a journal.",
  "No tips. No noise. Only real data."
];

export var START_LABEL = "Start Free";
export var LOGIN_ASK = "Already have an account?";
export var LOGIN_LABEL = "Login";

export default function HomeLanding(props){
  var c = useTheme().c;
  var tx = landingText(useLang());
  var mobile = props.variant == "mobile";
  var tablet = props.variant == "tablet";
  var onLogin = function(){ if(props.onLogin) props.onLogin(); };
  var onStart = function(){ if(props.onStart) props.onStart(); else onLogin(); };

  return (
    <div data-testid="home-landing" style={{width:"100%",minHeight:"100vh",background:c.bg,color:c.text1,fontFamily:"Inter,Arial,sans-serif",boxSizing:"border-box"}}>
      <section data-testid="landing-hero" style={{minHeight:"100vh",boxSizing:"border-box",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",textAlign:"center",padding:mobile ? "32px 22px" : "48px 24px"}}>
        <div data-testid="landing-logo" style={{display:"flex",alignItems:"center",justifyContent:"center",gap:mobile ? 12 : 16}}>
          <BrandMark size={mobile ? 46 : 64}/>
          <BrandWordmark fontSize={mobile ? 26 : 36}/>
        </div>
        <div data-testid="landing-lines" style={{display:"flex",flexDirection:"column",gap:mobile ? 8 : 10,marginTop:mobile ? 26 : 34,maxWidth:560}}>
          {LANDING_LINES.map(function(l, i){
            var last = i == LANDING_LINES.length - 1;
            return (
              <div key={i} style={{fontSize:mobile ? 16 : 19,lineHeight:1.45,textWrap:"balance",fontWeight:last ? 800 : 600,color:last ? c.text1 : c.text2,marginTop:last ? (mobile ? 6 : 8) : 0}}>{l}</div>
            );
          })}
        </div>
        <div style={{width:"100%",maxWidth:mobile ? 360 : 380,marginTop:mobile ? 34 : 42}}>
          <button type="button" data-testid="landing-start" onClick={onStart}
            style={{width:"100%",height:mobile ? 54 : 58,border:"none",borderRadius:14,background:BRAND.logoBlue,color:"#FFFFFF",fontSize:mobile ? 18 : 19,fontWeight:800,letterSpacing:0.2,cursor:"pointer",fontFamily:BRAND.headFont,boxShadow:"0 8px 24px rgba(37,99,235,0.28)"}}>
            {START_LABEL}
          </button>
          <div data-testid="landing-login" style={{marginTop:16,fontSize:mobile ? 14 : 15,color:c.text2,fontWeight:500}}>
            {LOGIN_ASK}{" "}
            <button type="button" onClick={onLogin}
              style={{background:"none",border:"none",padding:0,color:BRAND.logoBlue,fontSize:"inherit",fontWeight:800,cursor:"pointer",fontFamily:"inherit"}}>{LOGIN_LABEL}</button>
          </div>
        </div>
      </section>

      <div data-testid="landing-below" style={{width:"100%",maxWidth:1120,margin:"0 auto",boxSizing:"border-box",padding:mobile ? "8px 14px 32px" : "8px 24px 48px",display:"flex",flexDirection:"column",gap:mobile ? 22 : 28}}>
        <LandingFeatureGrid mobile={mobile} tablet={tablet} onLogin={onLogin}/>
        <LandingWhy title={tx.why} mobile={mobile} items={[tx.w1, tx.w2, tx.w3, tx.w4, tx.w5]}/>
        <div style={{fontSize:11,color:c.text3,textAlign:"center",lineHeight:1.5}}>
          Analysis &amp; education only. Not a broker, not SEBI registered, not investment advice.
        </div>
      </div>
    </div>
  );
}
