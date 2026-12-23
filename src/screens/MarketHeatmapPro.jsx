import { useState, useRef, useEffect } from "react";
import { EDUCATIONAL_TEXT, generateInsight } from "./MarketHeatmapData";
import { useScannerData } from "./home/hooks/useScannerData";
import { useMarketHeatmapBookmarks } from "../hooks/useMarketHeatmapBookmarks";
import { useTheme } from "../theme/ThemeProvider";

// BreakoutPro - MarketHeatmapPro.jsx
// Live sources only:
//  - Nifty 50 tiles: the shared scanner store (daily candles, all NIFTY 50 stocks).
//  - Bank Nifty tiles: /api/scanner-data?sector=BANK (main Bank Nifty constituents).
//  - Sectors: /api/market-mood-data sector indices plus the scanner's sector indices.
// Nothing is filled in when a source does not answer.
// Rules: no backtick, no triple-equals, ASCII only.

var CARD="#1B2230",BD="#2A3447";
var T1="#FFFFFF",T2="#B8C1CC",T3="#5B6472",BLUE="#3B82F6",UP="#006400",R="#DC2626",WARN="#D4AF37";

function Tile(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  T1=theme.c.text1;
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks above.
  var BD = theme.c.border, CARD = theme.c.card, R = theme.c.down, T3 = theme.c.text3, UP = theme.c.up;

  var c = props.item.chgPct;
  var col = c==null ? T3 : c>=0 ? UP : R;
  return (
    <div style={{background:CARD,border:"1px solid "+(c==null?BD:col),borderRadius:16,padding:12,minHeight:64}}>
      <div style={{fontSize:12,fontWeight:700,color:T1,marginBottom:8}}>{props.item.sym||props.item.name}</div>
      <div style={{fontSize:14,fontWeight:800,color:col}}>{c==null?"--":((c>=0?"+":"")+c.toFixed(2)+"%")}</div>
      <div style={{fontSize:12,color:T3,marginTop:4}}>{c==null?"Unavailable":(c>=0?"Up":"Down")}</div>
    </div>
  );
}
function Explain(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  T2=theme.c.text2; T1=theme.c.text1;
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks above.
  var BD = theme.c.border, CARD = theme.c.card;

  return (
    <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:12,marginBottom:12}}>
      <div style={{fontSize:12,fontWeight:800,color:T2,marginBottom:8}}>{props.title.toUpperCase()}</div>
      <div style={{fontSize:12,color:T1,lineHeight:1.6}}>{props.text}</div>
    </div>
  );
}

function applyFilterSort(items, filter, search){
  var out = items.filter(function(i){
    var name = i.sym || i.name || "";
    if(search.trim() && name.toLowerCase().indexOf(search.trim().toLowerCase())<0) return false;
    return true;
  });
  if(filter=="Gainers") out = out.filter(function(i){ return i.chgPct!=null && i.chgPct>=0; });
  else if(filter=="Losers") out = out.filter(function(i){ return i.chgPct!=null && i.chgPct<0; });
  if(filter=="Alphabetical") out = out.slice().sort(function(a,b){ return (a.sym||a.name).localeCompare(b.sym||b.name); });
  else out = out.slice().sort(function(a,b){ return (b.chgPct||0)-(a.chgPct||0); });
  return out;
}

