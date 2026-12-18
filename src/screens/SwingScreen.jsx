import { useState } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useLiveScanner, useMidcapMovers } from "../state/liveFeeds";
import { swingRows, swingTags, rsiZone } from "./home/swingModel.js";
import { signedNum } from "./home/homeCleanModel";
import { num } from "./home/HomeUi";
import { NUM } from "../theme/numeric";

// BreakoutPro - screens/SwingScreen.jsx
// Full "Swing Trading (Large & Mid-Cap)" table (Dec 18, his ask), opened from
// the Home card or its "View All". Every scanned stock (NIFTY 50 large caps +
// the mid-cap list) with LTP, % change, 20 / 50 EMA, RSI 14 zone, ATR move and
// the swing filters it meets. "Matches only" (2 of 3 filters) is the default.
// Free plan sees the first 5 rows; subscribers and the admin see all (same
// rule as the Live Scanner). Filter results only: data, not advice.
// props: isPrem, setTab, onStock(sym)
// Rules: no backtick, no triple-equals, ASCII only.

var FREE_ROWS = 5;

export default function SwingScreen(props){
  var c = useTheme().c;
  var scan = useLiveScanner();
  var mid = useMidcapMovers();
  var [matchOnly, setMatchOnly] = useState(true);
  var all = swingRows(scan.movers, mid.movers, matchOnly);
  var locked = !props.isPrem && all.length > FREE_ROWS;
  var rows = locked ? all.slice(0, FREE_ROWS) : all;
  var go = props.setTab || function(){};
  var largeN = (scan.movers || []).length, midN = (mid.movers || []).length;
  var th = {fontSize:11,fontWeight:800,letterSpacing:0.4,color:c.text3,padding:"6px 8px",textAlign:"right",whiteSpace:"nowrap",borderBottom:"1px solid "+c.border};
  var td = {...NUM,padding:"7px 8px",textAlign:"right",whiteSpace:"nowrap",borderBottom:"1px solid "+c.border,color:c.text1};
  function pill(on, label, fn){
    return <button type="button" onClick={fn} style={{background:on ? c.blue : "transparent",color:on ? "#FFFFFF" : c.text2,border:"1px solid "+(on ? c.blue : c.border),borderRadius:6,padding:"5px 10px",fontSize:12,fontWeight:800,cursor:"pointer",fontFamily:"inherit"}}>{label}</button>;
  }
  return (
    <div data-testid="swing-screen" style={{padding:"14px 12px 24px",maxWidth:1100,margin:"0 auto",boxSizing:"border-box",width:"100%"}}>
      <div style={{fontSize:18,fontWeight:800,color:c.text1,marginBottom:4}}>Swing Trading (Large & Mid-Cap)</div>
      <div style={{fontSize:12,color:c.text2,marginBottom:10,lineHeight:1.45}}>
        Daily candles. Filters: 20 EMA above 50 EMA with close above 20 EMA, RSI 14 in the 50-70 zone, a move of 1x ATR 14 or more. Large caps: {largeN} NIFTY 50 stocks. Mid caps: {midN ? midN + " stocks" : "Data unavailable"}.
      </div>
      <div style={{display:"flex",gap:6,marginBottom:10}}>
        {pill(matchOnly, "Matches (2 of 3)", function(){ setMatchOnly(true); })}
        {pill(!matchOnly, "All stocks", function(){ setMatchOnly(false); })}
      </div>
      {scan.state == "loading" && mid.state == "loading" && !rows.length ? <div style={{fontSize:13,color:c.text2}}>Loading...</div> : null}
      {scan.state != "loading" && !rows.length ? <div style={{fontSize:13,color:c.text2}}>{scan.state != "ok" && mid.state != "ok" ? "Data unavailable" : "No stock meets 2 of the 3 swing filters right now."}</div> : null}
      {rows.length ? (
        <div style={{overflowX:"auto",border:"1px solid "+c.border,borderRadius:6,background:c.card}}>
          <table style={{width:"100%",borderCollapse:"collapse",minWidth:720}}>
            <thead><tr style={{background:c.card2}}>
              <th style={{...th,textAlign:"left"}}>SYMBOL</th><th style={th}>CAP</th><th style={th}>LTP</th><th style={th}>CHG%</th><th style={th}>20 EMA</th><th style={th}>50 EMA</th><th style={th}>RSI 14</th><th style={th}>ATR MOVE</th><th style={{...th,textAlign:"left"}}>FILTERS MET</th>
            </tr></thead>
            <tbody>
              {rows.map(function(r){
                var p = signedNum(r.chgPct, 2);
                var col = r.chgPct == null ? c.text2 : (r.chgPct > 0 ? c.up : (r.chgPct < 0 ? c.down : c.text2));
                return (
                  <tr key={r.sym} onClick={function(){ if(props.onStock) props.onStock(r.sym); }} style={{cursor:props.onStock ? "pointer" : "default"}}>
                    <td style={{...td,textAlign:"left",fontWeight:800}}>{r.sym}</td>
                    <td style={{...td,color:c.text2}}>{r.cap == "mid" ? "Mid" : "Large"}</td>
                    <td style={td}>{num(r.ltp, 2)}</td>
                    <td style={{...td,color:col}}>{p ? p + "%" : "--"}</td>
                    <td style={td}>{num(r.ema20, 2)}</td>
                    <td style={td}>{num(r.ema50, 2)}</td>
                    <td style={td}>{r.rsi14 != null ? num(r.rsi14, 1) + " (" + rsiZone(r.rsi14) + ")" : "--"}</td>
                    <td style={td}>{r.atrMove != null ? num(r.atrMove, 2) + "x" : "--"}</td>
                    <td style={{...td,textAlign:"left",fontWeight:600,whiteSpace:"normal"}}>{swingTags(r).map(function(t){ return t.t; }).join(", ") || "--"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
      {locked ? (
        <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap",marginTop:10,padding:"10px 12px",border:"1px solid "+c.border,borderRadius:8,background:c.card}}>
          <span style={{fontSize:12.5,color:c.text1,fontWeight:700,flex:1,minWidth:180}}>Showing 5 of {all.length} stocks. Subscribe to see all results.</span>
          <button type="button" onClick={function(){ go("sub"); }} style={{background:c.blue,color:"#FFFFFF",border:"none",borderRadius:8,padding:"7px 14px",fontSize:12,fontWeight:800,cursor:"pointer",fontFamily:"inherit"}}>See plans</button>
        </div>
      ) : null}
      <div style={{fontSize:11,color:c.text3,marginTop:12}}>Filter results from daily data. Data only, not advice.</div>
    </div>
  );
}
