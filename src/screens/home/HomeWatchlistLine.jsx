import { useTheme } from "../../theme/ThemeProvider";
import { useWatchRows } from "../../hooks/useWatchRows";

// BreakoutPro - home/HomeWatchlistLine.jsx
// Dec 31 (his ask): "My Watchlist" on top of Home, phone and laptop, in ONE line: each watchlist
// stock with how much it is up or down today (green / red %). It scrolls sideways when it does not
// fit. A tap on a stock opens its stock page (an index opens its index page); "My Watchlist" opens
// the Watchlist screen. An empty watchlist says so, with an "Add stock" button.
// DATA: the ONE live quote store (hooks/useWatchRows.js), the same numbers as the Watchlist screen.
// No price yet -> "--".
// props: setTab, wide
// Rules: no backtick, no triple-equals, ASCII only.

export function pctLabel(p){
  if(typeof p != "number" || !isFinite(p)) return "--";
  return (p > 0 ? "+" : "") + p.toFixed(2) + "%";
}

export default function HomeWatchlistLine(props){
  var c = useTheme().c;
  var w = useWatchRows();
  var setTab = props.setTab || function(){};
  var wide = !!props.wide;
  var rows = w.rows || [];
  var openRow = function(r){
    if(r.isIndex){
      try{ window.dispatchEvent(new CustomEvent("bp_open_index", { detail:{ key:r.sym, label:r.label, value:r.price, pct:r.chgPct } })); }catch(e){}
      return;
    }
    try{ window.dispatchEvent(new CustomEvent("bp_open_stock", { detail:{ sym:r.sym } })); }catch(e){}
  };
  var title = (
    <button type="button" data-testid="home-watch-title" onClick={function(){ setTab("watchlist"); }}
      style={{flex:"0 0 auto",background:"none",border:"none",padding:"0 10px 0 " + (wide ? 10 : 12) + "px",height:"100%",display:"flex",alignItems:"center",gap:4,cursor:"pointer",fontFamily:"inherit",fontSize:wide ? 11.5 : 12,fontWeight:800,color:c.text1,whiteSpace:"nowrap",borderRight:"1px solid " + c.border}}>
      My Watchlist <span aria-hidden="true" style={{color:c.text3,fontSize:13}}>{"\u203A"}</span>
    </button>
  );
  var body;
  if(!rows.length){
    body = (
      <div data-testid="home-watch-empty" style={{flex:"1 1 auto",display:"flex",alignItems:"center",gap:10,padding:"0 10px",minWidth:0}}>
        <span style={{fontSize:12,color:c.text2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>No stocks yet.</span>
        <button type="button" onClick={function(){ setTab("watchlist"); }}
          style={{flex:"0 0 auto",background:c.blue,color:"#FFFFFF",border:"none",borderRadius:4,padding:"3px 10px",fontSize:11.5,fontWeight:800,cursor:"pointer",fontFamily:"inherit"}}>+ Add stock</button>
      </div>
    );
  } else {
    body = (
      <div data-testid="home-watch-row" style={{flex:"1 1 auto",minWidth:0,display:"flex",alignItems:"center",overflowX:"auto",scrollbarWidth:"none",WebkitOverflowScrolling:"touch",height:"100%"}}>
        {rows.map(function(r){
          var p = r.chgPct;
          var col = typeof p == "number" ? (p > 0 ? c.up : (p < 0 ? c.down : c.text2)) : c.text3;
          return (
            <button key={r.sym} type="button" className="bp-watch-chip" data-testid={"home-watch-" + r.sym} onClick={function(){ openRow(r); }} title={"Open " + r.label}
              style={{flex:"0 0 auto",display:"flex",alignItems:"center",gap:5,background:"none",border:"none",padding:"0 10px",height:"100%",cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap",fontVariantNumeric:"tabular-nums",borderRight:"1px solid " + c.border}}>
              <span className="bp-watch-name" style={{fontSize:wide ? 11.5 : 12,fontWeight:800,color:c.text1}}>{r.label}</span>
              <span style={{fontSize:wide ? 11.5 : 12,fontWeight:800,color:col}}>{pctLabel(p)}</span>
            </button>
          );
        })}
      </div>
    );
  }
  var css = ".bp-watch-chip:hover{background:" + (c.card2 || c.bg) + "}.bp-watch-chip:hover .bp-watch-name{text-decoration:underline;text-underline-offset:2px}";
  return (
    <section data-testid="home-watchlist" aria-label="My Watchlist today"
      style={{flex:"0 0 auto",display:"flex",alignItems:"center",height:wide ? 30 : 34,background:c.card,borderBottom:"1px solid " + c.border,width:"100%",boxSizing:"border-box",overflow:"hidden"}}>
      <style>{css}</style>
      {title}
      {body}
    </section>
  );
}
