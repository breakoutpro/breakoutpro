import { useTheme } from "../theme/ThemeProvider";
import { SEBI_TEXT } from "./LegalModals";

// BreakoutPro - screens/DisclaimerScreen.jsx
// Dec 24 (his ask): every page shows only one footer line ("For education only. Not SEBI-registered
// investment advice."). The full disclaimer lives here, under More > Disclaimer (the footer line
// opens it too). Same text as the Settings SEBI sheet (LegalModals.jsx), so there is one wording.
// props: onBack
// Rules: no backtick, no triple-equals, ASCII only.

export default function DisclaimerScreen(props){
  var c = useTheme().c;
  return (
    <div data-testid="disclaimer-screen" style={{ background:c.bg, minHeight:"100%", padding:"16px 16px 28px", boxSizing:"border-box", color:c.text1, fontFamily:"Inter,Arial,sans-serif", maxWidth:760, margin:"0 auto" }}>
      <div style={{ fontSize:20, fontWeight:900, letterSpacing:-0.2 }}>Disclaimer</div>
      <div style={{ fontSize:13, fontWeight:700, color:c.text2, marginTop:6 }}>For education only. Not SEBI-registered investment advice.</div>
      <div style={{ fontSize:14, color:c.text2, lineHeight:1.75, marginTop:14 }}>{SEBI_TEXT}</div>
      {props.onBack ? (
        <button type="button" onClick={props.onBack} style={{ marginTop:20, background:"none", border:"1px solid " + c.border, borderRadius:8, padding:"9px 14px", color:c.text1, fontSize:13, fontWeight:700, cursor:"pointer", fontFamily:"inherit" }}>Back</button>
      ) : null}
    </div>
  );
}
