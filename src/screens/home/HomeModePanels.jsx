import { useTheme } from "../../theme/ThemeProvider";
import { pct, TNUM } from "./HomeUi";
import { MoverRow, chgText } from "./HomeMoversCard";

// BreakoutPro - home/HomeModePanels.jsx
// Swing and Long-Term panels for HomeModePills, plus the small MiniBlock
// heading used by every mode panel.
//
// DATA (real only):
//  - Swing: scan.movers EMA 20 / 50 (daily closes, ~3 months) and 5-session
//    change. Tags: crossed 20 / 50 EMA today, 5D momentum (5D change 3%+
//    with close above EMA 20 and EMA 20 above EMA 50), near EMA 20 (within
//    1%). A stock without enough candles for an EMA is simply not tagged.
//  - Long-Term: no fundamentals feed -> honest banner, no picks. Sector
//    Performance from scan.sectors (NSE sector indices, latest session).
// Rules: no backtick, no triple-equals, ASCII only.

var MOM_5D = 3;     // % over 5 sessions
var NEAR_EMA = 1;   // % from EMA 20

// props: title, color, right (node), note, children
export function MiniBlock(p){
  var c = useTheme().c;
  return (
    <div style={{minWidth:0}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:6,marginBottom:4}}>
        <span style={{fontSize:10,fontWeight:800,color:p.color||c.text1,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",minWidth:0}}>{p.title}</span>
        {p.right ? <span style={{flexShrink:0}}>{p.right}</span> : null}
      </div>
      {p.children}
      {p.note ? <div style={{fontSize:9,color:c.text3,marginTop:3}}>{p.note}</div> : null}
    </div>
  );
}

function swingTag(r, tx){
  var ltp = r.ltp, pc = r.prevClose;
  if(r.ema50!=null && r.ema50Prev!=null && ltp > r.ema50 && pc <= r.ema50Prev) return {rank:1, label:tx.x50};
  if(r.ema20!=null && r.ema20Prev!=null && ltp > r.ema20 && pc <= r.ema20Prev) return {rank:2, label:tx.x20};
  if(r.chg5d!=null && r.chg5d >= MOM_5D && r.ema20!=null && ltp > r.ema20 && (r.ema50==null || r.ema20 > r.ema50)) return {rank:3, label:tx.mom5+" "+chgText(r.chg5d)};
  if(r.ema20!=null && Math.abs(ltp - r.ema20) / r.ema20 * 100 <= NEAR_EMA) return {rank:4, label:tx.near20};
  return null;
}

export function SwingPanel(p){
  var c = useTheme().c;
  var tx = p.tx, scan = p.scan;
  var rows = [];
  (scan.movers || []).forEach(function(r){
    if(pct(r.chgPct)==null) return;
    var t = swingTag(r, tx);
    if(t) rows.push({r:r, t:t});
  });
  rows.sort(function(a,b){
    if(a.t.rank!=b.t.rank) return a.t.rank - b.t.rank;
    return (b.r.chg5d||0) - (a.r.chg5d||0);
  });
  rows = rows.slice(0, 6);
  return (
    <MiniBlock title={tx.swingTitle} note={tx.swingNote}>
      {scan.state=="loading" ? <div style={{fontSize:10,color:c.text2}}>{tx.loading}</div> : null}
      {scan.state!="loading" && (scan.movers || []).length==0 ? <div style={{fontSize:10,color:c.text2}}>{tx.unavailable}</div> : null}
      {scan.state=="ok" && (scan.movers || []).length>0 && rows.length==0 ? <div style={{fontSize:10,color:c.text2}}>{tx.noneSwing}</div> : null}
      {rows.map(function(x){ return <MoverRow key={x.r.sym} r={x.r} onScalp={p.onScalp} extra={x.t.label} compact={!p.wide}/>; })}
    </MiniBlock>
  );
}

export function LongTermPanel(p){
  var c = useTheme().c;
  var tx = p.tx, scan = p.scan;
  var secs = (scan.sectors || []).filter(function(s){ return pct(s.chgPct)!=null; }).slice().sort(function(a,b){ return b.chgPct - a.chgPct; });
  var maxAbs = 0;
  secs.forEach(function(s){ maxAbs = Math.max(maxAbs, Math.abs(s.chgPct)); });
  return (
    <div style={{display:"grid",gridTemplateColumns:p.wide?"1fr 1.3fr":"1fr",gap:10}}>
      <MiniBlock title={tx.fundTitle}>
        <div style={{fontSize:10,color:c.text2,lineHeight:1.4,marginBottom:6}}>{tx.fundText}</div>
        <button onClick={function(){ p.setTab("watchlist"); }} style={{background:"none",border:"1px solid "+c.blue,borderRadius:6,padding:"4px 10px",fontSize:10,fontWeight:800,color:c.blue,cursor:"pointer"}}>{tx.openWatch} &rarr;</button>
      </MiniBlock>
      <MiniBlock title={tx.sectorTitle} note={secs.length ? tx.sectorNote : null}>
        {secs.length==0 ? <div style={{fontSize:10,color:c.text2}}>{scan.state=="loading" ? tx.loading : tx.unavailable}</div> : null}
        {secs.map(function(s){
          var up = s.chgPct >= 0;
          var w = maxAbs > 0 ? Math.max(4, Math.abs(s.chgPct) / maxAbs * 100) : 0;
          return (
            <div key={s.sym} style={{display:"grid",gridTemplateColumns:"72px 1fr 58px",gap:6,alignItems:"center",padding:"2px 0",fontSize:10,...TNUM}}>
              <span style={{fontWeight:800,color:c.text1,whiteSpace:"nowrap"}}>{s.sym}</span>
              <span style={{height:6,background:c.border,borderRadius:3,overflow:"hidden"}}>
                <span style={{display:"block",height:6,width:w+"%",background:up?c.up:c.down}}></span>
              </span>
              <span style={{textAlign:"right",fontWeight:700,color:up?c.up:c.down}}>{chgText(s.chgPct)}</span>
            </div>
          );
        })}
      </MiniBlock>
    </div>
  );
}
