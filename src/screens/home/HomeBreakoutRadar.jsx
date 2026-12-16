import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { hubText } from "./homeHubLang";
import { radarRows } from "./homeHubModel";
import { signedNum } from "./homeCleanModel";
import { HubCard, num, TNUM } from "./HomeUi";

// BreakoutPro - home/HomeBreakoutRadar.jsx
// Card 1 of the Market Intelligence Home: "Live Breakout Radar - Why it's
// moving". Top 5 actionable alerts from the daily NIFTY 50 scan, each with
// reason badges (Resistance Breakout, Support Breakdown, 3.2x Volume Surge,
// Narrow CPR Ready) and a 1-tap "Analyze 360" button. No price table.
// DATA: scan.rows + scan.levels from the shared /api/scanner-data store
// (see homeHubModel.radarRows). Nothing found -> an honest empty line.
// props: scan, onStock(sym), setTab, max (default 5)
// Rules: no backtick, no triple-equals, ASCII only.

function Reason(p){
  return <span style={{fontSize:10,fontWeight:800,color:p.color,background:p.bg,border:"1px solid "+p.color,borderRadius:20,padding:"2px 8px",whiteSpace:"nowrap"}}>{p.text}</span>;
}

export default function HomeBreakoutRadar(props){
  var c = useTheme().c;
  var tx = hubText(useLang());
  var scan = props.scan || { state:"loading" };
  var onStock = props.onStock || function(){};
  var go = props.setTab || function(){};
  var rows = radarRows(scan, props.max || 5);
  var soft = c.scheme == "light" ? "rgba(0,0,0,0.03)" : "rgba(255,255,255,0.04)";

  function reasonText(r){
    if(r.k == "res") return { t:tx.res, col:c.up };
    if(r.k == "sup") return { t:tx.sup, col:c.down };
    if(r.k == "vol") return { t:num(r.v, 1) + "x " + tx.vol, col:c.warn };
    return { t:tx.cpr, col:"#EAB308" };
  }

  var right = <button type="button" onClick={function(){ go("scan"); }} style={{background:"none",border:"none",color:c.blue,fontSize:11,fontWeight:800,cursor:"pointer",padding:0,fontFamily:"inherit",whiteSpace:"nowrap"}}>{tx.allSetups} &#8250;</button>;

  var body;
  if(scan.state == "loading" && !rows.length) body = <div style={{fontSize:12,color:c.text2}}>{tx.loading}</div>;
  else if(scan.state != "ok" && !rows.length) body = <div style={{fontSize:12,color:c.text2}}>{tx.na}</div>;
  else if(!rows.length) body = <div style={{fontSize:12,color:c.text2}}>{tx.noRadar}</div>;
  else body = (
    <div style={{display:"flex",flexDirection:"column",gap:8}}>
      {rows.map(function(r){
        var p = signedNum(r.chgPct, 2);
        var col = r.chgPct == null ? c.text2 : (r.chgPct > 0 ? c.up : (r.chgPct < 0 ? c.down : c.text2));
        return (
          <div key={r.sym} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 10px",borderRadius:10,background:soft,border:"1px solid "+c.border,minWidth:0}}>
            <span style={{width:4,alignSelf:"stretch",borderRadius:4,background:r.dir == "down" ? c.down : c.up,flexShrink:0}}></span>
            <div style={{flex:1,minWidth:0}}>
              <div style={{display:"flex",alignItems:"baseline",gap:8,...TNUM}}>
                <span style={{fontSize:13,fontWeight:800,color:c.text1}}>{r.sym}</span>
                <span style={{fontSize:11,color:c.text2}}>{num(r.ltp, 2)}</span>
                <span style={{fontSize:11,fontWeight:700,color:col}}>{p ? p + "%" : ""}</span>
              </div>
              <div style={{display:"flex",flexWrap:"wrap",gap:5,marginTop:5}}>
                {r.reasons.map(function(x){ var rt = reasonText(x); return <Reason key={x.k} text={rt.t} color={rt.col} bg="transparent"/>; })}
              </div>
            </div>
            <button type="button" onClick={function(){ onStock(r.sym); }}
              style={{flexShrink:0,background:c.blue,border:"none",borderRadius:8,color:"#FFFFFF",fontSize:11,fontWeight:800,padding:"7px 10px",cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap"}}>{tx.analyze}</button>
          </div>
        );
      })}
    </div>
  );

  return (
    <HubCard testid="home-breakout-radar" title={tx.radarTitle} sub={tx.radarSub} accent={c.up} right={right}>
      {body}
      <div style={{fontSize:10,color:c.text3,marginTop:"auto"}}>{tx.radarNote}</div>
    </HubCard>
  );
}
