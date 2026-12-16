// BreakoutPro - api/_lib/social/poster.js
// 1080 x 1080 branded posters rendered on the server with @vercel/og (no browser):
//   * News Alert poster - GOOD NEWS (green glow) or BAD NEWS (red glow), headline, symbol + LTP badge.
//   * Market Wrap poster - indices, NIFTY 50 breadth, top 3 gainers / losers at the close.
// A value we do not have is shown as "Data unavailable", never a made-up number.
// Fonts: Geist Bold / Black (SIL Open Font License, see fonts/GEIST-OFL-LICENSE.txt).
// Rules: no backtick, no triple-equals, ASCII only.

import { readFileSync } from "fs";
import path from "path";
import { displaySym, fmtPrice, fmtPct, DISCLAIMER_EN } from "./captions.js";

export var SIZE = 1080;
var BG = "#050505", CARD = "#101318", BORDER = "#20242D", T1 = "#FFFFFF", T2 = "#A0A7B4", T3 = "#6B7280";
var UP = "#22C55E", DOWN = "#EF4444", BLUE = "#3B82F6", GOLD = "#F5B700";

// Vercel runs these files as CommonJS (no import.meta), so fonts are read from the project root,
// where vercel.json includeFiles puts them next to the function.
function readFont(file){ return readFileSync(path.join(process.cwd(), "api", "_lib", "social", "fonts", file)); }
var fontCache = null;
function fonts(){
  if(fontCache) return fontCache;
  fontCache = [
    { name:"Geist", data:readFont("Geist-Bold.ttf"), weight:700, style:"normal" },
    { name:"Geist", data:readFont("Geist-Black.ttf"), weight:900, style:"normal" }
  ];
  return fontCache;
}

// Tiny element builder: satori takes plain { type, props } objects, so no JSX is needed here.
function h(type, style, children, extra){
  var props = Object.assign({ style:style || {} }, extra || {});
  if(children != null) props.children = children;
  return { type:type, props:props };
}
function row(style, children){ return h("div", Object.assign({ display:"flex", flexDirection:"row" }, style), children); }
function col(style, children){ return h("div", Object.assign({ display:"flex", flexDirection:"column" }, style), children); }
function text(style, s){ return h("div", Object.assign({ display:"flex" }, style), String(s)); }

// Same mark as src/components/BrandLogo.jsx (rising candles breaking a dashed line).
var LOGO_SVG = "<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 32 32'>" +
  "<rect x='0.5' y='0.5' width='31' height='31' rx='8' fill='#3B82F6' fill-opacity='0.14' stroke='#3B82F6' stroke-opacity='0.55'/>" +
  "<line x1='5' y1='13' x2='27' y2='13' stroke='#6B7280' stroke-width='1.2' stroke-dasharray='2 2'/>" +
  "<rect x='7' y='17' width='3.4' height='8' rx='0.8' fill='#6B7280'/><line x1='8.7' y1='15.5' x2='8.7' y2='26.5' stroke='#6B7280' stroke-width='1'/>" +
  "<rect x='13' y='15' width='3.4' height='9' rx='0.8' fill='#3B82F6'/><line x1='14.7' y1='13.5' x2='14.7' y2='25.5' stroke='#3B82F6' stroke-width='1'/>" +
  "<rect x='19' y='9' width='3.4' height='12' rx='0.8' fill='#22C55E'/><line x1='20.7' y1='7.5' x2='20.7' y2='22.5' stroke='#22C55E' stroke-width='1'/>" +
  "<path d='M22.5 8.5 L27 4 M27 4 L23.4 4 M27 4 L27 7.6' stroke='#22C55E' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round' fill='none'/></svg>";
var LOGO_URI = "data:image/svg+xml;base64," + Buffer.from(LOGO_SVG).toString("base64");

function istLabel(ms){
  var d = new Date(ms + 330 * 60000);
  var mon = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][d.getUTCMonth()];
  var hh = d.getUTCHours(), mm = d.getUTCMinutes();
  var ap = hh >= 12 ? "PM" : "AM"; var h12 = hh % 12; if(h12 == 0) h12 = 12;
  return d.getUTCDate() + " " + mon + " " + d.getUTCFullYear() + ", " + h12 + ":" + (mm < 10 ? "0" : "") + mm + " " + ap + " IST";
}
export { istLabel };