export default function MarketHeatmapPro(props){

  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  CARD=theme.c.card; BD=theme.c.border;
  T1=theme.c.text1; T2=theme.c.text2; T3=theme.c.text3; BLUE=theme.c.blue; UP=theme.c.up; R=theme.c.down; T2=theme.c.text2;
  var onBack = props.onBack || function(){};
  var bookmarks = useMarketHeatmapBookmarks(); // single instance for this whole subtree

  var [view, setView] = useState("nifty50");
  var [filter, setFilter] = useState("Default");
  var [search, setSearch] = useState("");
  var [sectorStatus, setSectorStatus] = useState("loading");
  var [sectorItems, setSectorItems] = useState([]);
  var [bankStatus, setBankStatus] = useState("idle");
  var [bankItems, setBankItems] = useState([]);
  var scan = useScannerData();

  var abortRef = useRef(null);
  var mountedRef = useRef(true);

  useEffect(function(){
    mountedRef.current = true;
    if(view=="sectors" && sectorStatus=="loading" && sectorItems.length==0){ loadSectors(); }
    if(view=="banknifty" && bankStatus=="idle"){ loadBank(); }
    return function(){ mountedRef.current=false; if(abortRef.current){ try{abortRef.current.abort();}catch(e){} } };
  }, [view]);

  function loadSectors(){
    if(abortRef.current){ try{ abortRef.current.abort(); }catch(e){} }
    var ctrl = new AbortController();
    abortRef.current = ctrl;
    setSectorStatus("loading");
    fetch("/api/market-mood-data",{signal:ctrl.signal})
      .then(function(r){ return r.json(); })
      .then(function(data){
        if(!mountedRef.current || abortRef.current!=ctrl) return;
        if(data && data.sectors && data.sectors.items && data.sectors.items.length>0){
          setSectorItems(data.sectors.items.map(function(it){ return { name:it.name, chgPct:it.chgPct }; }));
          setSectorStatus("ok");
        } else {
          setSectorItems([]); setSectorStatus("empty");
        }
      })
      .catch(function(e){
        if(e && e.name=="AbortError") return;
        if(!mountedRef.current || abortRef.current!=ctrl) return;
        setSectorStatus("error");
      });
  }

  function loadBank(){
    setBankStatus("loading");
    fetch("/api/scanner-data?sector=BANK")
      .then(function(r){ return r.json(); })
      .then(function(d){
        if(!mountedRef.current) return;
        var rows = d && d.ok && d.stocks ? d.stocks.filter(function(x){ return typeof x.chgPct=="number"; }) : [];
        setBankItems(rows.map(function(x){ return { sym:x.sym, chgPct:x.chgPct }; }));
        setBankStatus(rows.length ? "ok" : "empty");
      })
      .catch(function(){ if(mountedRef.current) setBankStatus("error"); });
  }

  // Sector list: mood-feed sectors first, then scanner sector indices not already present.
  var secNames = sectorItems.map(function(x){ return String(x.name).toUpperCase(); });
  var sectorAll = sectorItems.concat((scan.sectors || []).filter(function(x){
    return typeof x.chgPct=="number" && secNames.indexOf(String(x.sym).toUpperCase()) < 0;
  }).map(function(x){ return { name:x.sym, chgPct:x.chgPct }; }));
  var stockItems = view=="nifty50" ? (scan.movers || []).filter(function(m){ return typeof m.chgPct=="number"; }).map(function(m){ return { sym:m.sym, chgPct:m.chgPct }; })
    : (view=="banknifty" ? bankItems : []);
  var stockState = view=="nifty50" ? scan.state : bankStatus;
  var realDisplay = applyFilterSort(sectorAll, filter, search);
  var demoDisplay = applyFilterSort(stockItems, filter, search);
  var viewId = "view_"+view;
  var saved = bookmarks.isBookmarked(viewId);

  return (
    <div style={{background:theme.c.bg,minHeight:"100vh",fontFamily:"Inter,Arial,sans-serif",paddingBottom:40}}>
      <div style={{background:CARD,padding:"12px 16px",borderBottom:"1px solid "+BD,display:"flex",alignItems:"center",gap:12}}>
        {props.embedded ? null : <button onClick={onBack} style={{background:"rgba(255,255,255,0.06)",border:"none",borderRadius:8,width:44,height:44,color:T1,fontSize:16,cursor:"pointer"}}>&#8592;</button>}
        <div>
          <div style={{fontSize:18,fontWeight:800,color:T1}}>Market Heatmap Pro</div>
          <div style={{fontSize:12,color:T2}}>Latest-session % change from live market data</div>
        </div>
      </div>

      <div style={{padding:16}}>
        <div style={{display:"flex",gap:8,marginBottom:16,flexWrap:"wrap"}}>
          {[{id:"nifty50",label:"Nifty 50"},{id:"banknifty",label:"Bank Nifty"},{id:"sectors",label:"Sectors"}].map(function(v){
            var act = v.id==view;
            return <button key={v.id} onClick={function(){setView(v.id);}} style={{flex:1,background:act?BLUE:"transparent",border:"1px solid "+(act?BLUE:BD),borderRadius:9,padding:"8px 4px",color:act?"#fff":T2,fontSize:12,fontWeight:act?800:600,cursor:"pointer",fontFamily:"inherit",minHeight:44}}>{v.label}</button>;
          })}
        </div>

        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
          <div style={{fontSize:12,fontWeight:800,color:T2}}>
            {view=="nifty50"?"NIFTY 50 HEATMAP":view=="banknifty"?"BANK NIFTY HEATMAP":"SECTOR HEATMAP"}
          </div>
          <span onClick={function(){bookmarks.toggleBookmark(viewId);}} style={{fontSize:18,color:saved?T2:T3,cursor:"pointer",minWidth:44,minHeight:44,display:"flex",alignItems:"center",justifyContent:"center"}}>{saved?"\u2605":"\u2606"}</span>
        </div>

        <div style={{display:"flex",gap:8,marginBottom:16,flexWrap:"wrap"}}>
          <input value={search} onChange={function(e){setSearch(e.target.value);}} placeholder="Search symbol..." style={{flex:1,minWidth:140,background:CARD,border:"1px solid "+BD,borderRadius:16,padding:"8px 12px",color:T1,fontSize:12,fontFamily:"inherit"}}/>
          {["Default","Gainers","Losers","Alphabetical"].map(function(f){
            var act=f==filter;
            return <button key={f} onClick={function(){setFilter(f);}} style={{background:act?BLUE:"transparent",border:"1px solid "+(act?BLUE:BD),borderRadius:8,padding:"8px 12px",color:act?"#fff":T2,fontSize:12,fontWeight:act?800:600,cursor:"pointer",fontFamily:"inherit",minHeight:44}}>{f}</button>;
          })}
        </div>

        {view=="sectors" ? (
          <div>
            {sectorStatus=="loading" ? (
              <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:24,textAlign:"center",color:T2,fontSize:12}}>Loading real sector data...</div>
            ) : sectorStatus=="error" ? (
              <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:24,textAlign:"center",color:R,fontSize:12}}>Data temporarily unavailable. <button onClick={loadSectors} style={{background:"none",border:"1px solid "+BLUE,borderRadius:16,padding:"8px 16px",color:BLUE,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit",marginTop:8,minHeight:44}}>Retry</button></div>
            ) : (
              <div>
                {realDisplay.length>0 ? (
                  <div>
                    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:16}}>
                      {realDisplay.map(function(it){ return <Tile key={it.name} item={it}/>; })}
                    </div>
                  </div>
                ) : (
                  <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:24,textAlign:"center",color:T3,fontSize:12,marginBottom:16}}>No real sector data available right now.</div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div>
            {demoDisplay.length==0 ? (
              <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:24,textAlign:"center",color:T3,fontSize:12}}>{stockItems.length ? "No entries match your search." : (stockState=="loading"||stockState=="idle" ? "Loading..." : "Data unavailable")}</div>
            ) : (
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:16}}>
                {demoDisplay.map(function(it){ return <Tile key={it.sym} item={it}/>; })}
              </div>
            )}
          </div>
        )}

        <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:16,marginBottom:16,marginTop:8}}>
          <div style={{fontSize:12,fontWeight:800,color:T2,marginBottom:8}}>RULE-BASED INSIGHT</div>
          <div style={{fontSize:12,color:T1,lineHeight:1.6}}>{generateInsight(view=="sectors"?realDisplay:demoDisplay)}</div>
        </div>

        <div style={{fontSize:12,fontWeight:800,color:T2,marginBottom:12}}>EDUCATIONAL EXPLANATIONS</div>
        <Explain title="What is a Heatmap?" text={EDUCATIONAL_TEXT.heatmap}/>
        <Explain title="Change %" text={EDUCATIONAL_TEXT.changePct}/>
        <Explain title="Sector Grouping" text={EDUCATIONAL_TEXT.sector}/>
        <Explain title="Direction Color" text={EDUCATIONAL_TEXT.direction}/>

        <div style={{background:"rgba(249,115,22,0.06)",border:"1px solid rgba(249,115,22,0.15)",borderRadius:10,padding:12,marginTop:8}}>
          <div style={{fontSize:12,color:theme.c.warn,lineHeight:1.5}}>Educational only. Not investment advice. Never a market-direction prediction.</div>
        </div>
      </div>
    </div>
  );
}
