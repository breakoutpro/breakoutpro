import { useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { logoUrl, logoInitials } from "../../utils/stockLogos";

// BreakoutPro - components/news/NewsCards.jsx
// Dec 23 (his ask): Investing.com-style news cards, used by Market News and the News Reader.
//   TopStoryCard  - large photo on top, bold 2-line headline, source and time, stock badge
//   NewsListCard  - thumbnail on the left; stock badge, 2-line headline and time on the right
//   StockBadge    - [logo] SYMBOL +0.85% (live % from the shared quote store); tap = Range Intelligence
// Photos are the publisher's own (from its RSS feed); logos come from /api/news?logo=SYM.
// When a photo or logo is missing or fails to load, a clean fallback shows (stock initials or a
// plain news panel), never a broken image. The % change shows only when a real quote is there.
// Rules: no backtick, no triple-equals, ASCII only.

function fin(v){ return typeof v == "number" && isFinite(v); }

// Opens Range Intelligence for a stock: through the screen's own handler, or (inside the News
// Reader drawer, which has none) through the app-wide bp_open_stock event that App.jsx handles.
export function openStock(sym, onStock){
  if(!sym) return;
  if(onStock){ onStock({ sym:sym }); return; }
  try{ window.dispatchEvent(new CustomEvent("bp_open_stock", { detail:{ sym:sym } })); }catch(e){}
}

// "+0.85%" / "-1.20%" from a quote, or null when there is no real % change.
export function pctText(q){
  var p = q && q.price != null && q.status != "UNAVAILABLE" ? q.changePct : null;
  if(!fin(p)) return null;
  return (p >= 0 ? "+" : "") + p.toFixed(2) + "%";
}

var CLAMP2 = { display:"-webkit-box", WebkitLineClamp:2, WebkitBoxOrient:"vertical", overflow:"hidden" };
var CLAMP3 = { display:"-webkit-box", WebkitLineClamp:3, WebkitBoxOrient:"vertical", overflow:"hidden" };

export function StockLogo(props){
  var c = useTheme().c;
  var size = props.size || 18;
  var url = logoUrl(props.sym);
  var [bad, setBad] = useState(false);
  if(url && !bad){
    return (
      <img src={url} alt="" width={size} height={size} loading="lazy" decoding="async"
        onError={function(){ setBad(true); }}
        style={{ width:size, height:size, borderRadius:size > 24 ? 10 : 4, background:"#FFFFFF", objectFit:"contain", padding:size > 24 ? 4 : 1, boxSizing:"border-box", flexShrink:0 }}/>
    );
  }
  var txt = logoInitials(props.sym);
  return (
    <span aria-hidden="true" style={{ width:size, height:size, borderRadius:size > 24 ? 10 : 4, background:c.blue, color:"#FFFFFF", display:"inline-flex", alignItems:"center", justifyContent:"center",
      fontSize:Math.max(7, Math.round(size * (txt.length > 3 ? 0.3 : 0.38))), fontWeight:900, letterSpacing:0.2, flexShrink:0, lineHeight:1 }}>{txt}</span>
  );
}

export function StockBadge(props){
  var c = useTheme().c;
  if(!props.sym) return null;
  var pct = pctText(props.quote);
  var up = pct && pct.charAt(0) == "+";
  return (
    <button type="button" data-testid="news-stock-badge" title={"Open " + props.sym + " in Range Intelligence"}
      onClick={function(e){ e.stopPropagation(); if(props.onOpen) props.onOpen(); openStock(props.sym, props.onStock); }}
      style={{ display:"inline-flex", alignItems:"center", gap:6, maxWidth:"100%", background:c.card2 || "rgba(255,255,255,0.05)", border:"none",
        borderRadius:999, padding:"3px 10px 3px 4px", cursor:"pointer", fontFamily:"inherit", minHeight:26 }}>
      <StockLogo sym={props.sym} size={18}/>
      <span style={{ fontSize:11, fontWeight:900, color:c.text1, whiteSpace:"nowrap" }}>{props.sym}</span>
      {pct ? <span style={{ fontSize:11, fontWeight:800, color:up ? c.up : c.down, whiteSpace:"nowrap", fontVariantNumeric:"tabular-nums" }}>{pct}</span> : null}
    </button>
  );
}

// The photo, or a clean panel (stock logo, or a plain news mark with the publisher's name).
export function NewsPhoto(props){
  var c = useTheme().c;
  var [bad, setBad] = useState(false);
  var box = { width:props.w || "100%", height:props.h, aspectRatio:props.ratio || undefined, borderRadius:props.radius || 0, overflow:"hidden", flexShrink:0, position:"relative", background:c.card2 || c.bg };
  if(props.src && !bad){
    return (
      <div style={box}>
        <img src={props.src} alt="" loading={props.eager ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer"
          onError={function(){ setBad(true); }}
          style={{ width:"100%", height:"100%", objectFit:"cover", display:"block" }}/>
      </div>
    );
  }
  var small = !props.big;
  return (
    <div data-testid="news-photo-fallback" style={Object.assign({}, box, { display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:small ? 4 : 8,
      background:"linear-gradient(135deg, " + (c.card2 || c.card) + " 0%, " + c.bg + " 100%)", borderRight:small ? "1px solid " + c.border : "none" })}>
      {props.sym ? <StockLogo sym={props.sym} size={small ? 32 : 52}/> : <span style={{ fontSize:small ? 22 : 34, opacity:0.55 }}>&#128240;</span>}
      {props.source ? <span style={{ fontSize:small ? 9 : 11, fontWeight:800, color:c.text3, maxWidth:"90%", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{props.source}</span> : null}
    </div>
  );
}

function Meta(props){
  var c = useTheme().c;
  var bits = [props.source, props.time].filter(function(x){ return x; });
  if(!bits.length && !props.extra) return null;
  return (
    <div style={{ display:"flex", alignItems:"center", gap:8, marginTop:props.top || 6, minWidth:0 }}>
      <span style={{ flex:1, minWidth:0, fontSize:12.5, color:c.text3, fontWeight:500, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
        {props.time || ""}{props.source && props.time ? " \u00b7 " : ""}
        {props.source ? <span style={{ color:c.text2, fontWeight:700 }}>{props.source}</span> : null}
      </span>
      {props.extra || null}
    </div>
  );
}

function tapProps(onTap){
  if(!onTap) return {};
  return { role:"button", tabIndex:0, onClick:onTap, onKeyDown:function(e){ if(e.key == "Enter") onTap(); } };
}

// Dec 24 (his ask, Bloomberg India look): no card boxes. A story is photo + time + bold headline +
// stock pill on the page itself, with one thin divider line under it.
// props: n {title, image, sym, source}, time, quote, onStock, onTap, onOpen, extra, children, wide
export function TopStoryCard(props){
  var c = useTheme().c;
  var n = props.n || {};
  return (
    <div data-testid="news-top-story" style={{ borderBottom:"1px solid " + c.border, paddingBottom:14, marginBottom:4 }}>
      <div {...tapProps(props.onTap)} style={{ cursor:props.onTap ? "pointer" : "default" }}>
        <NewsPhoto src={n.image} sym={n.sym} source={props.source || n.source} big={true} eager={true} ratio="16 / 9" h={props.wide ? 300 : undefined} radius={2}/>
        <Meta source={props.source || n.source} time={props.time} extra={props.extra} top={10}/>
        <div style={Object.assign({ fontSize:props.wide ? 27 : 23, fontWeight:900, color:c.text1, lineHeight:1.18, letterSpacing:-0.5, marginTop:6 }, CLAMP3)}>{n.title}</div>
      </div>
      {n.sym ? <div style={{ marginTop:10 }}><StockBadge sym={n.sym} quote={props.quote} onStock={props.onStock} onOpen={props.onOpen}/></div> : null}
      {props.children || null}
    </div>
  );
}

// Flat news row: headline, time and stock pill on the left, a square photo on the right.
export function NewsListCard(props){
  var c = useTheme().c;
  var n = props.n || {};
  var sq = props.wide ? 96 : 80;
  return (
    <div data-testid="news-list-card" style={{ borderBottom:"1px solid " + c.border2 }}>
      <div style={{ display:"flex", gap:14, padding:"14px 0", alignItems:"flex-start" }}>
        <div style={{ flex:1, minWidth:0 }}>
          <div {...tapProps(props.onTap)} style={{ cursor:props.onTap ? "pointer" : "default" }}>
            <div style={Object.assign({ fontSize:props.wide ? 16.5 : 15.5, fontWeight:800, color:c.text1, lineHeight:1.3, letterSpacing:-0.2 }, CLAMP3)}>{n.title}</div>
            <Meta source={props.source || n.source} time={props.time} extra={props.extra}/>
          </div>
          {n.sym ? <div style={{ marginTop:8 }}><StockBadge sym={n.sym} quote={props.quote} onStock={props.onStock} onOpen={props.onOpen}/></div> : null}
        </div>
        <div {...tapProps(props.onTap)} style={{ cursor:props.onTap ? "pointer" : "default", flexShrink:0 }}>
          <NewsPhoto src={n.image} sym={n.sym} source={props.source || n.source} w={sq} h={sq} radius={4}/>
        </div>
      </div>
      {props.children || null}
    </div>
  );
}

// Unique stock symbols of a news list, for one useQuotes() call (capped so the quote request stays small).
export function newsSymbols(items, max){
  var out = [];
  (items || []).forEach(function(n){ if(n && n.sym && out.indexOf(n.sym) < 0) out.push(n.sym); });
  return out.slice(0, max || 20);
}

// Opens the publisher's story in a new tab.
export function openStory(link){
  if(!link) return;
  try{ window.open(link, "_blank", "noopener,noreferrer"); }catch(e){}
}