function header(when){
  return row({ alignItems:"center", justifyContent:"space-between", width:"100%" }, [
    row({ alignItems:"center", gap:18 }, [
      h("img", { width:64, height:64 }, null, { src:LOGO_URI, width:64, height:64 }),
      row({ fontSize:46, fontWeight:900, letterSpacing:-1 }, [ text({ color:T1 }, "Breakout"), text({ color:BLUE }, "Pro") ])
    ]),
    text({ fontSize:24, color:T2 }, when)
  ]);
}

function footer(){
  return col({ width:"100%", gap:14 }, [
    row({ width:"100%", justifyContent:"center", alignItems:"center", background:BLUE, borderRadius:18, padding:"22px 20px", boxSizing:"border-box" }, [
      text({ fontSize:29, fontWeight:900, color:"#FFFFFF" }, "Get Instant Voice Alerts on Breakout Pro \u2022 breakoutpro.in")
    ]),
    text({ fontSize:19, color:T3, justifyContent:"center", width:"100%" }, DISCLAIMER_EN)
  ]);
}

function headlineSize(s){
  var n = s.length;
  if(n <= 55) return 66;
  if(n <= 85) return 58;
  if(n <= 120) return 50;
  return 44;
}

// story: { tone, headline, sym, symKind, source }  quote: { ltp, changePct, source } or null  now: ms
export function newsPosterTree(story, quote, now){
  var good = story.tone == "good";
  var accent = good ? UP : DOWN;
  var glow = good ? "rgba(34,197,94,0.40)" : "rgba(239,68,68,0.40)";
  var head = String(story.headline || "").slice(0, 170);
  if(String(story.headline || "").length > 170) head = head.slice(0, 167) + "...";
  var pct = quote ? quote.changePct : null;
  var pctCol = typeof pct == "number" ? (pct > 0 ? UP : (pct < 0 ? DOWN : T2)) : T2;
  var price = quote && fmtPrice(quote.ltp) ? ((story.symKind == "index" ? "" : "Rs ") + fmtPrice(quote.ltp)) : "Data unavailable";
  var srcLine = story.source ? "Source: " + story.source : "";
  return col({
    width:"100%", height:"100%", boxSizing:"border-box", background:BG, padding:"56px 60px 44px", fontFamily:"Geist", color:T1, justifyContent:"space-between",
    backgroundImage:"radial-gradient(circle at 50% 38%, " + glow + " 0%, rgba(5,5,5,0) 62%)"
  }, [
    header(istLabel(now)),
    col({ alignItems:"center", gap:30, width:"100%" }, [
      row({ alignItems:"center", gap:14, padding:"14px 30px", borderRadius:999, border:"3px solid " + accent, background:good ? "rgba(34,197,94,0.14)" : "rgba(239,68,68,0.14)" }, [
        h("div", { width:22, height:22, borderRadius:999, background:accent, display:"flex" }),
        text({ fontSize:34, fontWeight:900, color:accent, letterSpacing:1 }, good ? "GOOD NEWS (BULLISH)" : "BAD NEWS (BEARISH)")
      ]),
      text({ fontSize:headlineSize(head), fontWeight:900, lineHeight:1.15, textAlign:"center", justifyContent:"center", width:"100%", letterSpacing:-0.5 }, head),
      row({ alignItems:"center", gap:22, background:CARD, border:"2px solid " + BORDER, borderRadius:24, padding:"20px 32px" }, [
        text({ fontSize:40, fontWeight:900, color:T1 }, displaySym(story.sym)),
        text({ fontSize:40, fontWeight:700, color:T2 }, price),
        quote && fmtPct(pct) ? text({ fontSize:36, fontWeight:900, color:"#FFFFFF", background:pctCol, borderRadius:14, padding:"8px 18px" }, fmtPct(pct)) : null
      ].filter(Boolean)),
      srcLine ? text({ fontSize:22, color:T3 }, srcLine + (quote && quote.source ? "  |  Price: " + quote.source : "")) : null
    ].filter(Boolean)),
    footer()
  ]);
}

