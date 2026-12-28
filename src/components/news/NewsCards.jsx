import { photoSrc } from "../../utils/newsPhoto.js";
import { useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { logoUrl, logoInitials } from "../../utils/stockLogos";
import { fullSource, sourceLogoUrl, sourceInitials } from "./newsSource.js";
import { storyCategory, categoryDataUri, CATEGORY_LABEL } from "../../news/categoryArt.js";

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


export function StockLogo(props){
  var c = useTheme().c;
  var size = props.size || 18;
  var url = logoUrl(props.sym);
  var [bad, setBad] = useState(false);
  var [ok, setOk] = useState(false);
  var txt = logoInitials(props.sym);
  var radius = size > 24 ? 10 : 4;
  return (
    <span aria-hidden="true" style={{ position:"relative", width:size, height:size, borderRadius:radius, background:c.blue, color:"#FFFFFF", display:"inline-flex", alignItems:"center", justifyContent:"center",
      fontSize:Math.max(7, Math.round(size * (txt.length > 3 ? 0.3 : 0.38))), fontWeight:900, letterSpacing:0.2, flexShrink:0, lineHeight:1, overflow:"hidden" }}>
      {txt}
      {url && !bad ? <img src={url} alt="" width={size} height={size} loading="lazy" decoding="async" onLoad={function(){ setOk(true); }} onError={function(){ setBad(true); }}
        style={{ position:"absolute", inset:0, width:"100%", height:"100%", background:"#FFFFFF", objectFit:"contain", padding:size > 24 ? 4 : 1, boxSizing:"border-box", opacity:ok ? 1 : 0 }}/> : null}
    </span>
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

// Dec 28 (his ask: "Aa news/company photo ye ravali. Mana app logo photo ga eppudu pettaku"):
// the story's own photo first (the feed photo, or the story page's photo that the server adds when
// the feed has none), then the company logo when the story names a stock, and only when neither
// loads a drawn picture of the story's kind (IPO / Results / Market). Never the Breakout Pro logo.
// Photos load through our server (utils/newsPhoto.js), which keeps a copy, lazily and decoded off
// the main thread.
export function storyPics(src, sym, w){
  var out = [];
  var ph = photoSrc(src, w);
  if(ph) out.push({ kind:"photo", url:ph });
  var lg = sym ? logoUrl(sym) : "";
  if(lg) out.push({ kind:"logo", url:lg });
  return out;
}

export function NewsPhoto(props){
  var c = useTheme().c;
  var pics = storyPics(props.src, props.sym, typeof props.w == "number" ? props.w : (props.big ? 480 : 160));
  var [at, setAt] = useState(0);
  var box = { width:props.w || "100%", height:props.h, aspectRatio:props.ratio || undefined, borderRadius:props.radius || 0, overflow:"hidden", flexShrink:0, position:"relative", background:c.card2 || c.bg };
  var pic = pics[at];
  if(pic){
    var logo = pic.kind == "logo";
    return (
      <div data-testid="news-photo" data-kind={pic.kind} style={Object.assign({}, box, logo ? { background:"#FFFFFF" } : null)}>
        <img key={pic.url} src={pic.url} alt="" loading={props.eager ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer"
          onError={function(){ setAt(at + 1); }}
          style={{ width:"100%", height:"100%", objectFit:logo ? "contain" : "cover", padding:logo ? "12%" : 0, boxSizing:"border-box", display:"block" }}/>
      </div>
    );
  }
  return <CategoryPhoto box={box} title={props.title} link={props.link} big={!!props.big}/>;
}

// The drawn picture of the story's kind, with its name (IPO / Results / Market).
export function CategoryPhoto(props){
  var cat = storyCategory(props.title, props.link);
  var px = props.box && typeof props.box.height == "number" ? props.box.height : (props.big ? 160 : 64);
  return (
    <div data-testid="news-photo" data-kind="category" data-cat={cat} style={Object.assign({}, props.box, { background:"#0F1A2E" })}>
      <img src={categoryDataUri(cat)} alt="" style={{ width:"100%", height:"100%", objectFit:"cover", display:"block" }}/>
      {px >= 52 ? <span style={{ position:"absolute", left:6, bottom:5, fontSize:px >= 120 ? 13 : 9, fontWeight:900, color:"#E2E8F0", letterSpacing:0.3, textTransform:"uppercase" }}>{CATEGORY_LABEL[cat]}</span> : null}
    </div>
  );
}

// The publisher's own logo (its site icon). Its initials sit underneath, so the box is never empty
// while the icon loads, and stay when there is no icon.
export function SourceLogo(props){
  var url = sourceLogoUrl(props.item);
  var [bad, setBad] = useState(false);
  var [ok, setOk] = useState(false);
  var size = props.size || 32;
  var big = size > 20;
  return (
    <span data-testid="news-source-logo" aria-hidden="true" style={{ position:"relative", display:"inline-flex", alignItems:"center", justifyContent:"center", width:size, height:size, borderRadius:big ? 8 : 4, flexShrink:0,
      border:"1px solid #D5DBE5", background:"#FFFFFF", boxSizing:"border-box", overflow:"hidden", fontSize:big ? 11 : 7, fontWeight:900, color:"#111827", lineHeight:1 }}>
      {sourceInitials(fullSource(props.item ? props.item.source : ""))}
      {url && !bad ? <img src={url} alt="" width={size} height={size} loading="lazy" referrerPolicy="no-referrer" onLoad={function(){ setOk(true); }} onError={function(){ setBad(true); }}
        style={{ position:"absolute", inset:0, width:"100%", height:"100%", objectFit:"contain", padding:big ? 5 : 1, boxSizing:"border-box", background:"#FFFFFF", opacity:ok ? 1 : 0 }}/> : null}
    </span>
  );
}

// "24m ago - The Economic Times" with the publisher's logo. The name is never cut (Dec 25, his ask).
function Meta(props){
  var c = useTheme().c;
  var src = fullSource(props.source);
  if(!src && !props.time && !props.extra) return null;
  return (
    <div style={{ display:"flex", alignItems:"center", gap:8, marginTop:props.top || 6, minWidth:0 }}>
      {src && props.item ? <SourceLogo item={props.item} size={18}/> : null}
      <span data-testid="news-meta" style={{ flex:1, minWidth:0, fontSize:12.5, color:c.text3, fontWeight:500, overflowWrap:"anywhere", lineHeight:1.4 }}>
        {props.time || ""}{src && props.time ? " - " : ""}
        {src ? <span style={{ color:c.text2, fontWeight:700 }}>{src}</span> : null}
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
        <NewsPhoto src={n.image} sym={n.sym} title={n.title} link={n.link} source={props.source || n.source} site={n.site} big={true} eager={true} ratio="16 / 9" h={props.wide ? 300 : undefined} radius={2}/>
        <Meta item={n} source={props.source || n.source} time={props.time} extra={props.extra} top={10}/>
        <div style={{ fontSize:props.wide ? 27 : 22, fontWeight:900, color:c.text1, lineHeight:1.2, letterSpacing:-0.4, marginTop:6, overflowWrap:"anywhere" }}>{n.title}</div>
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
            <div style={{ fontSize:props.wide ? 16.5 : 15.5, fontWeight:800, color:c.text1, lineHeight:1.3, letterSpacing:-0.2, overflowWrap:"anywhere" }}>{n.title}</div>
            <Meta item={n} source={props.source || n.source} time={props.time} extra={props.extra}/>
          </div>
          {n.sym ? <div style={{ marginTop:8 }}><StockBadge sym={n.sym} quote={props.quote} onStock={props.onStock} onOpen={props.onOpen}/></div> : null}
        </div>
        <div {...tapProps(props.onTap)} style={{ cursor:props.onTap ? "pointer" : "default", flexShrink:0 }}>
          <NewsPhoto src={n.image} sym={n.sym} title={n.title} link={n.link} source={props.source || n.source} site={n.site} w={sq} h={sq} radius={4}/>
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
