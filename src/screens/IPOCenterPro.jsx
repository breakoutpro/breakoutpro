import { useState, useEffect } from "react";
import { STATUSES, EDUCATIONAL_TEXT, readIpoList } from "./IPOCenterData";
import { useIPOCenterBookmarks } from "../hooks/useIPOCenterBookmarks";
import { useTheme } from "../theme/ThemeProvider";
import dataService from "../services/dataService";

// BreakoutPro - IPOCenterPro.jsx
// IPO Center: the provider's IPO list (/api/market?action=ipo, read fail-closed by
// readIpoList) with search, status filter and the user's own bookmarks. With no live
// answer it shows "Data unavailable - no live source connected yet" and keeps the
// educational explainers. Never a listing-gain prediction.
// Rules: no backtick, no triple-equals, ASCII only.

function Explain(props){
  var c = useTheme().c;
  return (
    <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:16,padding:12,marginBottom:12}}>
      <div style={{fontSize:12,fontWeight:800,color:c.text2,marginBottom:8}}>{props.title.toUpperCase()}</div>
      <div style={{fontSize:12,color:c.text1,lineHeight:1.6}}>{props.text}</div>
    </div>
  );
}

export default function IPOCenterPro(props){
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  var c = theme.c;
  var CARD = c.card, BD = c.border, T1 = c.text1, T2 = c.text2, T3 = c.text3, BLUE = c.blue;
  var onBack = props.onBack || function(){};
  var bookmarks = useIPOCenterBookmarks(); // single instance for this whole subtree

  var [feed, setFeed] = useState({ state:"loading", rows:[] });
  var [filter, setFilter] = useState("All");
  var [search, setSearch] = useState("");

  useEffect(function(){
    var alive = true;
    dataService.getIPO().then(function(d){
      if(!alive) return;
      var rows = readIpoList(d);
      setFeed({ state:rows.length ? "ok" : "unavailable", rows:rows });
    });
    return function(){ alive = false; };
  }, []);

  var rows = feed.rows.filter(function(i){
    if(filter!="All" && i.status!=filter) return false;
    if(search.trim() && i.company.toLowerCase().indexOf(search.trim().toLowerCase())<0) return false;
    return true;
  });

  return (
    <div style={{background:c.bg,minHeight:"100vh",fontFamily:"Inter,Arial,sans-serif",paddingBottom:40}}>
      <div style={{background:CARD,padding:"12px 16px",borderBottom:"1px solid "+BD,display:"flex",alignItems:"center",gap:12}}>
        <button onClick={onBack} style={{background:c.card2,border:"none",borderRadius:8,width:44,height:44,color:T1,fontSize:16,cursor:"pointer"}}>&#8592;</button>
        <div>
          <div style={{fontSize:18,fontWeight:800,color:T1}}>IPO Center Pro</div>
          <div style={{fontSize:12,color:T2}}>Mainboard and SME issues</div>
        </div>
      </div>

      <div style={{padding:16}}>
        {feed.state=="ok" ? (
          <div>
            <input value={search} onChange={function(e){setSearch(e.target.value);}} placeholder="Search IPO..." style={{width:"100%",background:CARD,border:"1px solid "+BD,borderRadius:16,padding:"12px 12px",color:T1,fontSize:14,fontFamily:"inherit",boxSizing:"border-box",marginBottom:12}}/>
            <div style={{display:"flex",gap:8,marginBottom:12,flexWrap:"wrap"}}>
              {["All"].concat(STATUSES).map(function(s){
                var act=s==filter;
                return <button key={s} onClick={function(){setFilter(s);}} style={{background:act?BLUE:"transparent",border:"1px solid "+(act?BLUE:BD),borderRadius:9,padding:"8px 12px",color:act?"#fff":T2,fontSize:12,fontWeight:act?800:600,cursor:"pointer",fontFamily:"inherit",minHeight:44}}>{s}</button>;
              })}
            </div>
            <div style={{fontSize:12,fontWeight:800,color:T2,marginBottom:8}}>IPOS ({rows.length})</div>
            {rows.length==0 ? (
              <div style={{background:CARD,border:"1px solid "+BD,borderRadius:16,padding:16,textAlign:"center",color:T3,fontSize:12,marginBottom:12}}>No IPOs match your filters.</div>
            ) : rows.map(function(ipo){
              var saved = bookmarks.isBookmarked(ipo.id);
              var facts = [ipo.priceBand, ipo.lotSize ? "Lot " + ipo.lotSize : null, ipo.sme ? "SME" : null].filter(Boolean);
              var dates = [ipo.open ? "Open " + ipo.open : null, ipo.close ? "Close " + ipo.close : null, ipo.listing ? "Listing " + ipo.listing : null].filter(Boolean);
              return (
                <div key={ipo.status + ipo.id} style={{background:CARD,border:"1px solid "+BD,borderRadius:14,padding:"10px 12px",marginBottom:8}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{fontSize:14,fontWeight:700,color:T1,marginBottom:2}}>{ipo.company}</div>
                      <div style={{fontSize:12,color:BLUE,fontWeight:700}}>{ipo.status}</div>
                      {facts.length ? <div style={{fontSize:12,color:T2,marginTop:2}}>{facts.join("  |  ")}</div> : null}
                      {dates.length ? <div style={{fontSize:12,color:T3,marginTop:2}}>{dates.join("  |  ")}</div> : null}
                    </div>
                    <span onClick={function(){ bookmarks.toggleBookmark(ipo.id); }} style={{fontSize:18,color:saved?T2:T3,minWidth:44,minHeight:44,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer"}}>{saved?"\u2605":"\u2606"}</span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{background:CARD,border:"1px solid "+BD,borderRadius:12,padding:12,marginBottom:16,fontSize:12,color:T2}}>
            {feed.state=="loading" ? "Loading..." : "Data unavailable - no live source connected yet."}
          </div>
        )}

        <div style={{fontSize:12,fontWeight:800,color:T2,marginBottom:12,marginTop:16}}>EDUCATIONAL SECTION</div>
        <Explain title="What is an IPO?" text={EDUCATIONAL_TEXT.whatIsIPO}/>
        <Explain title="How to Apply?" text={EDUCATIONAL_TEXT.howToApply}/>
        <Explain title="Risks" text={EDUCATIONAL_TEXT.risks}/>
        <Explain title="Listing Gains" text={EDUCATIONAL_TEXT.listingGains}/>
      </div>
    </div>
  );
}
