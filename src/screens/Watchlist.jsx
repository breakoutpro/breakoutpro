import { useState, useEffect } from "react";
import { useWatchlist } from "../hooks/useWatchlist";
import { useTheme } from "../theme/ThemeProvider";
import { useQuotes } from "../market/useQuotes";
import QuoteBadge from "../market/QuoteBadge";
import { t } from "../i18n/translations";
import { useStockSearch, findInstrument } from "../market/instruments";
import { useResponsive } from "../hooks/useResponsive";
import { fmtPrice, changeText, changeDir } from "../market/priceFormat.js";
// SAFETY PATCH: useWatchlistAlerts removed - fabricated candle-based pattern
// detection was firing real OS notifications on simulated data. See audit.

var BG="#07111F",CARD="#101B2E",BD="#1E3A5F",BLUE="#3B82F6",BLUE2="#60A5FA",UP="#1B5E20",DOWN="#EF4444",T1="#FFFFFF",T2="#94A3B8",T3="#475569";

// Names come from the full NSE instrument list (src/market/instruments.js, every listed stock);
// prices come only from the live data layer (src/market). No price is stored in this file.

// Stable module-level reference - this screen's own historical first-run
// seed, preserved exactly as before via the hook's optional customDefault.
var LEGACY_DEFAULT_SEED = ["NIFTY 50","BANKNIFTY","RELIANCE","TCS","HDFCBANK"];