function idxCard(i){
  var pct = i ? i.changePct : null;
  var c = typeof pct == "number" ? (pct > 0 ? UP : (pct < 0 ? DOWN : T2)) : T2;
  return col({ flex:1, background:CARD, border:"2px solid " + BORDER, borderRadius:22, padding:"22px 24px", gap:8 }, [
    text({ fontSize:24, color:T2, fontWeight:700 }, displaySym(i.sym)),
    text({ fontSize:38, fontWeight:900, color:T1 }, fmtPrice(i.ltp) || "Data unavailable"),
    text({ fontSize:28, fontWeight:900, color:c }, fmtPct(pct) || "")
  ]);
}
function moverList(title, list, color){
  return col({ flex:1, background:CARD, border:"2px solid " + BORDER, borderRadius:22, padding:"22px 26px", gap:12 }, [
    text({ fontSize:24, color:T2, fontWeight:700 }, title),
    list.length ? null : text({ fontSize:26, color:T3 }, "Data unavailable")
  ].filter(Boolean).concat(list.map(function(m){
    return row({ justifyContent:"space-between", width:"100%" }, [
      text({ fontSize:30, fontWeight:900, color:T1 }, m.sym),
      text({ fontSize:30, fontWeight:900, color:color }, fmtPct(m.changePct) || "")
    ]);
  })));
}

// wrap: { indices:[{sym, ltp, changePct}], breadth:{adv, dec} | null, gainers:[], losers:[], asOf }
export function wrapPosterTree(wrap, now){
  var nifty = null;
  (wrap.indices || []).forEach(function(i){ if(i.sym == "NIFTY") nifty = i; });
  var up = nifty && typeof nifty.changePct == "number" ? nifty.changePct >= 0 : null;
  var glow = up == null ? "rgba(59,130,246,0.30)" : (up ? "rgba(34,197,94,0.32)" : "rgba(239,68,68,0.32)");
  var br = wrap.breadth;
  var total = br ? (br.adv + br.dec) : 0;
  var advW = total ? Math.max(4, Math.round(br.adv / total * 100)) : 50;
  return col({
    width:"100%", height:"100%", boxSizing:"border-box", background:BG, padding:"56px 60px 44px", fontFamily:"Geist", color:T1, justifyContent:"space-between",
    backgroundImage:"radial-gradient(circle at 50% 30%, " + glow + " 0%, rgba(5,5,5,0) 60%)"
  }, [
    header(istLabel(now)),
    col({ gap:24, width:"100%" }, [
      row({ alignItems:"baseline", gap:18 }, [
        text({ fontSize:60, fontWeight:900 }, "Market Wrap"),
        text({ fontSize:34, fontWeight:900, color:GOLD }, "3:45 PM")
      ]),
      row({ gap:18, width:"100%" }, (wrap.indices || []).slice(0, 3).map(idxCard)),
      br ? col({ gap:10, width:"100%" }, [
        row({ justifyContent:"space-between", width:"100%" }, [
          text({ fontSize:24, color:T2, fontWeight:700 }, "NIFTY 50 breadth"),
          text({ fontSize:24, color:T2, fontWeight:700 }, br.adv + " up  /  " + br.dec + " down")
        ]),
        row({ width:"100%", height:18, borderRadius:999, background:DOWN, overflow:"hidden" }, [
          h("div", { width:advW + "%", height:18, background:UP, display:"flex" })
        ])
      ]) : text({ fontSize:24, color:T3 }, "NIFTY 50 breadth: Data unavailable"),
      row({ gap:18, width:"100%" }, [
        moverList("Top gainers", (wrap.gainers || []).slice(0, 3), UP),
        moverList("Top losers", (wrap.losers || []).slice(0, 3), DOWN)
      ])
    ]),
    footer()
  ]);
}

// Renders a tree to PNG bytes (Buffer).
// @vercel/og is loaded only when a poster is drawn, so the cron and JSON paths never depend on it.
var ogMod = null;
export async function renderPng(tree){
  if(!ogMod) ogMod = await import("@vercel/og");
  var img = new ogMod.ImageResponse(tree, { width:SIZE, height:SIZE, fonts:fonts() });
  var ab = await img.arrayBuffer();
  return Buffer.from(ab);
}
