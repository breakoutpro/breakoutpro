// BreakoutPro - src/screens/FiiDiiScreen.jsx
// FII / DII Daily Activity screen (Screener / StockEdge style): today's institutional cash-market
// flow from NSE's daily report, a plain explanation of how to read it, and a link to the
// Sector Rotation view. No sample numbers anywhere: missing data shows an empty state.
// Props: onBack, setTab. Rules: no backtick, no triple-equals, ASCII only.

import { useTheme } from "../theme/ThemeProvider";
import FiiDiiCard from "../components/FiiDiiCard";
import { loadFiiDii, useFiiDii } from "../state/fiiDiiFeed";

var NOTES = [
  ["FII / FPI", "Foreign institutional (portfolio) investors. Large net selling often weighs on index heavyweights like banks and IT."],
  ["DII", "Domestic institutions: mutual funds, insurers, banks, pension funds. SIP money often lets them buy when FIIs sell."],
  ["Net", "Buy minus sell in the cash market for the day, in Rs crore. One day is noise; watch the run over several sessions."],
  ["When", "NSE publishes the provisional figures after market close, usually in the evening. Before that, the last trading day shows."]
];

export default function FiiDiiScreen(props){
  var c = useTheme().c;
  var s = useFiiDii();
  var setTab = props.setTab || function(){};
  return (
    <div data-testid="fiidii-screen" style={{background:c.bg,minHeight:"100%",padding:"12px 14px 90px",fontFamily:"Inter,Arial,sans-serif",maxWidth:760,margin:"0 auto",boxSizing:"border-box"}}>
      <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:14}}>
        <button aria-label="Back" onClick={props.onBack} style={{background:c.card,border:"1px solid "+c.border,borderRadius:10,width:34,height:34,color:c.text1,fontSize:18,cursor:"pointer"}}>&#8249;</button>
        <div style={{flex:1}}>
          <div style={{fontSize:16,fontWeight:900,color:c.text1}}>FII / DII Activity</div>
          <div style={{fontSize:12,color:c.text3}}>Institutional cash-market flow, latest trading day</div>
        </div>
        {s.state == "unavailable" ? <button onClick={function(){ loadFiiDii(true); }} style={{background:c.blueSoft,border:"none",borderRadius:8,padding:"7px 10px",color:c.blue,fontSize:12,fontWeight:800,cursor:"pointer"}}>Retry</button> : null}
      </div>

      <FiiDiiCard/>

      <div style={{fontSize:12,color:c.text2,fontWeight:800,letterSpacing:0.6,margin:"18px 0 8px"}}>HOW TO READ IT</div>
      <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:12,overflow:"hidden"}}>
        {NOTES.map(function(n, i){
          return (
            <div key={n[0]} style={{padding:"10px 12px",borderBottom:i < NOTES.length - 1 ? "1px solid " + c.border : "none"}}>
              <div style={{fontSize:12,fontWeight:800,color:c.text1,marginBottom:3}}>{n[0]}</div>
              <div style={{fontSize:12,color:c.text2,lineHeight:1.5}}>{n[1]}</div>
            </div>
          );
        })}
      </div>

      <button onClick={function(){ setTab("rotation"); }} style={{marginTop:14,width:"100%",background:c.card,border:"1px solid "+c.border,borderRadius:12,padding:"12px 14px",textAlign:"left",cursor:"pointer",color:c.text1,fontFamily:"inherit"}}>
        <div style={{fontSize:13,fontWeight:800}}>Sector Rotation &#8250;</div>
        <div style={{fontSize:12,color:c.text3,marginTop:3}}>Which sectors are leading or lagging NIFTY 50 over 1 week and 1 month</div>
      </button>

      <div style={{fontSize:11,color:c.text3,marginTop:14,lineHeight:1.5}}>For learning and market analysis only. Breakout Pro is not a broker and gives no buy or sell advice.</div>
    </div>
  );
}
