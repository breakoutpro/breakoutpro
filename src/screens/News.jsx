import { useState } from "react";

import { useTheme } from "../theme/ThemeProvider";
import { t, useLang } from "../i18n/translations";
import { useResponsive } from "../hooks/useResponsive";
import NewsSidePanel from "./news/NewsSidePanel";
var DB = "#07111F";
var CB = "#12233D";
var BD = "#203A5A";
var BLUE = "#3B82F6";
var G = "#00C853";
var G2 = "#22C55E";
var R = "#EF4444";
var T1 = "#FFFFFF";
var T2 = "#C9D4E5";
var T3 = "#8A9BB5";

function shareNews(n, isAdmin) {
  if (!isAdmin) return;
  var text = "MARKET NEWS\n\n" + n.title + "\n\n" + (n.source ? "Source: " + n.source + "\n\n" : "") + "Read more at BreakoutPro: https://breakoutpro.in\n\n#MarketNews #NSE #BSE #IndianMarkets #StockMarket";
  if (navigator.share) {
    navigator.share({title: "BreakoutPro Market Alert", text: text, url: "https://breakoutpro.in"});
  } else {
    window.open("https://api.whatsapp.com/send?text=" + encodeURIComponent(text));
  }
}

export default function NewsScreen(props) {
  useLang();
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  BD=theme.c.border; CB=theme.c.card; DB=theme.c.bg; G2=theme.c.up; R=theme.c.down; T2=theme.c.text2;
  // Theme-sourced overrides - shadow the module-level hardcoded fallbacks above.
  var BLUE = theme.c.blue, G = theme.c.brand; T1=theme.c.text1;

  var allNews = props.news || [];
  var overnightNews = props.overnightNews || [];
  var isAdmin = props.isAdmin || false;
  var newsStatus = props.newsStatus || "ok";
  var setTab = props.setTab;
  var [shareId, setShareId] = useState(null);
  var [filter, setFilter] = useState("all");
  // Dec 23 audit (his ask): laptop / desktop = 2 columns, news feed 65% + movers / sector impact 35%.
  var wide = useResponsive().winW >= 1024;

  var nowHour = new Date().getHours();
  var showOvernightToggle = nowHour < 9 && overnightNews.length > 0;
  var news = filter=="overnight" ? overnightNews : filter=="good" ? allNews.filter(function(n){return n.sentiment=="good";}) : filter=="bad" ? allNews.filter(function(n){return n.sentiment=="bad";}) : allNews;

  function doShare(n, platform) {
    var text = "MARKET UPDATE\n\n" + n.title + "\n\n" + (n.source ? "Source: " + n.source + "\n\n" : "") + "For live alerts: https://breakoutpro.in\n\n#MarketNews #NSE #StockMarket #IndianMarkets";
    if (platform=="whatsapp") window.open("https://api.whatsapp.com/send?text=" + encodeURIComponent(text));
    else if (platform=="telegram") window.open("https://t.me/share/url?url=https://breakoutpro.in&text=" + encodeURIComponent(text));
    else if (platform=="twitter") window.open("https://twitter.com/intent/tweet?text=" + encodeURIComponent(text.slice(0,240)));
    else {
      try{navigator.clipboard.writeText(text);}catch(e){}
    }
    setShareId(null);
  }

  return (
    <div style={{background:DB, minHeight:"100vh", fontFamily:"Inter,Arial,sans-serif", paddingBottom:80}}>

      {/* Header */}
      <div style={{background:CB, padding:"16px 16px", borderBottom:"1px solid "+BD}}>
        <div style={{display:"flex", justifyContent:"space-between", alignItems:"center"}}>
          <div style={{display:"flex",alignItems:"center",gap:12}}>
            <button onClick={function(){setTab&&setTab("home");}} style={{background:"rgba(255,255,255,0.06)",border:"none",borderRadius:8,width:44,height:44,color:T1,fontSize:14,cursor:"pointer",flexShrink:0}}>&#8592;</button>
            <div>
              <div style={{fontSize:16, fontWeight:900, color:T1}}>{t("news.title_a")} <span style={{color:BLUE}}>{t("news.title_b")}</span></div>
              <div style={{fontSize:12, color:T2}}>{t("news.sub")}</div>
            </div>
          </div>
          <div style={{display:"flex", gap:8}}>
            <button onClick={function(){setTab&&setTab("newsstudio");}} style={{background:"rgba(37,99,235,0.15)",border:"1px solid rgba(37,99,235,0.3)",borderRadius:20,padding:"4px 12px",color:theme.c.gold,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>{t("news.studio")}</button>
            {isAdmin?(
              <button onClick={function(){setTab&&setTab("share");}} style={{background:"rgba(59,130,246,0.15)",border:"1px solid rgba(59,130,246,0.3)",borderRadius:20,padding:"4px 12px",color:BLUE,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>{t("news.create")}</button>
            ):null}
          </div>
        </div>
      </div>

      <div style={wide ? {padding:"12px 16px 0",display:"grid",gridTemplateColumns:"minmax(0, 65fr) minmax(300px, 35fr)",gap:16,alignItems:"start"} : {padding:"12px 16px 0"}}>
      <div style={{minWidth:0}}>

        {/* Filters */}
        <div style={{display:"flex",gap:8,marginBottom:12,overflowX:"auto"}}>
          {[["all",t("news.f.all")],["good",t("news.f.good")],["bad",t("news.f.bad")]].concat(showOvernightToggle?[["overnight",t("news.f.overnight")]]:[]).map(function(f){
            var act = filter==f[0];
            var col = f[0]=="good"?G2:f[0]=="bad"?R:f[0]=="overnight"?BLUE:BLUE;
            return <button key={f[0]} onClick={function(){setFilter(f[0]);}} style={{flexShrink:0,background:act?col+"18":"rgba(255,255,255,0.04)",border:"1px solid "+(act?col:BD),borderRadius:20,padding:"8px 12px",color:act?col:T2,fontSize:12,fontWeight:act?700:400,cursor:"pointer",fontFamily:"inherit"}}>{f[1]}</button>;
          })}
        </div>

        {news.length==0?(
          <div style={{textAlign:"center", padding:"40px 0"}}>
            <div style={{fontSize:32, marginBottom:12}}>&#128240;</div>
            <div style={{fontSize:14, fontWeight:700, color:T1, marginBottom:4}}>{allNews.length>0 ? t("news.none_filter") : newsStatus=="loading" ? t("news.loading") : t("news.unavail")}</div>
            {allNews.length>0 ? null : <div style={{fontSize:12, color:T2}}>{newsStatus=="loading" ? t("news.loading_sub") : t("news.unavail_sub")}</div>}
          </div>
        ):null}

        {news.map(function(n, i) {
          var isShareOpen = shareId==i;
          return (
            <div key={i} style={{background:CB, border:"1px solid "+BD, borderRadius:16, marginBottom:12, overflow:"hidden"}}>

              {/* News card */}
              <div style={{padding:"16px 16px 12px"}}>
                <div style={{display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:12}}>
                  <div style={{flex:1}}>
                    <div style={{display:"flex",gap:8,marginBottom:8,flexWrap:"wrap"}}>
                      {n.sentiment=="good"?<span style={{fontSize:12,fontWeight:700,color:T1,background:"rgba(59,130,246,0.08)",border:"1px solid rgba(59,130,246,0.3)",borderRadius:6,padding:"4px 8px",display:"flex",alignItems:"center",gap:4}}><span style={{width:5,height:5,borderRadius:"50%",background:G2,display:"inline-block"}}></span>{t("news.tag.good")}</span>:null}
                      {n.sentiment=="bad"?<span style={{fontSize:12,fontWeight:700,color:T1,background:"rgba(59,130,246,0.08)",border:"1px solid rgba(59,130,246,0.3)",borderRadius:6,padding:"4px 8px",display:"flex",alignItems:"center",gap:4}}><span style={{width:5,height:5,borderRadius:"50%",background:R,display:"inline-block"}}></span>{t("news.tag.bad")}</span>:null}
                      {n.stock?<span style={{fontSize:12,fontWeight:700,color:BLUE,background:"rgba(37,99,235,0.15)",borderRadius:6,padding:"4px 8px"}}>{n.stock}</span>:null}
                    </div>
                    <div style={{fontSize:12, fontWeight:700, color:T1, lineHeight:1.5, marginBottom:8}}>{n.title}</div>
                    <div style={{display:"flex", gap:8, alignItems:"center"}}>
                      {n.source?<span style={{fontSize:12, color:BLUE, fontWeight:600, background:"rgba(59,130,246,0.1)", borderRadius:10, padding:"4px 8px"}}>{n.source}</span>:null}
                      {n.pubDate?<span style={{fontSize:12, color:T2}}>{n.pubDate}</span>:null}
                    </div>
                  </div>
                  {/* Share button - Admin only */}
                  {isAdmin?(
                    <button onClick={function(){setShareId(isShareOpen?null:i);}} style={{background:isShareOpen?"rgba(59,130,246,0.2)":"rgba(255,255,255,0.06)",border:"1px solid "+(isShareOpen?BLUE:BD),borderRadius:8,padding:"8px 8px",cursor:"pointer",flexShrink:0,fontFamily:"inherit",display:"flex",alignItems:"center",gap:4}}>
                      <span style={{fontSize:12}}>&#8679;</span>
                      <span style={{fontSize:12,fontWeight:700,color:isShareOpen?BLUE:T2}}>{t("news.share")}</span>
                    </button>
                  ):null}
                </div>
              </div>

              {/* Share panel - opens when share tapped */}
              {isShareOpen&&isAdmin?(
                <div style={{background:"rgba(59,130,246,0.06)",borderTop:"1px solid rgba(59,130,246,0.15)",padding:"12px 16px"}}>
                  <div style={{fontSize:12,fontWeight:700,color:BLUE,marginBottom:8}}>{t("news.share_this")}</div>
                  <div style={{display:"flex",gap:8}}>
                    {[["W","WhatsApp","#25D366","whatsapp"],["TG","Telegram","#229ED9","telegram"],["X","Twitter","#1DA1F2","twitter"],["CP",t("news.copy"),"#F59E0B","copy"]].map(function(p){
                      return (
                        <button key={p[0]} onClick={function(){doShare(n,p[3]);}} style={{flex:1,background:p[2]+"18",border:"1px solid "+p[2]+"44",borderRadius:8,padding:"8px 4px",cursor:"pointer",fontFamily:"inherit",textAlign:"center"}}>
                          <div style={{width:22,height:22,borderRadius:5,background:p[2],display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 3px"}}><span style={{fontSize:12,fontWeight:900,color:"#fff"}}>{p[0]}</span></div>
                          <div style={{fontSize:12,color:p[2],fontWeight:600}}>{p[1]}</div>
                        </button>
                      );
                    })}
                  </div>
                  {/* Read more */}
                  {n.link?(
                    <button onClick={function(){window.open(n.link);}} style={{width:"100%",marginTop:8,background:"rgba(255,255,255,0.04)",border:"1px solid "+BD,borderRadius:8,padding:"8px",color:T2,fontSize:12,cursor:"pointer",fontFamily:"inherit"}}>{t("news.read_full")}</button>
                  ):null}
                </div>
              ):null}

            </div>
          );
        })}

      </div>
      {wide ? <div style={{position:"sticky",top:12}}><NewsSidePanel news={allNews} onStock={props.onStock} setTab={setTab}/></div> : null}
      </div>
    </div>
  );
}
