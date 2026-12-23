import { EDUCATIONAL_TEXT } from "./DividendTrackerData";
import { useTheme } from "../theme/ThemeProvider";

// BreakoutPro - DividendTrackerPro.jsx
// Dividend Tracker. No live corporate-actions (dividend) source is connected yet, so the
// list says "Data unavailable" instead of showing invented companies or dates. The
// educational explainers (ex-date, record date, payment date, yield) stay.
// Rules: no backtick, no triple-equals, ASCII only.

function Explain(props){
  var c = useTheme().c;
  return (
    <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:16,padding:12,marginBottom:12}}>
      <div style={{fontSize:12,fontWeight:800,color:c.text2,marginBottom:8}}>{props.title.toUpperCase()}</div>
      <div style={{fontSize:12,color:c.text1,lineHeight:1.6}}>{props.text}</div>
    </div>
  );
}

export default function DividendTrackerPro(props){
  var c = useTheme().c;
  var onBack = props.onBack || function(){};
  return (
    <div style={{background:c.bg,minHeight:"100vh",fontFamily:"Inter,Arial,sans-serif",paddingBottom:40}}>
      <div style={{background:c.card,padding:"12px 16px",borderBottom:"1px solid "+c.border,display:"flex",alignItems:"center",gap:12}}>
        {props.embedded ? null : <button onClick={onBack} style={{background:c.card2,border:"none",borderRadius:8,width:44,height:44,color:c.text1,fontSize:16,cursor:"pointer"}}>&#8592;</button>}
        <div>
          <div style={{fontSize:18,fontWeight:800,color:c.text1}}>Dividend Tracker Pro</div>
          <div style={{fontSize:12,color:c.text2}}>Ex-dates, record dates and payouts</div>
        </div>
      </div>

      <div style={{padding:16}}>
        <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:12,padding:12,marginBottom:16,fontSize:12,color:c.text2}}>Data unavailable - no live source connected yet.</div>

        <div style={{fontSize:12,fontWeight:800,color:c.text2,marginBottom:12}}>EDUCATIONAL SECTION</div>
        <Explain title="What is a Dividend?" text={EDUCATIONAL_TEXT.whatIsDividend}/>
        <Explain title="Ex-Date" text={EDUCATIONAL_TEXT.exDate}/>
        <Explain title="Record Date" text={EDUCATIONAL_TEXT.recordDate}/>
        <Explain title="Payment Date" text={EDUCATIONAL_TEXT.paymentDate}/>
        <Explain title="Dividend Yield" text={EDUCATIONAL_TEXT.dividendYield}/>
      </div>
    </div>
  );
}
