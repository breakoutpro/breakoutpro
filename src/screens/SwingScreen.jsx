import { useTheme } from "../theme/ThemeProvider";
import { useLiveScanner, useMidcapMovers } from "../state/liveFeeds";
import { useMemo } from "react";
import { swingPicks, swingTags, swingView, swingSession, rsiZone, TOP_N, FREE_N, FALLBACK_MIN, EMPTY_TEXT } from "./home/swingModel.js";
import { signedNum } from "./home/homeCleanModel";
import { num } from "./home/HomeUi";
import { NUM } from "../theme/numeric";
import SwingAlertRow from "./swing/SwingAlertRow";

// BreakoutPro - screens/SwingScreen.jsx
// Full "Swing Trading (Large & Mid-Cap)" table, opened from the Home card or
// its "View All". Dec 21 rules (his ask): gainers only (CHG% above 0) that
// pass every swing filter (close > 20 EMA > 50 EMA, RSI 14 in the 50-70 zone,
// a 1x ATR 14 up move or 1.5x volume), sorted by CHG% highest first, top 10.
// Free plan: ranks 1-2 open; ranks 3-10 are blurred locked rows (no stock
// data in them) under the "Pro Feature" button, which opens the plans
// screen. Pro subscribers and the admin see all 10. Weekend / after hours:
// the last session's rows, with its date. Filter results only: data, not advice.
// props: isPrem, setTab, onStock(sym)
// Dec 22 (his ask, launch): "Bullish Swing Picks", never empty on a red
// day: when fewer than 3 stocks pass, the rest of the top 10 is the
// session's highest % gainers, tagged Top Gainer (swingModel.swingPicks).
// Rules: no backtick, no triple-equals, ASCII only.

var COLS = 11;

