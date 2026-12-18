import { NUM } from "../../theme/numeric";
import { useTheme } from "../../theme/ThemeProvider";
import { useMidcapMovers } from "../../state/liveFeeds";
import { swingRows, swingTags } from "./swingModel.js";
import { signedNum } from "./homeCleanModel";
import { HubCard, num, NUMF } from "./HomeUi";

// BreakoutPro - home/HomeSwingCard.jsx
// "Swing Trading (Large & Mid-Cap)" preview on the logged-in Home (Dec 18,
// his ask). Shows ONLY the top 2 stocks that meet 2 or more of the 3 swing
// filters (20 EMA > 50 EMA with close above 20 EMA, RSI 14 in the 50-70 zone,
// a 1x ATR 14 move). Large caps = NIFTY 50 (shared scanner feed), mid caps =
// the mid-cap list (?universe=midcap). Filter results only, data, not a call.
// A tap on a stock opens Scalper Mode; the card or "View All" opens the full
// Swing Trading screen (tab "swing").
// props: scan (useScannerData), setTab, onStock(sym), max (default 2), compact
// Rules: no backtick, no triple-equals, ASCII only.

export default function HomeSwingCard(props){
  var c = useTheme().c;
  var mid = useMidcapMovers();
  var scan = props.scan || { state:"loading", movers:[] };
  var go = props.setTab || function(){};
  var onStock = props.onStock || function(){};
  var rows = swingRows(scan.movers, mid.movers, true).slice(0, props.max || 2);
  var loading = scan.state == "loading" && mid.state == "loading";
  var failed = scan.state != "ok" && mid.state != "ok";
  var GRID = props.compact ? "minmax(0, 1fr) 70px 58px" : "minmax(0, 1fr) 76px 60px";

  function openAll(){ go("swing"); }
  var right = <button type="button" onClick={function(e){ e.stopPropagation(); openAll(); }} style={{background:"none",border:"none",color:c.blue,fontSize:11,fontWeight:800,cursor:"pointer",padding:0,fontFamily:"inherit",whiteSpace:"nowrap"}}>View All &#8250;</button>;

  var body;
  if(loading && !rows.length) body = <div style={{fontSize:12,color:c.text2}}>Loading swing filters...</div>;
  else if(failed && !rows.length) body = <div style={{fontSize:12,color:c.text2}}>Data unavailable</div>;
  else if(!rows.length) body = <div style={{fontSize:12,color:c.text2}}>No stock meets 2 of the 3 swing filters right now.</div>;
  else body = (
    <div role="table" aria-label="Swing Trading filter results" style={{display:"flex",flexDirection:"column",minWidth:0}}>
      <div role="row" style={{display:"grid",gridTemplateColumns:GRID,gap:8,padding:"0 6px 4px",borderBottom:"1px solid "+c.border,fontSize:11,fontWeight:800,letterSpacing:0.5,color:c.text3}}>
        <span>SYMBOL</span><span style={{textAlign:"right"}}>LTP</span><span style={{textAlign:"right"}}>CHG%</span>
      </div>
      {rows.map(function(r){
        var p = signedNum(r.chgPct, 2);
        var col = r.chgPct == null ? c.text2 : (r.chgPct > 0 ? c.up : (r.chgPct < 0 ? c.down : c.text2));
        return (
          <div role="row" key={r.sym} onClick={function(e){ e.stopPropagation(); onStock(r.sym); }} style={{cursor:"pointer",display:"grid",gridTemplateColumns:GRID,gap:8,rowGap:4,alignItems:"center",padding:"5px 6px",borderBottom:"1px solid "+c.border,borderLeft:"2px solid "+c.blue,minWidth:0}}>
            <span style={{display:"flex",alignItems:"center",gap:5,minWidth:0}}>
              <span style={{fontSize:12,fontWeight:800,color:c.text1,overflowWrap:"anywhere",lineHeight:1.25,minWidth:0,...NUMF}}>{r.sym}</span>
              <span style={{fontSize:10,fontWeight:800,color:c.text3,border:"1px solid "+c.border,borderRadius:3,padding:"0 4px",lineHeight:"14px",flexShrink:0}}>{r.cap == "mid" ? "MID" : "LARGE"}</span>
            </span>
            <span style={{...NUM,color:c.text1,textAlign:"right",whiteSpace:"nowrap"}}>{num(r.ltp, 2)}</span>
            <span style={{...NUM,color:col,textAlign:"right",whiteSpace:"nowrap"}}>{p ? p + "%" : "--"}</span>
            <span style={{display:"flex",flexWrap:"wrap",gap:3,gridColumn:"1 / -1",minWidth:0}}>
              {swingTags(r).map(function(t){
                return <span key={t.k} style={{fontSize:11,fontWeight:800,color:c.blue,border:"1px solid "+c.blue,borderRadius:3,padding:"0 5px",lineHeight:"15px",whiteSpace:"nowrap"}}>{t.t}</span>;
              })}
            </span>
          </div>
        );
      })}
    </div>
  );

  return (
    <HubCard testid="home-swing-card" code="SWG" title="Swing Trading (Large & Mid-Cap)" accent={c.blue} right={right} onClick={openAll}>
      {body}
      <div style={{fontSize:11,color:c.text3,marginTop:"auto"}}>Daily filter results. Data only, not advice.</div>
    </HubCard>
  );
}
