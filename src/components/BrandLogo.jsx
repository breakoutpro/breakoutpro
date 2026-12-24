import { useTheme } from "../theme/ThemeProvider";
import { brandMarkSvg, brandMarkWidth, BRAND } from "../brand/brandMark";

// BreakoutPro - components/BrandLogo.jsx
// The ONE brand mark used in every header (desktop GlobalHeader, mobile Home
// header, TopBar, side menu), the splash, the login screen and the daily
// market banner: his blue "B" with the two speed dashes, cut out on a
// transparent background (Dec 24, his logo; no blue square inside the app),
// drawn from src/brand/brandMark.js, next to the "BREAKOUT PRO" wordmark with
// PRO in the same logo blue.
// props: size (icon height px, default 26), fontSize, onClick, compact (icon only),
//        tagline (show "Trade smarter. Learn faster. Grow bigger." under it)
// Rules: no backtick, no triple-equals, ASCII only.

export function BrandMark(props){
  var s = props.size || 26;
  // Same B the server posters and the app icons draw, so every logo matches.
  return (
    <span aria-hidden="true" data-testid="brand-mark" style={{width:brandMarkWidth(s),height:s,flexShrink:0,display:"block",lineHeight:0}}
      dangerouslySetInnerHTML={{__html:brandMarkSvg(s)}}/>
  );
}

// "BREAKOUT PRO": the heading font (BRAND.headFont), heavy, uppercase, PRO in
// his logo blue.
export function BrandWordmark(props){
  var c = useTheme().c;
  var fs = props.fontSize || 18;
  return (
    <span data-testid="brand-wordmark" style={{fontSize:fs,fontWeight:800,letterSpacing:0.3,lineHeight:1,whiteSpace:"nowrap",textTransform:"uppercase",fontFamily:BRAND.headFont}}>
      <span style={{color:props.color || c.text1}}>Breakout</span><span style={{color:BRAND.logoBlue}}> Pro</span>
    </span>
  );
}

export default function BrandLogo(props){
  var c = useTheme().c;
  var s = props.size || 26;
  var fs = props.fontSize || Math.round(s * 0.66);
  return (
    <div onClick={props.onClick} role={props.onClick ? "button" : undefined} aria-label="Breakout Pro home"
      style={{display:"flex",alignItems:"center",gap:Math.round(s * 0.34),cursor:props.onClick ? "pointer" : "default",flexShrink:0,userSelect:"none",minWidth:0}}>
      <BrandMark size={s}/>
      {props.compact ? null : (
        <span style={{display:"flex",flexDirection:"column",gap:Math.max(3, Math.round(fs * 0.22)),minWidth:0}}>
          <BrandWordmark fontSize={fs} color={props.textColor}/>
          {props.tagline ? <span style={{fontSize:Math.max(9, Math.round(fs * 0.36)),fontWeight:700,letterSpacing:0.8,textTransform:"uppercase",color:c.text2,whiteSpace:"nowrap"}}>{BRAND.tagline}</span> : null}
        </span>
      )}
    </div>
  );
}
