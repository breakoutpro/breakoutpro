import { useState } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useMomentum } from "../state/liveFeeds";
import { GROUPS, listedRows, listedCount, partsText, sessionLabel, scoreBand } from "./momentum/momentumModel.js";
import { signedNum } from "./home/homeCleanModel";
import { num } from "./home/HomeUi";
import { NUM } from "../theme/numeric";

// BreakoutPro - screens/MomentumScreen.jsx
// "Today's Momentum Stocks" (Dec 21, his ask): for swing traders and
// scalpers. Three groups (Large / Mid / Small Cap), each ranked best first
// by one 0-100 score from daily candles (highs, volume, candle breakouts,
// trend) and market headlines. Subscribers (and the admin) only: the free
// plan sees how it works, today's counts and a "See plans" button.
// Weekend / after hours: the last session's rows, with its date shown.
// props: isPrem, setTab, onStock(sym)
// Rules: no backtick, no triple-equals, ASCII only.

export default function MomentumScreen(props){
  var c = useTheme().c;
  var m = useMomentum();
  var [grp, setGrp] = useState("large");
  var [showAll, setShowAll] = useState(false);
  var go = props.setTab || function(){};
  var prem = !!props.isPrem;
  var rows = listedRows(m.groups[grp], m.minListed, showAll);
  var sess = sessionLabel(m.session);
  var counts = { large:listedCount(m.groups.large, m.minListed), mid:listedCount(m.groups.mid, m.minListed), small:listedCount(m.groups.small, m.minListed) };
  var hasData = m.state == "ok";

  function pill(on, label, fn, key){
    return <button key={key} type="button" onClick={fn} style={{background:on ? c.blue : "transparent",color:on ? "#FFFFFF" : c.text2,border:"1px solid " + (on ? c.blue : c.border),borderRadius:6,padding:"6px 10px",fontSize:12,fontWeight:800,cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap"}}>{label}</button>;
  }

  var head = (
    <div>
      <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap",marginBottom:4}}>
        <div style={{fontSize:18,fontWeight:800,color:c.text1}}>Today's Momentum Stocks</div>
        <span style={{fontSize:10,fontWeight:900,color:c.gold,border:"1px solid " + c.gold,borderRadius:4,padding:"1px 5px",letterSpacing:0.5}}>PRO</span>
      </div>
      <div style={{fontSize:12,color:c.text2,lineHeight:1.45,marginBottom:6}}>
        For swing traders and scalpers. Every stock gets a 0-100 score from daily candles (new highs, volume, candle breakouts, trend) and market headlines. The highest score is first in each group.
      </div>
      <div style={{fontSize:11.5,color:c.text3,marginBottom:10}}>
        {sess ? "Session: " + sess + (m.lastSession ? " (last session, saved on this device)" : "") : (m.state == "loading" ? "Loading..." : "Data unavailable")}
      </div>
    </div>
  );

  var howItWorks = (
    <div style={{fontSize:11.5,color:c.text2,lineHeight:1.5,marginTop:12,padding:"10px 12px",border:"1px solid " + c.border,borderRadius:8,background:c.card}}>
      <div style={{fontWeight:800,color:c.text1,marginBottom:4}}>How the score works</div>
      <div>Highs (30): close above the 52-week high, or above the 20-session high, or within 3% of the 52-week high.</div>
      <div>Volume (20): today's volume vs the 20-day average, counted on up days only.</div>
      <div>Candles (25): close above prior day high, engulfing candle, inside-bar break, NR7 break, wide-range candle, strong close.</div>
      <div>Trend (15): 20 EMA above 50 EMA, RSI 14 in the 55-75 zone, 5-session change above 0.</div>
      <div>News (10): latest market headlines that name the stock.</div>
      <div style={{marginTop:4}}>A stock is on today's list at 30 or more.</div>
    </div>
  );

  var foot = <div style={{fontSize:11,color:c.text3,marginTop:12}}>Scores from real daily data and published headlines. Data only, not advice. Not SEBI registered, educational only.</div>;

  if(!prem){
    return (
      <div data-testid="momentum-screen" style={{padding:"14px 12px 24px",maxWidth:1100,margin:"0 auto",boxSizing:"border-box",width:"100%"}}>
        {head}
        <div data-testid="momentum-locked" style={{padding:"14px",border:"1px solid " + c.border,borderRadius:10,background:c.card}}>
          <div style={{fontSize:14,fontWeight:800,color:c.text1,marginBottom:6}}>For subscribers only</div>
          <div style={{fontSize:12.5,color:c.text2,lineHeight:1.5,marginBottom:10}}>
            {hasData ? "On the list this session: Large Cap " + counts.large + ", Mid Cap " + counts.mid + ", Small Cap " + counts.small + " stocks." : "Subscribe to see the full ranked lists for Large, Mid and Small Cap stocks."}
          </div>
          <button type="button" onClick={function(){ go("sub"); }} style={{background:c.blue,color:"#FFFFFF",border:"none",borderRadius:8,padding:"8px 16px",fontSize:12.5,fontWeight:800,cursor:"pointer",fontFamily:"inherit"}}>See plans</button>
        </div>
        {howItWorks}
        {foot}
      </div>
    );
  }

  return (
    <div data-testid="momentum-screen" style={{padding:"14px 12px 24px",maxWidth:1100,margin:"0 auto",boxSizing:"border-box",width:"100%"}}>
      {head}
      <div style={{display:"flex",gap:6,marginBottom:8,overflowX:"auto"}}>
        {GROUPS.map(function(g){ return pill(grp == g.id, g.label + (hasData ? " (" + counts[g.id] + ")" : ""), function(){ setGrp(g.id); }, g.id); })}
      </div>
      <div style={{display:"flex",gap:6,marginBottom:10,alignItems:"center",flexWrap:"wrap"}}>
        {pill(!showAll, "On today's list (30+)", function(){ setShowAll(false); }, "l")}
        {pill(showAll, "All scanned", function(){ setShowAll(true); }, "a")}
        <span style={{fontSize:11,color:c.text3}}>{m.scanned && m.universe ? m.scanned[grp] + " of " + m.universe[grp] + " stocks returned data" : ""}</span>
      </div>
      {m.state == "loading" && !rows.length ? <div style={{fontSize:13,color:c.text2}}>Loading...</div> : null}
      {m.state == "error" ? <div style={{fontSize:13,color:c.text2}}>Data unavailable right now.</div> : null}
      {hasData && !rows.length ? <div style={{fontSize:13,color:c.text2}}>No stock in this group scores 30 or more this session. Tap "All scanned" to see every score.</div> : null}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill, minmax(min(320px, 100%), 1fr))",gap:8}}>
        {rows.map(function(r){ return <MomentumRow key={r.sym} r={r} c={c} onStock={props.onStock}/>; })}
      </div>
      {howItWorks}
      {foot}
    </div>
  );
}

function MomentumRow(props){
  var r = props.r, c = props.c;
  var p = signedNum(r.chgPct, 2);
  var col = r.chgPct == null ? c.text2 : (r.chgPct > 0 ? c.up : (r.chgPct < 0 ? c.down : c.text2));
  var band = scoreBand(r.score);
  var barCol = band == "high" ? c.blue : (band == "mid" ? c.text2 : c.text3);
  var facts = (r.facts || []).slice(0, 6);
  return (
    <div data-testid="momentum-row" onClick={function(){ if(props.onStock) props.onStock(r.sym); }} style={{border:"1px solid " + c.border,borderRadius:8,background:c.card,padding:"10px 12px",cursor:props.onStock ? "pointer" : "default",minWidth:0}}>
      <div style={{display:"flex",alignItems:"baseline",gap:8}}>
        <span style={{...NUM,fontSize:12,color:c.text3,fontWeight:800,minWidth:24}}>#{r.rank}</span>
        <span style={{fontSize:14,fontWeight:800,color:c.text1,flex:1,minWidth:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{r.sym}</span>
        <span style={{...NUM,color:c.text1}}>{num(r.ltp, 2)}</span>
        <span style={{...NUM,color:col,minWidth:58,textAlign:"right"}}>{p ? p + "%" : "--"}</span>
      </div>
      <div style={{display:"flex",alignItems:"center",gap:8,marginTop:6}}>
        <div style={{flex:1,height:6,borderRadius:3,background:c.card2,overflow:"hidden"}}>
          <div style={{width:Math.max(0, Math.min(100, r.score)) + "%",height:"100%",background:barCol}}/>
        </div>
        <span style={{...NUM,fontSize:12,color:c.text1,whiteSpace:"nowrap"}}>Score {r.score}/100</span>
      </div>
      {facts.length ? (
        <div style={{display:"flex",flexWrap:"wrap",gap:4,marginTop:7}}>
          {facts.map(function(f){ return <span key={f.k} style={{fontSize:10.5,fontWeight:700,color:c.text2,border:"1px solid " + c.border,borderRadius:4,padding:"2px 6px"}}>{f.t}</span>; })}
        </div>
      ) : null}
      <div style={{fontSize:10.5,color:c.text3,marginTop:6}}>{partsText(r.parts) || "No score parts this session"}</div>
      {r.news && r.news.title ? (
        <div style={{fontSize:11,color:c.text2,marginTop:5,overflow:"hidden",display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",lineHeight:1.4}}>
          News: {r.news.title}{r.news.source ? " (" + r.news.source + ")" : ""}
        </div>
      ) : null}
    </div>
  );
}

