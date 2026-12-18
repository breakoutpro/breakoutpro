import { useTheme } from "../theme/ThemeProvider";
import { t, useLang } from "../i18n/translations";

// BreakoutPro - DisclaimerTicker.jsx
// One disclaimer line at the bottom of every page (mounted once at the shell
// level, not per screen). Dec 18: static, wrapping text everywhere so the whole
// "We are NOT SEBI Registered" line is always readable, never scrolled away.
// Rules: no backtick, no triple-equals, ASCII.

var DISCLAIMER_EN = "We are NOT SEBI Registered. Content here is for educational purposes only. Please ask your financial advisor before you trade.";

export default function DisclaimerTicker(props){
  useLang();
  var DISCLAIMER_TEXT = t("c.disclaimer_ticker", DISCLAIMER_EN);
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  var BG = theme.c.card2, BD = theme.c.border, T3 = theme.c.text3;
  return (
    <div data-testid="disclaimer-wrap" role="note" style={{background:BG,borderTop:"1px solid "+BD,padding:"6px 16px 8px",boxSizing:"border-box",flexShrink:0,textAlign:"center",fontSize:props.wrap ? 10 : 11,lineHeight:1.35,color:T3,overflowWrap:"break-word",whiteSpace:"normal"}}>{DISCLAIMER_TEXT}</div>
  );
}
