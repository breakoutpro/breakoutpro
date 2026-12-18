import { useEffect, useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useLang } from "../../i18n/translations";
import { BrandMark } from "../../components/BrandLogo";
import { traderText } from "./homeTraderLang";

// BreakoutPro - home/HomeDailyBanner.jsx
// Daily Market Banner bar on Home (Dec 18 2026). One slim row: the Breakout
// Pro mark, today's banner as a small thumbnail (tap to see it full size),
// and Download / Share buttons. The 1080 x 1350 PNG is drawn on the server
// (api/social/news-poster?kind=daily) with the same logo as the app, filled
// only from live market data; where a feed has nothing the server says so
// (Data unavailable) and no numbers are made up. Nothing is posted anywhere:
// the user downloads or shares it themselves.
// props: compact (phone)
// Rules: no backtick, no triple-equals, ASCII only.

var API = "/api/social/news-poster?kind=daily&format=json";

export function bannerFileName(b){
  var iso = b && b.iso ? String(b.iso).slice(0, 10) : "";
  return "breakoutpro-market" + (iso ? "-" + iso : "") + ".png";
}

function fetchBlob(url){
  return fetch(url).then(function(r){
    if(!r.ok) throw new Error("http " + r.status);
    return r.blob();
  });
}

export default function HomeDailyBanner(props){
  var c = useTheme().c;
  var tx = traderText(useLang());
  var [st, setSt] = useState({ state:"loading" });
  var [big, setBig] = useState(false);
  var [note, setNote] = useState("");
  var [busy, setBusy] = useState(false);
  var [tries, setTries] = useState(0);

  useEffect(function(){
    var alive = true;
    setSt({ state:"loading" });
    fetch(API).then(function(r){ return r.json(); }).then(function(j){
      if(!alive) return;
      if(j && j.ok && j.imageUrl) setSt({ state:"ok", url:j.imageUrl, b:(j.payload && j.payload.b) || {}, cap:j.captions || {} });
      else setSt({ state:"none" });
    }).catch(function(){ if(alive) setSt({ state:"fail" }); });
    return function(){ alive = false; };
  }, [tries]);

  var ok = st.state == "ok";
  var name = ok ? bannerFileName(st.b) : "breakoutpro-market.png";
  var canShare = typeof navigator != "undefined" && !!navigator.share;

  function download(){
    if(!ok || busy) return;
    setBusy(true); setNote("");
    fetchBlob(st.url).then(function(blob){
      var u = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = u; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function(){ URL.revokeObjectURL(u); }, 4000);
    }).catch(function(){ setNote(tx.bFail); }).then(function(){ setBusy(false); });
  }

  function share(){
    if(!ok || busy) return;
    setBusy(true); setNote("");
    fetchBlob(st.url).then(function(blob){
      var file = new File([blob], name, { type:"image/png" });
      var text = (st.cap && st.cap.short) || "Breakout Pro daily market update";
      if(navigator.canShare && navigator.canShare({ files:[file] })) return navigator.share({ files:[file], title:"Breakout Pro", text:text });
      setNote(tx.bNoShare);
    }).catch(function(e){ if(!e || e.name != "AbortError") setNote(tx.bNoShare); }).then(function(){ setBusy(false); });
  }

  var sub = ok
    ? tx.bReady + (st.b.date ? " \u00b7 " + st.b.date : "") + (st.b.time ? " \u00b7 " + tx.bAsOf + " " + st.b.time : "")
    : (st.state == "loading" ? tx.bLoading : (st.state == "none" ? tx.bNone : tx.bFail));
  var btn = function(primary, off){
    return {flexShrink:0,padding:"6px 12px",borderRadius:4,border:"1px solid "+(primary ? c.blue : c.border),background:primary ? c.blue : "transparent",color:primary ? "#FFFFFF" : c.text1,fontSize:12,fontWeight:800,cursor:off ? "default" : "pointer",opacity:off ? 0.5 : 1,lineHeight:"18px"};
  };

  return (
    <div data-testid="home-daily-banner" style={{display:"flex",flexDirection:"column",gap:4,background:c.card,border:"1px solid "+c.border,borderRadius:4,padding:"6px 8px",minWidth:0,boxSizing:"border-box"}}>
      <div style={{display:"flex",alignItems:"center",gap:8,minWidth:0,flexWrap:props.compact ? "wrap" : "nowrap"}}>
        {ok ? (
          <button type="button" data-testid="daily-banner-thumb" title={tx.bView} onClick={function(){ setBig(true); }}
            style={{flexShrink:0,padding:0,border:"1px solid "+c.border,borderRadius:3,background:"#0B1220",cursor:"pointer",lineHeight:0}}>
            <img src={st.url} alt={tx.bTitle} width={36} height={45} loading="lazy" style={{display:"block",width:36,height:45,objectFit:"cover",borderRadius:2}}/>
          </button>
        ) : <BrandMark size={32}/>}
        <span style={{display:"flex",flexDirection:"column",minWidth:0,flex:1}}>
          <span style={{fontSize:12,fontWeight:800,color:c.text1,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{tx.bTitle}</span>
          <span data-testid="daily-banner-status" style={{fontSize:12,color:st.state == "ok" ? c.text2 : c.text3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{sub}</span>
        </span>
        <span style={{display:"flex",gap:6,flexShrink:0,marginLeft:props.compact ? "auto" : 0}}>
          {st.state == "fail" ? (
            <button type="button" style={btn(false, false)} onClick={function(){ setTries(tries + 1); }}>{tx.bRetry}</button>
          ) : null}
          <button type="button" data-testid="daily-banner-download" disabled={!ok || busy} onClick={download} style={btn(true, !ok || busy)}>{tx.bDownload}</button>
          {canShare ? <button type="button" data-testid="daily-banner-share" disabled={!ok || busy} onClick={share} style={btn(false, !ok || busy)}>{tx.bShare}</button> : null}
        </span>
      </div>
      {note ? <div role="status" style={{fontSize:12,color:c.text3}}>{note}</div> : null}
      {big && ok ? (
        <div role="dialog" aria-modal="true" aria-label={tx.bTitle} data-testid="daily-banner-view" onClick={function(){ setBig(false); }}
          style={{position:"fixed",inset:0,zIndex:1000,background:"rgba(0,0,0,0.78)",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:10,padding:16,boxSizing:"border-box"}}>
          <img src={st.url} alt={tx.bTitle} onClick={function(e){ e.stopPropagation(); }}
            style={{maxWidth:"100%",maxHeight:"calc(100vh - 110px)",width:"auto",height:"auto",borderRadius:6,boxShadow:"0 10px 40px rgba(0,0,0,0.5)"}}/>
          <div style={{display:"flex",gap:8}} onClick={function(e){ e.stopPropagation(); }}>
            <button type="button" onClick={download} style={btn(true, busy)}>{tx.bDownload}</button>
            {canShare ? <button type="button" onClick={share} style={Object.assign(btn(false, busy), {color:"#FFFFFF",borderColor:"#FFFFFF"})}>{tx.bShare}</button> : null}
            <button type="button" onClick={function(){ setBig(false); }} style={Object.assign(btn(false, false), {color:"#FFFFFF",borderColor:"#FFFFFF"})}>{tx.bClose}</button>
          </div>
          <div style={{fontSize:12,color:"#CBD5E1",textAlign:"center",maxWidth:520}}>{note || tx.bNote}</div>
        </div>
      ) : null}
    </div>
  );
}
