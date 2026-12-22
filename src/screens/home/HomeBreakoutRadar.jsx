import { NUM } from "../../theme/numeric";
import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { hubText } from "./homeHubLang";
import { radarRows } from "./homeHubModel";
import { homeMovers } from "./homePulseModel";
import { signedNum } from "./homeCleanModel";
import { memo, useMemo } from "react";
import { HubCard, LiveBadge, num, NUMF, flatYellow } from "./HomeUi";

// BreakoutPro - home/HomeBreakoutRadar.jsx
// Card 1 of the Market Intelligence Home: "Live Breakout Radar - Why it's
// moving". Top 5 actionable alerts from the daily NIFTY 50 scan as dense
// terminal rows (symbol, LTP, % change, filter tags such as Resistance
// Breakout, Below Support Level, 3.2x Volume Surge, Narrow CPR) and a
// 1-tap open button (Range Intelligence, or props.onChart when given). Filter results only (data, not a call), no full price table.
// DATA: scan.rows + scan.levels from the shared /api/scanner-data store
// (see homeHubModel.radarRows). Nothing found -> an honest empty line.
// Dec 18: with props.fill the list is topped up to max with the biggest
// NIFTY 50 movers (Top Gainer / Top Loser tags), the whole row opens the
// stock (Home passes Scalper Mode), and props.title / props.openLabel set
// the card title and the row button text.
// Dec 18 (round 5): Home shows only the top 2; "View All" or a tap on the
// card (outside a stock row) opens the full Live Scanner.
// props: scan, onStock(sym), setTab, max (default 5), compact (phone),
//        fill, title, openLabel
// Dec 22 (his ask, launch): Home title "Live Breakout Signals" with a pulsing
// LIVE badge (no RDR code tag) and no small grey footnote; the one SEBI
// footer stays at the foot of the page. Memoized: it only re-renders when the
// scanner rows it reads change.
// Rules: no backtick, no triple-equals, ASCII only.

function Reason(p){
  return <span style={{fontSize:11,fontWeight:800,color:p.color,background:p.bg,border:"1px solid "+p.color,borderRadius:3,padding:"0 5px",lineHeight:"15px",whiteSpace:"nowrap",maxWidth:"100%",overflow:"hidden",textOverflow:"ellipsis",boxSizing:"border-box"}}>{p.text}</span>;
}

function HomeBreakoutRadar(props){
  var c = useTheme().c;
  var tx = hubText(useLang());
  var scan = props.scan || { state:"loading" };
  var onStock = props.onStock || function(){};
  var go = props.setTab || function(){};
  var fill = !!props.fill, max = props.max || 5;
  var rows = useMemo(function(){ return fill ? homeMovers(scan, max) : radarRows(scan, max); }, [scan.rows, scan.movers, scan.levels, scan.state, fill, max]);
  // Every width: symbol, LTP, CHG% and the open button on the first line,
  // the filter tags on their own line under them. The open button has its own
  // auto-width column, so it never sits on the tag text, and a long symbol
  // (SHRIRAMFIN) wraps to two lines instead of being cut (Dec 18 fix).
  var compact = !!props.compact;
  var GRID = compact ? "minmax(0, 1fr) 70px 58px auto" : "minmax(0, 1fr) 76px 60px auto";

  function reasonText(r){
    if(r.k == "res") return { t:tx.res, col:c.up };
    if(r.k == "sup") return { t:tx.sup, col:c.down };
    if(r.k == "vol") return { t:num(r.v, 1) + "x " + tx.vol, col:c.warn };
    if(r.k == "gainer") return { t:"Top Gainer", col:c.up };
    if(r.k == "loser") return { t:"Top Loser", col:c.down };
    return { t:tx.cpr, col:flatYellow(c) };
  }

  var right = <button type="button" onClick={function(e){ e.stopPropagation(); go("scan"); }} style={{background:"none",border:"none",color:c.blue,fontSize:11,fontWeight:800,cursor:"pointer",padding:0,fontFamily:"inherit",whiteSpace:"nowrap"}}>{props.fill ? "View All" : tx.allSetups} &#8250;</button>;

  var body;
  if(scan.state == "loading" && !rows.length) body = <div style={{fontSize:12,color:c.text2}}>{tx.loading}</div>;
  else if(scan.state != "ok" && !rows.length) body = <div style={{fontSize:12,color:c.text2}}>{tx.na}</div>;
  else if(!rows.length) body = <div style={{fontSize:12,color:c.text2}}>{tx.noRadar}</div>;
  else body = (
    <div role="table" aria-label={tx.radarTitle} style={{display:"flex",flexDirection:"column",minWidth:0}}>
      <div role="row" style={{display:"grid",gridTemplateColumns:GRID,gap:8,padding:"0 6px 4px",borderBottom:"1px solid "+c.border,fontSize:11,fontWeight:800,letterSpacing:0.5,color:c.text3}}>
        <span>SYMBOL</span><span style={{textAlign:"right"}}>LTP</span><span style={{textAlign:"right"}}>CHG%</span><span></span>
      </div>
      {rows.map(function(r){
        var p = signedNum(r.chgPct, 2);
        var col = r.chgPct == null ? c.text2 : (r.chgPct > 0 ? c.up : (r.chgPct < 0 ? c.down : c.text2));
        var tags = (
          <span style={{display:"flex",flexWrap:"wrap",gap:3,minWidth:0,gridColumn:"1 / -1"}}>
            {r.reasons.map(function(x){ var rt = reasonText(x); return <Reason key={x.k} text={rt.t} color={rt.col} bg="transparent"/>; })}
          </span>
        );
        return (
          <div role="row" key={r.sym} onClick={props.fill ? function(e){ e.stopPropagation(); onStock(r.sym); } : undefined} style={{cursor:props.fill ? "pointer" : "default",display:"grid",gridTemplateColumns:GRID,gap:8,alignItems:"center",rowGap:4,padding:compact ? "6px 6px" : "5px 6px",borderBottom:"1px solid "+c.border,borderLeft:"2px solid "+(r.dir == "down" ? c.down : c.up),minWidth:0}}>
            <span style={{fontSize:12,fontWeight:800,color:c.text1,whiteSpace:"normal",overflowWrap:"anywhere",wordBreak:"break-word",lineHeight:1.25,minWidth:0,...NUMF}}>{r.sym}</span>
            <span style={{...NUM,color:c.text1,textAlign:"right",whiteSpace:"nowrap"}}>{num(r.ltp, 2)}</span>
            <span style={{...NUM,color:col,textAlign:"right",whiteSpace:"nowrap"}}>{p ? p + "%" : "--"}</span>
            <button type="button" onClick={function(e){ e.stopPropagation(); (props.onChart || onStock)(r.sym); }} title={props.openLabel || tx.analyze}
              style={{justifySelf:"end",marginLeft:4,background:"none",border:"1px solid "+c.blue,borderRadius:3,color:c.blue,fontSize:11,fontWeight:800,padding:"2px 6px",cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap"}}>{props.openLabel || "Range"}</button>
            {tags}
          </div>
        );
      })}
    </div>
  );

  return (
    <HubCard testid="home-breakout-radar" badge={<LiveBadge/>} title={props.title || tx.radarTitle} sub={props.title ? null : tx.radarSub} accent={c.up} right={right} onClick={props.fill ? function(){ go("scan"); } : undefined}>
      {body}
    </HubCard>
  );
}

export default memo(HomeBreakoutRadar);
