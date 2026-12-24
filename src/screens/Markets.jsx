import { useState, useEffect } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { SectorDetail, fmtPrice, fmtPct, fmtChg } from "./MarketsUI";
import IndexFullPage from "./IndexFullPage";
import MarketsTop from "./MarketsTop";
import { t, useLang } from "../i18n/translations";
import { useDensity } from "../theme/density";
import { useQuotes } from "../market/useQuotes";
import QuoteBadge from "../market/QuoteBadge";
import { useStockSearch, INDEX_ITEMS } from "../market/instruments";
import { useScannerData } from "./home/hooks/useScannerData";
import TopSecurities from "../components/TopSecurities";
import QuoteRow from "../components/flat/QuoteRow";
import { quoteSubtitle, istClock } from "../market/sectorOf";
import { mergeLive, priceStamp } from "../market/priceStamp";

// BreakoutPro - Markets tab. Every number on this screen is real:
//  - Stocks: the NIFTY 50 constituents the scanner returns (/api/scanner-data, real daily candles),
//    priced from the shared quote store (src/market/useQuotes.js); the scanner's last daily close is
//    shown only when no quote has arrived, and is labelled as a close.
//  - Search: the full NSE instrument list (src/market/instruments.js); a tap opens Range Intelligence.
//  - Indices: live quotes for the index keys the server supports.
//  - Sectors, 52-week and volume: computed by /api/scanner-data from real daily candles.
// Circuit limits and delivery % have no data source in this app, so those tabs were removed.
// Dec 24 (his ask, Investing.com look): Top Securities strip on top, plain underline tabs, and flat
// divider-line rows (QuoteRow) instead of rounded boxes: bold name + "time | NSE &bull; sector" left,
// bold tabular price + green / red change right. A tap opens Range Intelligence.
// Rules: no backtick, no triple-equals, ASCII only.

var IDX_SHORT = { NIFTY:"NIFTY 50", BANKNIFTY:"BANK NIFTY", FINNIFTY:"FIN NIFTY", SENSEX:"SENSEX", MIDCAP:"MIDCAP SELECT", VIX:"INDIA VIX" };

function Unavailable(props){
  var TH=useTheme().c;
  // Dec 24 (his rule): no data -> nothing drawn (no "Data unavailable"); only the first load says Loading.
  if(!props.loading && !props.text) return null;
  return <div style={{padding:24,textAlign:"center",color:TH.text2,fontSize:12}}>{props.loading ? t("mk.loading","Loading...") : props.text}</div>;
}

