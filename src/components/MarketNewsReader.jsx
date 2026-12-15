import { useEffect, useRef } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useMarketNews } from "../state/liveFeeds";

// BreakoutPro - components/MarketNewsReader.jsx
// Market News Reader: a drawer that slides up over the current screen when a Breaking News
// headline is tapped. The tapped story is shown first, expanded (publisher, time, the feed's own
// summary and a link to the full story on the publisher's site), followed by all the other
// market headlines. Closes with the X, the Back gesture / button or a tap on the dim area.
// Source: the shared /api/news?scope=india store (ET / Moneycontrol / Livemint RSS). Nothing invented.
// props: open, startIndex, onClose
// Rules: no backtick, no triple-equals, ASCII only.

export function newsAgo(iso, now){
  var t = Date.parse(iso || "");
  if(!isFinite(t)) return "";
  var m = Math.max(0, Math.round(((now || Date.now()) - t) / 60000));
  if(m < 60) return m + "m ago";
  var h = Math.round(m / 60);
  if(h < 24) return h + "h ago";
  return Math.round(h / 24) + "d ago";
}

export function shortSource(s){
  if(!s) return "";
  return s.replace(" Markets", "").replace("Economic Times", "ET");
}

// Tapped story first, then the rest in their original (newest first) order.
export function readerOrder(items, startIndex){
  var list = (items || []).slice();
  var i = startIndex != null ? Number(startIndex) : -1;
  if(i > 0 && i < list.length){ var first = list.splice(i, 1)[0]; list.unshift(first); }
  return list;
}

export default function MarketNewsReader(props){
  var c = useTheme().c;
  var news = useMarketNews();
  var closeRef = useRef(props.onClose);
  closeRef.current = props.onClose;

  // Back (browser / Android gesture) closes the drawer instead of leaving the screen.
  useEffect(function(){
    if(!props.open) return;
    var pushed = false;
    try{ window.history.pushState({ bpNewsReader:1 }, "", ""); pushed = true; }catch(e){}
    function onPop(){ pushed = false; if(closeRef.current) closeRef.current(true); }
    function onKey(e){ if(e.key == "Escape" && closeRef.current) closeRef.current(); }
    window.addEventListener("popstate", onPop);
    window.addEventListener("keydown", onKey);
    return function(){
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("keydown", onKey);
      if(pushed){ try{ if(window.history.state && window.history.state.bpNewsReader) window.history.back(); }catch(e){} }
    };
  }, [props.open]);

  if(!props.open) return null;
  var list = readerOrder(news.items, props.startIndex);
  var now = Date.now();

  return (
    <div data-testid="news-reader" role="dialog" aria-modal="true" aria-label="Market News Reader"
      style={{ position:"fixed", inset:0, zIndex:1200, display:"flex", alignItems:"flex-end", justifyContent:"center" }}>
      <div onClick={function(){ props.onClose(); }} style={{ position:"absolute", inset:0, background:"rgba(0,0,0,0.55)" }}></div>
      <div style={{ position:"relative", width:"100%", maxWidth:720, maxHeight:"86vh", display:"flex", flexDirection:"column", background:c.bg, borderTop:"1px solid " + c.border, borderRadius:"14px 14px 0 0", animation:"bpReaderUp 0.18s ease-out" }}>
        <style>{"@keyframes bpReaderUp{from{transform:translateY(24px);opacity:0.6}to{transform:translateY(0);opacity:1}}"}</style>
        <div style={{ display:"flex", alignItems:"center", gap:10, padding:"12px 14px", borderBottom:"1px solid " + c.border }}>
          <span style={{ width:8, height:8, borderRadius:"50%", background:c.down }}></span>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontSize:15, fontWeight:900, color:c.text1 }}>Market News</div>
            <div style={{ fontSize:11, color:c.text3 }}>{news.sources && news.sources.length ? news.sources.map(shortSource).join(", ") : "Indian market headlines"}</div>
          </div>
          <button onClick={function(){ props.onClose(); }} aria-label="Close news" style={{ width:36, height:36, borderRadius:8, background:c.card2, border:"1px solid " + c.border, color:c.text1, fontSize:16, cursor:"pointer" }}>&#215;</button>
        </div>
        <div style={{ overflowY:"auto", padding:"8px 14px 24px", WebkitOverflowScrolling:"touch" }}>
          {!list.length ? <div style={{ padding:"24px 0", fontSize:12, color:c.text2 }}>{news.state == "loading" ? "Loading market headlines..." : "Market news unavailable right now."}</div> : null}
          {list.map(function(n, i){
            var top = i == 0;
            return (
              <div key={(n.link || n.title) + i} style={{ padding:"12px 0", borderBottom:i < list.length - 1 ? "1px solid " + c.border : "none" }}>
                <div style={{ fontSize:11, fontWeight:700, color:c.text3, marginBottom:4 }}>{shortSource(n.source)}{n.pubDate ? " \u00b7 " + newsAgo(n.pubDate, now) : ""}</div>
                <div style={{ fontSize:top ? 16 : 14, fontWeight:800, color:c.text1, lineHeight:1.4 }}>{n.title}</div>
                {n.summary ? <div style={{ fontSize:13, color:c.text2, lineHeight:1.6, marginTop:6 }}>{n.summary}</div> : null}
                {n.link ? (
                  <a href={n.link} target="_blank" rel="noopener noreferrer" style={{ display:"inline-block", marginTop:8, fontSize:12, fontWeight:800, color:c.blue, textDecoration:"none" }}>
                    Read full story{n.source ? " on " + shortSource(n.source) : ""} &#8599;
                  </a>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
