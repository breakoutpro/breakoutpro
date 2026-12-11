import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { modeText } from "./homeModeLang";
import { SENT_YELLOW, TNUM } from "./HomeUi";

// BreakoutPro - home/HomeBreadthBar.jsx
// Compact Advance / Decline bar that sits right under the index ticker on
// Mobile and the Tablet/Laptop/Desktop Pro terminal.
// Data: scan.breadth from /api/scanner-data = up / down / unchanged count of
// the scanned top 20 NIFTY 50 stocks for the latest session (daily candles).
// It is labelled as such - it is NOT whole-exchange breadth. No data ->
// honest unavailable line, never a made-up split.
// props: scan (useScannerData), radius, mb
// Rules: no backtick, no triple-equals, ASCII only.

export default function HomeBreadthBar(props){
  var c = useTheme().c;
  var tx = modeText(useLang());
  var scan = props.scan || {state:"loading"};
  var b = scan.breadth;
  var has = b && b.total > 0;

  var verdict = null, vcol = c.text2;
  if(has){
    var ratio = b.dec > 0 ? b.adv / b.dec : (b.adv > 0 ? 99 : 1);
    if(ratio >= 1.5){ verdict = tx.strong; vcol = c.up; }
    else if(ratio <= 0.67){ verdict = tx.weak; vcol = c.down; }
    else { verdict = tx.mixed; vcol = SENT_YELLOW; }
  }
  var advW = has ? (b.adv / b.total * 100) : 0;
  var unchW = has ? (b.unch / b.total * 100) : 0;
  var decW = has ? (b.dec / b.total * 100) : 0;

  return (
    <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:props.radius||8,padding:"6px 10px",marginBottom:props.mb==null?8:props.mb,boxSizing:"border-box",width:"100%",minWidth:0}}>
      <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",gap:8,marginBottom:4}}>
        <span style={{fontSize:11,fontWeight:800,color:c.text1,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",minWidth:0}}>{tx.breadthTitle}</span>
        {verdict ? <span style={{fontSize:10,fontWeight:800,color:vcol,whiteSpace:"nowrap"}}>{verdict}</span> : null}
      </div>
      {has ? (
        <div>
          <div style={{display:"flex",height:8,borderRadius:4,overflow:"hidden",background:c.border}} role="img" aria-label={tx.adv+" "+b.adv+", "+tx.dec+" "+b.dec+", "+tx.unch+" "+b.unch}>
            <div style={{width:advW+"%",background:c.up}}></div>
            <div style={{width:unchW+"%",background:c.text3}}></div>
            <div style={{width:decW+"%",background:c.down}}></div>
          </div>
          <div style={{display:"flex",justifyContent:"space-between",gap:6,marginTop:3,fontSize:10,fontWeight:700,...TNUM}}>
            <span style={{color:c.up,whiteSpace:"nowrap"}}>{tx.adv} {b.adv}</span>
            <span style={{color:c.text3,whiteSpace:"nowrap"}}>{tx.unch} {b.unch}</span>
            <span style={{color:c.down,whiteSpace:"nowrap"}}>{tx.dec} {b.dec}</span>
          </div>
          <div style={{fontSize:9,color:c.text3,marginTop:2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{tx.breadthSub}</div>
        </div>
      ) : (
        <div style={{fontSize:10,color:c.text2}}>{scan.state=="loading" ? tx.loading : tx.unavailable}</div>
      )}
    </div>
  );
}