export default function MarketsScreen(props) {
  var D = useDensity();
  useLang();
  var TH=useTheme().c;
  var DB=TH.bg,CB=TH.card,BD=TH.border;
  var BLUE=TH.blue;
  var T1=TH.text1,T2=TH.text2,T3=TH.text3;
  var [search,setSearch]=useState("");
  var [sort,setSort]=useState("pct");
  var [activeTab,setActiveTab]=useState(props.initialTab||"stocks"); // "indices" when opened from the Indices top tab
  var [selSector,setSelSector]=useState(null);
  var [selIdx,setSelIdx]=useState(null);
  var [deepIdx,setDeepIdx]=useState(props.openIndex||null); // set when a Home index card opened this screen

  var scan = useScannerData();
  var movers = scan.movers || [];
  var scanLoading = scan.state=="loading" && movers.length==0;

  // One shared quote store: indices plus every stock in the scanned universe.
  var idxKeys = INDEX_ITEMS.map(function(x){ return x.sym; });
  var liveQ = useQuotes(idxKeys.concat(movers.map(function(m){ return m.sym; })));
  var quotes = liveQ.quotes;

  var srch = useStockSearch(search, 25);

  // Every stock tap opens Range Intelligence (real data).
  function openStock(st){ if(st && props.onStock) props.onStock({ sym:st.sym, name:st.name || null }); }

  useEffect(function(){ if(props.openIndex && props.onIndexOpened) props.onIndexOpened(); },[]);

  if(selSector) return <SectorDetail s={selSector} onStock={openStock} onBack={function(){setSelSector(null);}}/>;
  if(deepIdx)   return <IndexFullPage idx={deepIdx} onBack={function(){setDeepIdx(null);}}/>;
  if(selIdx)    return <IndexFullPage idx={selIdx} onBack={function(){setSelIdx(null);}}/>;

  // Stock rows: live quote first; otherwise the scanner's last daily close (labelled), never a made-up price.
  var stockRows = movers.map(function(m){
    var q = quotes[m.sym];
    var lr = mergeLive([m], quotes)[0];
    if(q && q.price!=null) return { sym:m.sym, name:m.fno?"F&O":"", fno:m.fno, price:q.price, chg:q.change, chgPct:q.changePct, q:q, note:lr.stamp };
    return { sym:m.sym, name:m.fno?"F&O":"", fno:m.fno, price:m.ltp, chgPct:m.chgPct, q:null, note:lr.stamp };
  }).sort(function(a,b){
    if(sort=="pct") return (b.chgPct==null?-999:b.chgPct)-(a.chgPct==null?-999:a.chgPct);
    return (b.price||0)-(a.price||0);
  });

  // 52-week: from up to one year of real daily candles per stock (scanner).
  var w52 = movers.filter(function(m){ return m.ltp!=null && m.high52 && m.low52; });
  var nearHigh = w52.map(function(m){ return Object.assign({}, m, { dist:(m.ltp-m.high52)/m.high52*100 }); })
    .sort(function(a,b){ return b.dist-a.dist; }).slice(0,10);
  var nearLow = w52.map(function(m){ return Object.assign({}, m, { dist:(m.ltp-m.low52)/m.low52*100 }); })
    .sort(function(a,b){ return a.dist-b.dist; }).slice(0,10);
  // Volume: today's volume against the prior 15-session average (scanner).
  var volLeaders = movers.filter(function(m){ return m.volRatio!=null; })
    .sort(function(a,b){ return b.volRatio-a.volRatio; }).slice(0,15);

  var TABS = [
    {id:"stocks",  label:t("mk.tab.stocks")+(movers.length?" ("+movers.length+")":"")},
    {id:"indices", label:t("mk.tab.indices")},
    {id:"sectors", label:t("mk.tab.sectors")},
    {id:"52w",     label:t("mk.tab.52w")},
    {id:"volume",  label:t("mk.tab.volume")}
  ];
  var dataDate = movers.length ? movers[0].date : null;

  function W52List(p){
    if(!p.rows.length) return <Unavailable loading={scanLoading}/>;
    return p.rows.map(function(s,i){
      return (
        <div key={s.sym} style={{display:"flex",alignItems:"center",padding:"10px 16px",borderBottom:i<p.rows.length-1?"1px solid "+BD:"none",cursor:"pointer"}} onClick={function(){openStock(s);}}>
          <div style={{flex:1}}>
            <div style={{fontSize:12,fontWeight:700,color:T1}}>{s.sym}</div>
            <div style={{fontSize:11,color:T3}}>{p.high?"52W H: "+fmtPrice(s.high52):"52W L: "+fmtPrice(s.low52)}{s.days<240?" ("+s.days+" sessions)":""}</div>
          </div>
          <div style={{textAlign:"right"}}>
            <div style={{fontSize:12,fontWeight:700,color:T1,fontFamily:"inherit"}}>{fmtPrice(s.ltp)}</div>
            <div style={{fontSize:12,fontWeight:700,color:p.high?TH.up:TH.down}}>{s.dist>0?"+":""}{s.dist.toFixed(1)}{p.high?t("mk.from_h"):t("mk.from_l")}</div>
          </div>
        </div>
      );
    });
  }

  return (
    <div style={{background:DB,minHeight:"100%",paddingBottom:80,fontFamily:"Inter,Arial,sans-serif"}}>
      <TopSecurities setTab={props.setTab} flat={D.on} onIndex={function(){ setSearch(""); setActiveTab("indices"); }}/>
      <div style={{background:DB,padding:D.on?"10px 16px 0":"10px 12px 0",borderBottom:"1px solid "+BD}}>
        <div style={{display:"flex",alignItems:"center",gap:8,background:TH.card2,border:"1px solid "+TH.border2,borderRadius:6,padding:"8px 12px",marginBottom:4}}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={T2} strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input style={{flex:1,background:"none",border:"none",outline:"none",fontSize:12,color:T1,fontFamily:"inherit"}} placeholder={t("mk.search_all","Search any NSE stock")+(srch.count?" ("+srch.count.toLocaleString("en-IN")+")":"")} value={search} onChange={function(e){setSearch(e.target.value);}}/>
          {search?<button onClick={function(){setSearch("");}} style={{background:"none",border:"none",cursor:"pointer",color:T2,fontSize:12}}>X</button>:null}
        </div>
        {!search?(
          <div style={{display:"flex",gap:2,overflowX:"auto",alignItems:"stretch",scrollbarWidth:"none"}}>
            {TABS.map(function(tb){
              var act=activeTab==tb.id;
              return <button key={tb.id} onClick={function(){setActiveTab(tb.id);}} style={{background:"none",border:"none",borderBottom:"2.5px solid "+(act?T1:"transparent"),padding:"10px 10px 9px",color:act?T1:T3,fontSize:14,fontWeight:act?800:600,cursor:"pointer",fontFamily:"inherit",flexShrink:0,whiteSpace:"nowrap"}}>{tb.label}</button>;
            })}
            {props.setTab?<button onClick={function(){props.setTab("commodity");}} style={{background:"none",border:"none",borderBottom:"2.5px solid transparent",padding:"10px 10px 9px",color:T3,fontSize:14,fontWeight:600,cursor:"pointer",fontFamily:"inherit",flexShrink:0,whiteSpace:"nowrap"}}>{t("mk.tab.commodities")} &#8250;</button>:null}
            <div style={{flex:1}}></div>
            {activeTab=="stocks"?[["pct",t("mk.sort.pct")],["ltp",t("mk.sort.ltp")]].map(function(s){
              var act=sort==s[0];
              return <button key={s[0]} onClick={function(){setSort(s[0]);}} style={{background:"none",border:"none",padding:"10px 6px 9px",color:act?BLUE:T3,fontSize:12.5,fontWeight:act?800:600,cursor:"pointer",fontFamily:"inherit",flexShrink:0,whiteSpace:"nowrap"}}>{s[1]}</button>;
            }):null}
          </div>
        ):null}
      </div>

      {/* SEARCH: full NSE instrument list */}
      {search?(
        <div style={{margin:D.on?"8px 16px 0":"8px 10px 0"}}>
          <div style={{borderTop:"1px solid "+BD}}>
            {srch.hits.length==0?(
              <Unavailable loading={!srch.ready&&!srch.failed} text={srch.failed?t("mk.list_unavail","Stock list unavailable right now. Indices can still be searched."):t("mk.no_stocks")}/>
            ):srch.hits.map(function(h){
              return (
                <div key={h.sym} onClick={function(){ if(h.index){ setSearch(""); setActiveTab("indices"); } else openStock({sym:h.sym,name:h.name}); }} style={{display:"flex",alignItems:"center",gap:12,padding:"10px 16px",borderBottom:"1px solid "+BD,cursor:"pointer"}}>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:12,fontWeight:700,color:T1}}>{h.sym}</div>
                    <div style={{fontSize:11,color:T3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{h.name}</div>
                  </div>
                  {h.fno?<span style={{fontSize:10,fontWeight:700,color:BLUE,border:"1px solid "+BD,borderRadius:5,padding:"1px 5px"}}>F&amp;O</span>:null}
                  {h.index?<span style={{fontSize:10,fontWeight:700,color:T2,border:"1px solid "+BD,borderRadius:5,padding:"1px 5px"}}>INDEX</span>:null}
                  <span style={{color:T2,fontSize:14}}>&#8250;</span>
                </div>
              );
            })}
          </div>
        </div>
      ):null}

      {!search&&activeTab=="stocks"?<MarketsTop setTab={props.setTab} onStock={openStock} onTool={props.onTool}/>:null}

      {/* STOCKS: NIFTY 50 constituents */}
      {!search&&activeTab=="stocks"?(
        <div style={{margin:D.on?"4px 16px 0":"4px 0 0"}}>
          <div data-testid="markets-flat-list" style={Object.assign({borderTop:"1px solid "+BD}, D.on ? {display:"grid",gridTemplateColumns:"repeat(auto-fill, minmax(min(100%, 440px), 1fr))",columnGap:24} : {})}>
            {stockRows.length==0?(
              <Unavailable loading={scanLoading}/>
            ):stockRows.map(function(s){
              var sub = quoteSubtitle(null, s.sym);
              return <QuoteRow key={s.sym} name={s.sym} tag={s.fno?"F&O":null} time={s.note || ""} venue={sub.venue} live={!!(s.q && s.q.status=="LIVE")}
                price={s.price} change={s.chg} pct={s.chgPct} onClick={function(){openStock(s);}}/>;
            })}
          </div>
        </div>
      ):null}

      {/* INDICES */}
      {!search&&activeTab=="indices"?(
        <div style={{padding:D.on?"4px 16px":"4px 0"}}>
          <div style={{borderTop:"1px solid "+BD}}>
          {INDEX_ITEMS.map(function(ix){
            var q=quotes[ix.sym];
            var has=q&&q.price!=null;
            var pct=has?q.changePct:null;
            return <QuoteRow key={ix.sym} name={IDX_SHORT[ix.sym] || ix.sym} time={has?priceStamp(q).text:""} venue={has?(ix.sym=="SENSEX"?"BSE":"NSE")+" \u2022 Index":"Waiting for feed"} live={!!(q && q.status=="LIVE")} invert={ix.sym=="VIX"}
              price={has?q.price:null} change={has?q.change:null} pct={pct} onClick={has?function(){ setSelIdx({label:ix.name,key:ix.sym,ltp:q.price,up:(pct||0)>=0,pct:pct!=null?parseFloat(pct.toFixed(2)):0}); }:undefined}/>;
          })}
          </div>
        </div>
      ):null}

      {/* SECTORS: NSE sector indices (scanner, real daily candles) */}
      {!search&&activeTab=="sectors"?(
        <div style={{padding:D.on?"12px 16px":"8px 10px"}}>
          {(scan.sectors||[]).length==0?<Unavailable loading={scanLoading}/>:null}
          {(scan.sectors||[]).slice().sort(function(a,b){ return b.chgPct-a.chgPct; }).map(function(s){
            var up=s.chgPct>=0;
            return (
              <div key={s.sym} style={{borderBottom:"1px solid "+TH.border2,padding:"11px 14px",display:"flex",alignItems:"center",gap:12,cursor:"pointer"}} onClick={function(){setSelSector(s);}}>
                <div style={{flex:1}}>
                  <div style={{fontSize:14,fontWeight:700,color:T1}}>NIFTY {s.sym}</div>
                  <div style={{fontSize:11,color:T3,marginTop:2}}>1W {fmtPct(s.chg1w)} &#183; 1M {fmtPct(s.chg1m)}</div>
                </div>
                <div style={{fontSize:14,fontWeight:900,color:up?TH.up:TH.down,whiteSpace:"nowrap"}}>{fmtChg(s.chg,s.chgPct,s.ltp)}</div>
                <span style={{color:T2,fontSize:14}}>&#8250;</span>
              </div>
            );
          })}
          {(scan.sectors||[]).length?<div style={{fontSize:11,color:T3}}>{t("mk.daily_close","Daily close")} {scan.sectors[0].date||""}</div>:null}
        </div>
      ):null}

      {/* 52W HIGH/LOW among the NIFTY 50 */}
      {!search&&activeTab=="52w"?(
        <div style={{padding:D.on?"12px 16px":"8px 10px"}}>
          <div style={{fontSize:12,fontWeight:700,color:TH.up,letterSpacing:0.8,marginBottom:8}}>{t("mk.52w_high")}</div>
          <div style={{borderTop:"1px solid "+BD,marginBottom:16}}>{W52List({rows:nearHigh,high:true})}</div>
          <div style={{fontSize:12,fontWeight:700,color:TH.down,letterSpacing:0.8,marginBottom:8}}>{t("mk.52w_low")}</div>
          <div style={{borderTop:"1px solid "+BD,marginBottom:8}}>{W52List({rows:nearLow,high:false})}</div>
          {dataDate?<div style={{fontSize:11,color:T3}}>{t("mk.52w_close","From daily candles. Close of")} {dataDate}</div>:null}
        </div>
      ):null}

      {/* VOLUME vs 15-session average among the NIFTY 50 */}
      {!search&&activeTab=="volume"?(
        <div style={{padding:D.on?"12px 16px":"8px 10px"}}>
          <div style={{fontSize:12,fontWeight:700,color:T3,letterSpacing:0.8,marginBottom:8}}>{t("mk.vol_ratio_head","VOLUME VS 15-SESSION AVERAGE")}</div>
          <div style={{borderTop:"1px solid "+BD,marginBottom:8}}>
            {volLeaders.length==0?<Unavailable loading={scanLoading}/>:volLeaders.map(function(s,i){
              var barW = Math.round((s.volRatio/volLeaders[0].volRatio)*100);
              var col = s.chgPct==null?T2:(s.chgPct>=0?TH.up:TH.down);
              return (
                <div key={s.sym} style={{padding:"10px 16px",borderBottom:i<volLeaders.length-1?"1px solid "+BD:"none",cursor:"pointer"}} onClick={function(){openStock(s);}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4}}>
                    <div style={{display:"flex",alignItems:"center",gap:8}}>
                      <span style={{fontSize:12,fontWeight:700,color:T3,minWidth:16}}>#{i+1}</span>
                      <div>
                        <div style={{fontSize:12,fontWeight:700,color:T1}}>{s.sym}</div>
                        <div style={{fontSize:11,color:T2}}>{fmtPrice(s.ltp)}</div>
                      </div>
                    </div>
                    <div style={{textAlign:"right"}}>
                      <div style={{fontSize:14,fontWeight:800,color:BLUE}}>{s.volRatio.toFixed(2)}x</div>
                      <div style={{fontSize:12,fontWeight:700,color:col,whiteSpace:"nowrap"}}>{fmtChg(s.chg,s.chgPct,s.ltp)}</div>
                    </div>
                  </div>
                  <div style={{height:3,background:"rgba(96,165,250,0.1)",borderRadius:2}}>
                    <div style={{height:3,background:"rgba(96,165,250,0.6)",borderRadius:2,width:barW+"%"}}></div>
                  </div>
                </div>
              );
            })}
          </div>
          {dataDate?<div style={{fontSize:11,color:T3}}>{t("mk.daily_close","Daily close")} {dataDate}</div>:null}
        </div>
      ):null}

    </div>
  );
}
