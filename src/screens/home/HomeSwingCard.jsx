import { NUM } from "../../theme/numeric";
import { useTheme } from "../../theme/ThemeProvider";
import { useMidcapMovers } from "../../state/liveFeeds";
import { memo, useMemo } from "react";
import { swingPicks, swingTags, swingView, EMPTY_TEXT } from "./swingModel.js";
import { signedNum } from "./homeCleanModel";
import { HubCard, CountBadge, num, NUMF } from "./HomeUi";

// BreakoutPro - home/HomeSwingCard.jsx
// "Swing: Large & Mid Cap" preview on the logged-in Home (Dec 18, his ask;
// Dec 21 rules). The list is gainers only (CHG% above 0) that pass every
// swing filter (close > 20 EMA > 50 EMA, RSI 14 in the 50-70 zone, a 1x ATR
// up move or 1.5x volume), sorted by CHG% highest first, top 10 (see
// swingModel.js). Home shows ranks 1-2. Free plan: one slim locked line under
// them opens the plans screen ("sub"); Pro sees all 10 in View All.
// Large caps = NIFTY 50 (shared scanner feed), mid caps = the mid-cap list
// (?universe=midcap). Filter results only, data, not a call.
// A tap on a stock opens Scalper Mode; the card or "View All" opens the full
// Swing Trading screen (tab "swing").
// props: scan (useScannerData), setTab, onStock(sym), max (default 2), compact, isPrem
// Dec 22 (his ask, launch): title "Bullish Swing Picks" with a TOP 10 badge
// (no SWG code tag), no grey footnote, and never empty on a red day: the
// list is swingPicks() - Tier 1 filter passes, topped up with the session's
// top % gainers (tag "Top Gainer") when fewer than 3 pass. Free plan still
// sees ranks 1-2, Pro all 10. Memoized.
// Rules: no backtick, no triple-equals, ASCII only.

function HomeSwingCard(props){
  var c = useTheme().c;
  var mid = useMidcapMovers();
  var scan = props.scan || { state:"loading", movers:[] };
  var go = props.setTab || function(){};
  var onStock = props.onStock || function(){};
  var top = useMemo(function(){ return swingPicks(scan.movers, mid.movers); }, [scan.movers, mid.movers]);
  var view = swingView(top, !!props.isPrem);
  var rows = view.open.slice(0, props.max || 2);
  var loading = scan.state == "loading" && mid.state == "loading";
  var failed = scan.state != "ok" && mid.state != "ok";
  var GRID = props.compact ? "minmax(0, 1fr) 70px 58px" : "minmax(0, 1fr) 76px 60px";

  function openAll(){ go("swing"); }
  var right = <button type="button" onClick={function(e){ e.stopPropagation(); openAll(); }} style={{background:"none",border:"none",color:c.blue,fontSize:11,fontWeight:800,cursor:"pointer",padding:0,fontFamily:"inherit",whiteSpace:"nowrap"}}>View All &#8250;</button>;

  var body;
  if(loading && !rows.length) body = <div style={{fontSize:12,color:c.text2}}>Loading swing filters...</div>;
  else if(failed && !rows.length) body = <div style={{fontSize:12,color:c.text2}}>Data unavailable</div>;
  else if(!rows.length) body = <div style={{fontSize:12,color:c.text2}}>{EMPTY_TEXT}</div>;
  else body = (
    <div role="table" aria-label="Swing Trading filter results" style={{display:"flex",flexDirection:"column",minWidth:0}}>
      <div role="row" style={{display:"grid",gridTemplateColumns:GRID,gap:8,padding:"0 6px 4px",borderBottom:"1px solid "+c.border,fontSize:11,fontWeight:800,letterSpacing:0.5,color:c.text3}}>
        <span>#&nbsp; SYMBOL</span><span style={{textAlign:"right"}}>LTP</span><span style={{textAlign:"right"}}>CHG%</span>
      </div>
      {rows.map(function(r){
        var p = signedNum(r.chgPct, 2);
        var col = r.chgPct == null ? c.text2 : (r.chgPct > 0 ? c.up : (r.chgPct < 0 ? c.down : c.text2));
        return (
          <div role="row" key={r.sym} onClick={function(e){ e.stopPropagation(); onStock(r.sym); }} style={{cursor:"pointer",display:"grid",gridTemplateColumns:GRID,gap:8,rowGap:4,alignItems:"center",padding:"5px 6px",borderBottom:"1px solid "+c.border,borderLeft:"2px solid "+c.blue,minWidth:0}}>
            <span style={{display:"flex",alignItems:"center",gap:5,minWidth:0}}>
              <span style={{fontSize:11,fontWeight:800,color:c.text3,flexShrink:0,...NUMF}}>{r.rank}</span>
              <span style={{fontSize:12,fontWeight:800,color:c.text1,overflowWrap:"anywhere",lineHeight:1.25,minWidth:0,...NUMF}}>{r.sym}</span>
              <span style={{fontSize:10,fontWeight:800,color:c.text3,border:"1px solid "+c.border,borderRadius:3,padding:"0 4px",lineHeight:"14px",flexShrink:0}}>{r.cap == "mid" ? "MID" : "LARGE"}</span>
            </span>
            <span style={{...NUM,color:c.text1,textAlign:"right",whiteSpace:"nowrap"}}>{num(r.ltp, 2)}</span>
            <span style={{...NUM,color:col,textAlign:"right",whiteSpace:"nowrap"}}>{p ? p + "%" : "--"}</span>
            <span style={{display:"flex",flexWrap:"wrap",gap:3,gridColumn:"1 / -1",minWidth:0}}>
              {swingTags(r).map(function(t){
                var tc = t.k == "gainer" ? c.text2 : c.blue;
                return <span key={t.k} style={{fontSize:11,fontWeight:t.k == "gainer" ? 700 : 800,color:tc,border:"1px solid "+(t.k == "gainer" ? c.border : c.blue),borderRadius:3,padding:"0 5px",lineHeight:"15px",whiteSpace:"nowrap"}}>{t.t}</span>;
              })}
            </span>
          </div>
        );
      })}
      {view.locked ? (
        <button type="button" data-testid="home-swing-lock" onClick={function(e){ e.stopPropagation(); go("sub"); }} style={{display:"flex",alignItems:"center",gap:6,width:"100%",marginTop:6,padding:"6px 8px",background:"transparent",border:"1px solid "+c.gold,borderRadius:6,color:c.gold,fontSize:11.5,fontWeight:800,cursor:"pointer",fontFamily:"inherit",textAlign:"left"}}>
          <span aria-hidden="true">&#128274;</span>
          <span style={{flex:1,minWidth:0}}>Pro Feature &mdash; Subscribe to Unlock Top 10 Swing Setups</span>
          <span style={{color:c.text3,fontWeight:700,whiteSpace:"nowrap",...NUMF}}>#3-#{view.total}</span>
        </button>
      ) : null}
    </div>
  );

  return (
    <HubCard testid="home-swing-card" badge={<CountBadge text="TOP 10"/>} title="Bullish Swing Picks" accent={c.blue} right={right} onClick={openAll}>
      {body}
    </HubCard>
  );
}

export default memo(HomeSwingCard);