export default function Watchlist(props) {

  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  var BG=theme.c.bg, CARD=theme.c.card, BD=theme.c.border;
  var BLUE=theme.c.blue, BLUE2=theme.c.blue;
  var UP=theme.c.up, DOWN=theme.c.down;
  var T1=theme.c.text1, T2=theme.c.text2, T3=theme.c.text3;
  var setTab = props.setTab || function(){};
  var wl = useWatchlist(LEGACY_DEFAULT_SEED);
  var list = wl.list;
  var [search, setSearch] = useState("");
  var [showAdd, setShowAdd] = useState(false);
  var live = useQuotes(list);
  // Dec 24 (his ask): laptop / desktop rows are 56px tall; the phone keeps its rows.
  var wide = !useResponsive().isMobile;
  var srch = useStockSearch(search, 25);
  var stocks = list.map(function(sym){
    var base = findInstrument(sym);
    return { sym:sym, sect: base ? base.name : "", q: live.quotes[sym] };
  });

  function addStock(sym) {
    wl.add(sym);
    setShowAdd(false);
    setSearch("");
  }

  function removeStock(sym) {
    wl.remove(sym);
  }

  var filtered = srch.hits.filter(function(s){ return list.indexOf(s.sym)==-1; }).map(function(s){
    return { sym:s.sym, sect:s.name + (s.fno ? " - F&O" : "") };
  });

  return (
    <div style={{background:BG,minHeight:"100vh",fontFamily:"Inter,Arial,sans-serif",paddingBottom:80}}>

      {/* Header */}
      <div style={{background:CARD,padding:"12px 16px",borderBottom:"1px solid "+BD}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
          <div>
            <div style={{fontSize:18,fontWeight:900,color:T1}}>My <span style={{color:BLUE2}}>Watchlist</span></div>
            <div style={{fontSize:12,color:T3}}>{list.length} instruments tracked</div>
          </div>
          <button onClick={function(){setShowAdd(true);}} style={{background:"transparent",border:"1px solid "+BLUE,borderRadius:10,padding:"8px 16px",color:BLUE,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>+ Add</button>
        </div>
      </div>

      <div style={{padding:"12px 16px 0"}}>

        {/* Add stock panel */}
        {showAdd?(
          <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:"12px 16px",marginBottom:12}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
              <span style={{fontSize:12,fontWeight:700,color:T1}}>Add to Watchlist</span>
              <button onClick={function(){setShowAdd(false);}} style={{background:"none",border:"none",color:T2,fontSize:14,cursor:"pointer"}}>X</button>
            </div>
            <input
              value={search}
              onChange={function(e){setSearch(e.target.value);}}
              placeholder={"Search any NSE stock" + (srch.count ? " (" + srch.count.toLocaleString("en-IN") + ")" : "") + " or index"}
              style={{width:"100%",background:"rgba(255,255,255,0.05)",border:"1px solid "+BD,borderRadius:10,padding:"12px 12px",color:T1,fontSize:12,fontFamily:"inherit",outline:"none",boxSizing:"border-box",marginBottom:12}}
            />
            <div style={{maxHeight:240,overflowY:"auto"}}>
              {filtered.length==0?(
                <div style={{textAlign:"center",padding:"16px 0",fontSize:12,color:T3}}>{!search ? "Type a stock name or symbol" : (srch.failed ? "Stock list unavailable right now. Only indices can be searched." : (!srch.ready ? "Loading NSE stock list..." : "No matches or already added"))}</div>
              ):filtered.slice(0,15).map(function(s){
                return (
                  <div key={s.sym} onClick={function(){addStock(s.sym);}} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"8px 12px",borderRadius:8,cursor:"pointer",marginBottom:4,background:"rgba(255,255,255,0.03)"}}>
                    <div>
                      <div style={{fontSize:12,fontWeight:700,color:T1}}>{s.sym}</div>
                      <div style={{fontSize:12,color:T3}}>{s.sect}</div>
                    </div>
                    <span style={{fontSize:14,color:BLUE,fontWeight:700}}>+</span>
                  </div>
                );
              })}
            </div>
          </div>
        ):null}

        {/* Watchlist items */}
        {stocks.length==0?(
          <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:"40px 24px",textAlign:"center"}}>
            <div style={{fontSize:12,fontWeight:700,color:T1,marginBottom:8}}>Watchlist Empty</div>
            <div style={{fontSize:12,color:T2,marginBottom:16}}>Add stocks, indices, or commodities to track them here</div>
            <button onClick={function(){setShowAdd(true);}} style={{background:"transparent",border:"1px solid "+BLUE,borderRadius:10,padding:"12px 16px",color:BLUE,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>+ Add Your First Stock</button>
          </div>
        ):(
          <div>
            {/* Dec 24 (his ask): no "Each price shows the time..." line; the stamp sits beside each price. */}
            <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,overflow:"hidden"}}>
            {stocks.map(function(s){
              // Dec 24 (his ask): one format everywhere, price then "\u25BC -194.20 (-0.76%)". The shared quote
              // store opens with the last cached price (labelled Close / Old by its own time) and the live
              // answer replaces it, so the list never waits on a spinner.
              var q = s.q, has = q && q.price != null;
              var pct = has && q.changePct != null ? q.changePct : null;
              var chg = has ? changeText(q.change, pct, q.price) : "";
              var d = has ? changeDir(q.change, pct) : 0;
              var dirCol = d > 0 ? UP : (d < 0 ? DOWN : T2);
              var x = <button aria-label={"Remove " + s.sym} onClick={function(){removeStock(s.sym);}} style={{background:"rgba(239,68,68,0.1)",border:"1px solid rgba(239,68,68,0.2)",borderRadius:7,width:24,height:24,color:DOWN,fontSize:12,cursor:"pointer",fontFamily:"inherit",flexShrink:0}}>X</button>;
              if(wide) return (
                <div key={s.sym} data-testid="watch-row" style={{display:"flex",alignItems:"center",gap:16,height:56,boxSizing:"border-box",padding:"0 16px",borderBottom:"1px solid "+BD}}>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:14,fontWeight:800,color:T1,whiteSpace:"nowrap"}}>{s.sym}</div>
                    <div style={{fontSize:12,color:T3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{s.sect}</div>
                  </div>
                  {has ? <QuoteBadge quote={q} compact={true} size={11}/> : null}
                  <div style={{textAlign:"right",minWidth:170,fontVariantNumeric:"tabular-nums"}}>
                    <div style={{fontSize:14,fontWeight:800,color:has?T1:T3}}>{has ? fmtPrice(q.price) : "--"}</div>
                    {chg ? <div style={{fontSize:12.5,fontWeight:700,color:dirCol,whiteSpace:"nowrap"}}>{chg}</div> : null}
                  </div>
                  {x}
                </div>
              );
              return (
                <div key={s.sym} data-testid="watch-row" style={{display:"flex",alignItems:"center",gap:12,padding:"12px 16px",borderBottom:"1px solid "+BD}}>
                  <div style={{flex:1}}>
                    <div style={{fontSize:12,fontWeight:700,color:T1}}>{s.sym}</div>
                    <div style={{fontSize:12,color:T3}}>{s.sect}</div>
                  </div>
                  <div style={{textAlign:"right",minWidth:96}}>
                    <div style={{fontFamily:"inherit",fontSize:12,fontWeight:800,color:has?T1:T3}}>{has ? fmtPrice(q.price) : "--"}</div>
                    <div style={{fontSize:12,fontWeight:700,color:dirCol,whiteSpace:"nowrap"}}>{chg}</div>
                    {has ? <QuoteBadge quote={q} compact={true} size={10}/> : null}
                  </div>
                  {x}
                </div>
              );
            })}
            </div>
          </div>
        )}

        {/* SAFETY PATCH: Pattern Alerts panel + Recent Pattern Alerts history
            removed - their data source (useWatchlistAlerts) generated
            fabricated candles/patterns and is no longer mounted. */}

      </div>
    </div>
  );
}
