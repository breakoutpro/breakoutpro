import { useTheme } from "../theme/ThemeProvider";

// BreakoutPro - components/AuthButton.jsx
// The one "Login / Sign Up" button shown in every header (desktop
// GlobalHeader, mobile Home header, TopBar, tablet Home) while nobody is
// signed in. It only opens the login modal; it never navigates.
// props: onClick, short (true = "Login" only, for narrow phone headers),
//        height (px, default 30), fontSize (default 12)
// Rules: no backtick, no triple-equals, ASCII only, colours from useTheme().

export default function AuthButton(props){
  var c = useTheme().c;
  var h = props.height || 30;
  var fs = props.fontSize || 12;
  return (
    <button type="button" onClick={props.onClick} data-testid="auth-button" aria-label="Login or sign up"
      style={{height:h,boxSizing:"border-box",padding:"0 " + (props.short ? 10 : 14) + "px",borderRadius:h / 2,border:"1px solid " + c.blue,
        background:c.blue,color:"#fff",fontSize:fs,fontWeight:800,cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap",flexShrink:0,
        display:"flex",alignItems:"center",justifyContent:"center",letterSpacing:0.2}}>
      {props.short ? "Login" : "Login / Sign Up"}
    </button>
  );
}