export default function SwingScreen(props){
  var c = useTheme().c;
  var scan = useLiveScanner();
  var mid = useMidcapMovers();
  var top = useMemo(function(){ return swingPicks(scan.movers, mid.movers); }, [scan.movers, mid.movers]);
  var view = swingView(top, !!props.isPrem);
  var rows = view.open;
  var go = props.setTab || function(){};
  var sess = swingSession(scan.movers, mid.movers);
  var largeN = (scan.movers || []).length, midN = (mid.movers || []).length;
  var loading = scan.state == "loading" && mid.state == "loading";
  var failed = scan.state != "ok" && mid.state != "ok";
  var th = {fontSize:11,fontWeight:800,letterSpacing:0.4,color:c.text3,padding:"6px 8px",textAlign:"right",whiteSpace:"nowrap",borderBottom:"1px solid "+c.border};
  var td = {...NUM,padding:"7px 8px",textAlign:"right",whiteSpace:"nowrap",borderBottom:"1px solid "+c.border,color:c.text1};
  var lockedRanks = [];
  for(var i = 0; i < view.locked; i++) lockedRanks.push(FREE_N + i + 1);
  function bar(w){ return <span style={{display:"inline-block",width:w,height:9,borderRadius:3,background:c.text3,opacity:0.45}}></span>; }

  return (
    <div data-testid="swing-screen" style={{padding:"14px 12px 24px",maxWidth:1100,margin:"0 auto",boxSizing:"border-box",width:"100%"}}>
      <div style={{fontSize:18,fontWeight:800,color:c.text1,marginBottom:4}}>Bullish Swing Picks (Large & Mid-Cap)</div>
      <div style={{fontSize:12,color:c.text2,marginBottom:4,lineHeight:1.45}}>
        Daily candles. Large and mid caps up today (CHG% above 0) with close above 20 EMA, 20 EMA above 50 EMA and RSI 14 in the 50-70 zone, sorted by CHG%, top {TOP_N}. When fewer than {FALLBACK_MIN} pass, the rest are the session's top % gainers, marked Top Gainer.
      </div>
      <div style={{fontSize:11.5,color:c.text3,marginBottom:10}}>
        Large caps: {largeN} stocks. Mid caps: {midN ? midN + " stocks" : "Data unavailable"}.{sess ? " Session: " + sess + "." : ""}
      </div>
      <SwingAlertRow isPrem={!!props.isPrem} go={go}/>
      {loading && !rows.length ? <div style={{fontSize:13,color:c.text2}}>Loading...</div> : null}
      {!loading && !rows.length ? <div data-testid="swing-empty" style={{fontSize:13,color:c.text2}}>{failed ? "Data unavailable" : EMPTY_TEXT}</div> : null}
      {rows.length ? (
        <div style={{overflowX:"auto",border:"1px solid "+c.border,borderRadius:6,background:c.card}}>
          <table style={{width:"100%",borderCollapse:"collapse",minWidth:760}}>
            <thead><tr style={{background:c.card2}}>
              <th style={{...th,textAlign:"left"}}>#</th><th style={{...th,textAlign:"left"}}>SYMBOL</th><th style={th}>CAP</th><th style={th}>LTP</th><th style={th}>CHG%</th><th style={th}>20 EMA</th><th style={th}>50 EMA</th><th style={th}>RSI 14</th><th style={th}>ATR MOVE</th><th style={th}>VOL X</th><th style={{...th,textAlign:"left"}}>FILTERS MET</th>
            </tr></thead>
            <tbody>
              {rows.map(function(r){
                var p = signedNum(r.chgPct, 2);
                return (
                  <tr key={r.sym} onClick={function(){ if(props.onStock) props.onStock(r.sym); }} style={{cursor:props.onStock ? "pointer" : "default"}}>
                    <td style={{...td,textAlign:"left",color:c.text3,fontWeight:800}}>{r.rank}</td>
                    <td style={{...td,textAlign:"left",fontWeight:800}}>{r.sym}{r.fallback ? <span style={{marginLeft:6,fontSize:10,fontWeight:700,color:c.text2,border:"1px solid "+c.border,borderRadius:3,padding:"0 4px"}}>Top Gainer</span> : null}</td>
                    <td style={{...td,color:c.text2}}>{r.cap == "mid" ? "Mid" : "Large"}</td>
                    <td style={td}>{num(r.ltp, 2)}</td>
                    <td style={{...td,color:c.up,fontWeight:800}}>{p ? p + "%" : "--"}</td>
                    <td style={td}>{num(r.ema20, 2)}</td>
                    <td style={td}>{num(r.ema50, 2)}</td>
                    <td style={td}>{r.rsi14 != null ? num(r.rsi14, 1) + " (" + rsiZone(r.rsi14) + ")" : "--"}</td>
                    <td style={td}>{r.atrMove != null ? num(r.atrMove, 2) + "x" : "--"}</td>
                    <td style={td}>{r.volRatio != null ? num(r.volRatio, 2) + "x" : "--"}</td>
                    <td style={{...td,textAlign:"left",fontWeight:600,whiteSpace:"normal"}}>{swingTags(r).filter(function(t){ return t.k != "gainer"; }).map(function(t){ return t.t; }).join(", ") || "--"}</td>
                  </tr>
                );
              })}
              {view.locked ? (
                <tr data-testid="swing-pro-lock"><td colSpan={COLS} style={{padding:0,borderBottom:"none"}}>
                  <div style={{position:"relative",minHeight:64}}>
                    <div aria-hidden="true" style={{filter:"blur(3px)",userSelect:"none",pointerEvents:"none"}}>
                      {lockedRanks.map(function(n){
                        return (
                          <div key={n} data-testid="swing-locked-row" style={{display:"flex",alignItems:"center",gap:18,padding:"9px 8px",borderBottom:"1px solid "+c.border}}>
                            <span style={{...NUM,width:14,color:c.text3,fontWeight:800}}>{n}</span>
                            {bar(80)}{bar(40)}{bar(60)}{bar(50)}{bar(60)}{bar(60)}{bar(70)}{bar(40)}{bar(40)}{bar(120)}
                          </div>
                        );
                      })}
                    </div>
                    <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",padding:"8px 12px"}}>
                      <button type="button" onClick={function(){ go("sub"); }} style={{display:"flex",alignItems:"center",gap:8,maxWidth:460,background:c.card,color:c.text1,border:"1px solid "+c.gold,borderRadius:10,padding:"10px 16px",fontSize:13,fontWeight:800,cursor:"pointer",fontFamily:"inherit",boxShadow:"0 6px 24px rgba(0,0,0,0.35)",textAlign:"left"}}>
                        <span aria-hidden="true" style={{color:c.gold,fontSize:16}}>&#128274;</span>
                        <span><span style={{color:c.gold}}>Pro Feature</span> &mdash; Subscribe to Unlock Top 10 Swing Setups</span>
                      </button>
                    </div>
                  </div>
                </td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      ) : null}
      <div style={{fontSize:11,color:c.text3,marginTop:12}}>Filter results from daily data. Data only, not advice. Not SEBI registered, educational only.</div>
    </div>
  );
}
