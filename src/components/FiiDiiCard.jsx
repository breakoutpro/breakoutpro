// BreakoutPro - src/components/FiiDiiCard.jsx
// FII / DII Daily Activity card: buy, sell and net (Rs crore) for the latest trading day,
// from NSE's own daily report. When NSE does not answer it shows an empty state, no numbers.
// Props: compact (row layout only), onOpen (tap opens the FII / DII screen).
// Rules: no backtick, no triple-equals, ASCII only.

import { useTheme } from "../theme/ThemeProvider";
import { useFiiDii, fmtCr, flowSummary } from "../state/fiiDiiFeed";

var NUM = { fontVariantNumeric:"tabular-nums" };

export default function FiiDiiCard(props){
  var c = useTheme().c;
  var s = useFiiDii();
  var d = s.data;
  var rows = [["FII / FPI", d && d.fii], ["DII", d && d.dii]];

  function head(){
    return (
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}>
        <span style={{fontSize:12,color:c.text2,fontWeight:800,letterSpacing:0.6}}>FII / DII DAILY ACTIVITY</span>
        {props.onOpen ? <span style={{fontSize:12,color:c.blue,fontWeight:700}}>Details &#8250;</span> : null}
      </div>
    );
  }

  var body;
  if(s.state == "live"){
    body = (
      <div>
        <div style={{display:"grid",gridTemplateColumns:"1.2fr 1fr 1fr 1fr",gap:6,padding:"8px 12px",fontSize:11,color:c.text3,fontWeight:700,borderBottom:"1px solid "+c.border}}>
          <span>Rs crore</span><span style={{textAlign:"right"}}>Buy</span><span style={{textAlign:"right"}}>Sell</span><span style={{textAlign:"right"}}>Net</span>
        </div>
        {rows.map(function(r, i){
          var g = r[1];
          var net = g ? g.net : null;
          return (
            <div key={r[0]} style={Object.assign({display:"grid",gridTemplateColumns:"1.2fr 1fr 1fr 1fr",gap:6,padding:"9px 12px",fontSize:12,alignItems:"center",borderBottom:i < rows.length - 1 ? "1px solid " + c.border : "none"}, NUM)}>
              <span style={{fontWeight:800,color:c.text1}}>{r[0]}</span>
              <span style={{textAlign:"right",color:c.text2}}>{g ? fmtCr(g.buy) : "--"}</span>
              <span style={{textAlign:"right",color:c.text2}}>{g ? fmtCr(g.sell) : "--"}</span>
              <span style={{textAlign:"right",fontWeight:800,color:net == null ? c.text3 : net >= 0 ? c.up : c.down}}>{fmtCr(net, true)}</span>
            </div>
          );
        })}
        <div style={{padding:"8px 12px",fontSize:11,color:c.text3,borderTop:"1px solid " + c.border}}>
          {(flowSummary(d.fii, d.dii) || "") + (d.date ? " Trading day " + d.date + ". " : " ") + "NSE Market Data, cash market."}
        </div>
      </div>
    );
  }else{
    body = (
      <div style={{padding:"14px 12px",fontSize:12,color:c.text3,lineHeight:1.5}}>
        {s.state == "unavailable"
          ? "Data unavailable. NSE's daily FII / DII report did not answer just now, so no figures are shown."
          : "Loading NSE's daily FII / DII report..."}
      </div>
    );
  }

  return (
    <div data-testid="fiidii-card" onClick={props.onOpen || null} style={{cursor:props.onOpen ? "pointer" : "default",minWidth:0}}>
      {head()}
      <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:12,overflow:"hidden"}}>{body}</div>
    </div>
  );
}
