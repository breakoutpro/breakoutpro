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
import { brandMarkDataUri, BRAND } from "../../../src/brand/brandMark.js";
import { dailyTitle } from "./daily.js";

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

// The ONE brand mark (src/brand/brandMark.js), the same SVG the app header draws.
var LOGO_URI = brandMarkDataUri(64);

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

// ---- Daily Market Banner (1080 x 1350, the 4:5 size Instagram, WhatsApp and X show in full) ----
// Same logo, same font (Geist) and, inside each row, the same size for words and numbers.
export var DAILY_W = 1080, DAILY_H = 1350;
var NA = "Data unavailable";

function tri(up, size){
  var col = up ? UP : DOWN;
  var d = up ? "M6 1 L11 10 L1 10 Z" : "M1 2 L11 2 L6 11 Z";
  var svg = "<svg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'><path d='" + d + "' fill='" + col + "'/></svg>";
  return h("img", { width:size, height:size }, null, { src:"data:image/svg+xml;base64," + Buffer.from(svg).toString("base64"), width:size, height:size });
}
function toneCol(p){ return typeof p == "number" ? (p > 0 ? UP : (p < 0 ? DOWN : T2)) : T2; }
function signed(n){ return typeof n != "number" || !isFinite(n) ? null : (n > 0 ? "+" : "") + n.toLocaleString("en-IN", { minimumFractionDigits:2, maximumFractionDigits:2 }); }

function panel(title, accent, children, style){
  return col(Object.assign({ background:"rgba(16,19,24,0.92)", border:"2px solid " + accent, borderRadius:20, padding:"14px 18px 16px", gap:10, boxSizing:"border-box" }, style || {}), [
    row({ alignItems:"center", gap:10 }, [
      h("div", { width:6, height:26, borderRadius:3, background:accent, display:"flex" }),
      text({ fontSize:24, fontWeight:900, color:GOLD, letterSpacing:0.5 }, title)
    ])
  ].concat(children));
}

function dailyIndexCard(i){
  var pct = i.changePct, c = toneCol(pct);
  var hasChg = typeof pct == "number";
  var chgTxt = hasChg ? ((signed(i.chg) || "") + " (" + fmtPct(pct) + ")") : NA;
  return col({ flex:1, borderRadius:20, border:"2px solid " + (hasChg ? c : BORDER), background:CARD, overflow:"hidden" }, [
    row({ justifyContent:"center", padding:"10px 0", background:hasChg ? (pct >= 0 ? "rgba(34,197,94,0.22)" : "rgba(239,68,68,0.22)") : "#161A22" }, [
      text({ fontSize:28, fontWeight:900, color:T1 }, displaySym(i.sym) == "BANK NIFTY" ? "NIFTY BANK" : displaySym(i.sym))
    ]),
    col({ alignItems:"center", padding:"12px 10px 16px", gap:6 }, [
      text({ fontSize:i.ltp != null ? 50 : 28, fontWeight:900, color:i.ltp != null ? T1 : T3 }, fmtPrice(i.ltp) || NA),
      row({ alignItems:"center", gap:8 }, [ hasChg && pct != 0 ? tri(pct > 0, 22) : null, text({ fontSize:26, fontWeight:900, color:hasChg ? c : T3 }, chgTxt) ].filter(Boolean))
    ])
  ]);
}

function pctRow(name, pct, size, noTri){
  return row({ justifyContent:"space-between", alignItems:"center", width:"100%", gap:6 }, [
    row({ alignItems:"center", gap:7, flex:1, minWidth:0 }, [ noTri ? null : tri(pct > 0, size - 6), text({ fontSize:size, fontWeight:700, color:T1 }, name) ].filter(Boolean)),
    text({ fontSize:size, fontWeight:900, color:toneCol(pct) }, fmtPct(pct))
  ]);
}
function pctList(title, list, color, size, empty, noTri){
  return col({ flex:1, gap:9, minWidth:0 }, [
    row({ justifyContent:"center", borderRadius:10, padding:"5px 0", background:color == UP ? "rgba(34,197,94,0.22)" : "rgba(239,68,68,0.22)" }, [ text({ fontSize:size, fontWeight:900, color:T1 }, title) ])
  ].concat(list.length ? list.map(function(x){ return pctRow(x.name || x.sym, x.changePct, size, noTri); }) : [ text({ fontSize:size, color:T3 }, empty || NA) ]));
}

// b: buildDaily() output
export function dailyPosterTree(b){
  var t = dailyTitle(b);
  var accent = t.tone == "up" ? UP : (t.tone == "down" ? DOWN : GOLD);
  var glow = t.tone == "up" ? "rgba(34,197,94,0.30)" : (t.tone == "down" ? "rgba(239,68,68,0.32)" : "rgba(245,183,0,0.22)");
  var nifty = b.indices[0] || {};
  var br = b.breadth;
  var sub = [
    typeof nifty.changePct == "number" ? "NIFTY 50 " + fmtPct(nifty.changePct) : null,
    br ? br.adv + " up / " + br.dec + " down" : null,
    b.time ? (b.live ? "As of " : "Close, ") + b.time : null
  ].filter(Boolean).join("   |   ");
  var total = br ? br.adv + br.dec : 0;
  var advW = total ? Math.max(4, Math.min(96, Math.round(br.adv / total * 100))) : 50;
  var moneyNum = function(v){ return v && typeof v.ltp == "number" ? v.ltp.toFixed(2) : null; };

  return col({
    width:"100%", height:"100%", boxSizing:"border-box", background:BG, padding:"28px 40px 24px", fontFamily:"Geist", color:T1, gap:10,
    backgroundImage:"radial-gradient(circle at 78% 18%, " + glow + " 0%, rgba(5,5,5,0) 52%)"
  }, [
    // 1 header: the one logo + name + tagline, and the date
    row({ alignItems:"center", justifyContent:"space-between", width:"100%" }, [
      row({ alignItems:"center", gap:18 }, [
        h("img", { width:84, height:84 }, null, { src:brandMarkDataUri(84), width:84, height:84 }),
        col({ gap:4 }, [
          row({ fontSize:54, fontWeight:900, letterSpacing:-1 }, [ text({ color:T1 }, "BREAKOUT"), text({ color:BLUE, marginLeft:14 }, "PRO") ]),
          row({ fontSize:24, fontWeight:700 }, [ text({ color:T1 }, "See the Move."), text({ color:GOLD, marginLeft:8 }, "Spot the Opportunity.") ])
        ])
      ]),
      col({ alignItems:"center", border:"3px solid " + GOLD, borderRadius:18, padding:"8px 20px", gap:2 }, [
        text({ fontSize:26, fontWeight:900, color:T1 }, b.day),
        text({ fontSize:34, fontWeight:900, color:GOLD }, b.date)
      ])
    ]),
    // 2 title from data only
    col({ gap:4 }, [
      text({ fontSize:62, fontWeight:900, color:T1, letterSpacing:-1, lineHeight:1 }, t.top),
      text({ fontSize:76, fontWeight:900, color:accent, letterSpacing:-1, lineHeight:1 }, t.main + (b.live ? "" : "!")),
      row({ marginTop:8 }, [ text({ fontSize:26, fontWeight:900, color:"#0B0E13", background:GOLD, borderRadius:12, padding:"8px 18px" }, sub || "Live prices: Data unavailable") ])
    ]),
    // 3 indices
    row({ gap:16, width:"100%" }, b.indices.map(dailyIndexCard)),
    // 4 headlines | sectors
    row({ gap:16, width:"100%" }, [
      panel("MARKET HEADLINES", BLUE, b.heads.length ? b.heads.map(function(n, i){
        return col({ gap:3, paddingTop:i ? 9 : 0, borderTop:i ? "1px solid " + BORDER : "none" }, [
          text({ fontSize:21, fontWeight:700, color:T1, lineHeight:1.22 }, n.t),
          n.src ? text({ fontSize:17, fontWeight:700, color:T3 }, n.src) : null
        ].filter(Boolean));
      }) : [ text({ fontSize:21, color:T3 }, NA) ], { flex:1, minWidth:0 }),
      panel("SECTORAL PERFORMANCE", accent, [
        b.sectorsKnown ? row({ gap:14, width:"100%" }, [
          pctList("Top Gainers", b.secUp, UP, 21, "None up"),
          pctList("Top Losers", b.secDown, DOWN, 21, "None down")
        ]) : text({ fontSize:21, color:T3 }, NA)
      ], { flex:1, minWidth:0 })
    ]),
    // 5 stock movers | USD/INR + VIX | breadth
    row({ gap:16, width:"100%" }, [
      panel("TOP STOCK MOVERS", UP, [
        row({ gap:12, width:"100%" }, [
          pctList("Gainers", b.gainers, UP, 18, NA, true),
          pctList("Losers", b.losers, DOWN, 18, NA, true)
        ])
      ], { flex:1.7, minWidth:0 }),
      panel("USD/INR | VIX", GOLD, [
        col({ gap:2 }, [
          text({ fontSize:20, fontWeight:700, color:T2 }, "USD/INR"),
          text({ fontSize:moneyNum(b.usdinr) ? 36 : 20, fontWeight:900, color:moneyNum(b.usdinr) ? GOLD : T3 }, moneyNum(b.usdinr) || NA),
          b.usdinr && typeof b.usdinr.changePct == "number" ? text({ fontSize:20, fontWeight:900, color:toneCol(b.usdinr.changePct) }, fmtPct(b.usdinr.changePct)) : null
        ].filter(Boolean)),
        col({ gap:2 }, [
          text({ fontSize:20, fontWeight:700, color:T2 }, "INDIA VIX"),
          row({ alignItems:"baseline", gap:10 }, [
            text({ fontSize:moneyNum(b.vix) ? 30 : 20, fontWeight:900, color:moneyNum(b.vix) ? T1 : T3 }, moneyNum(b.vix) || NA),
            b.vix && typeof b.vix.changePct == "number" ? text({ fontSize:20, fontWeight:900, color:toneCol(b.vix.changePct) }, fmtPct(b.vix.changePct)) : null
          ].filter(Boolean))
        ])
      ], { flex:0.85, minWidth:0 }),
      panel("BREADTH", BLUE, br ? [
        row({ justifyContent:"space-between", width:"100%" }, [
          col({ gap:0 }, [ text({ fontSize:44, fontWeight:900, color:UP }, String(br.adv)), text({ fontSize:20, fontWeight:700, color:T2 }, "Advances") ]),
          col({ gap:0, alignItems:"flex-end" }, [ text({ fontSize:44, fontWeight:900, color:DOWN }, String(br.dec)), text({ fontSize:20, fontWeight:700, color:T2 }, "Declines") ])
        ]),
        row({ width:"100%", height:16, borderRadius:999, background:DOWN, overflow:"hidden" }, [ h("div", { width:advW + "%", height:16, background:UP, display:"flex" }) ]),
        text({ fontSize:17, fontWeight:700, color:T3 }, "NIFTY 50: " + br.scanned + " of 50 priced")
      ] : [ text({ fontSize:20, color:T3 }, NA) ], { flex:0.85, minWidth:0 })
    ]),
    // 6 slogan + footer
    row({ justifyContent:"center", width:"100%", marginTop:2 }, [
      text({ fontSize:36, fontWeight:900, color:T1 }, "Stay Alert."), text({ fontSize:36, fontWeight:900, color:GOLD, marginLeft:12 }, "Spot the Next Breakout.")
    ]),
    row({ alignItems:"center", justifyContent:"space-between", width:"100%", border:"2px solid " + BORDER, borderRadius:16, padding:"10px 18px", background:CARD, boxSizing:"border-box" }, [
      row({ alignItems:"center", gap:12 }, [
        h("img", { width:40, height:40 }, null, { src:brandMarkDataUri(40), width:40, height:40 }),
        text({ fontSize:26, fontWeight:900, color:T1 }, BRAND.site)
      ]),
      text({ fontSize:22, fontWeight:700, color:T2 }, "Scalping | F&O | Swing | Delivery | Learn"),
      text({ fontSize:24, fontWeight:900, color:"#0B0E13", background:GOLD, borderRadius:10, padding:"6px 14px" }, "#BreakoutPro")
    ]),
    text({ fontSize:15, color:T3, justifyContent:"center", width:"100%" }, "Education and information only. Not investment advice. Not a SEBI registered adviser. Prices: Yahoo Finance.")
  ]);
}

// ---- Pre-Market Update (9:10 AM) -------------------------------------------------------------
function pctColor(p){ return typeof p == "number" ? (p > 0 ? UP : (p < 0 ? DOWN : T2)) : T2; }
function smallCard(label, value, pct){
  return col({ flex:1, background:CARD, border:"2px solid " + BORDER, borderRadius:18, padding:"16px 14px", gap:6 }, [
    text({ fontSize:20, color:T2, fontWeight:700 }, label),
    text({ fontSize:26, fontWeight:900, color:T1 }, value),
    text({ fontSize:22, fontWeight:900, color:pctColor(pct) }, fmtPct(pct) || " ")
  ]);
}
function flowCard(label, v, date){
  var c = typeof v == "number" ? (v >= 0 ? UP : DOWN) : T3;
  var s = typeof v == "number" ? (v > 0 ? "+" : "") + Math.round(v).toLocaleString("en-IN") + " cr" : "Data unavailable";
  return col({ flex:1, background:CARD, border:"2px solid " + BORDER, borderRadius:22, padding:"20px 22px", gap:6 }, [
    text({ fontSize:22, color:T2, fontWeight:700 }, label + (date ? " (" + date + ")" : "")),
    text({ fontSize:36, fontWeight:900, color:c }, s)
  ]);
}
function levelChip(label, v, color){
  return col({ flex:1, alignItems:"center", background:CARD, border:"2px solid " + color, borderRadius:16, padding:"14px 6px", gap:4 }, [
    text({ fontSize:20, color:color, fontWeight:900 }, label),
    text({ fontSize:26, color:T1, fontWeight:900 }, fmtPrice(v) || "--")
  ]);
}

// pm: buildPremarket() result
export function premarketPosterTree(pm, now){
  var g = pm.gift;
  var lv = pm.nifty ? pm.nifty.levels : null;
  return col({
    width:"100%", height:"100%", boxSizing:"border-box", background:BG, padding:"52px 56px 40px", fontFamily:"Geist", color:T1, justifyContent:"space-between",
    backgroundImage:"radial-gradient(circle at 50% 28%, rgba(245,183,0,0.22) 0%, rgba(5,5,5,0) 60%)"
  }, [
    header(istLabel(now)),
    col({ gap:20, width:"100%" }, [
      row({ alignItems:"baseline", gap:18 }, [
        text({ fontSize:56, fontWeight:900 }, "Pre-Market Update"),
        text({ fontSize:32, fontWeight:900, color:GOLD }, "9:10 AM")
      ]),
      row({ gap:16, width:"100%" }, [
        col({ flex:1.2, background:CARD, border:"2px solid " + GOLD, borderRadius:22, padding:"20px 22px", gap:6 }, [
          text({ fontSize:22, color:GOLD, fontWeight:900 }, "GIFT NIFTY"),
          text({ fontSize:40, fontWeight:900, color:T1 }, g ? fmtPrice(g.ltp) : "Data unavailable"),
          text({ fontSize:28, fontWeight:900, color:pctColor(g ? g.changePct : null) }, g && fmtPct(g.changePct) ? fmtPct(g.changePct) : " ")
        ]),
        flowCard("FII net", pm.fii, pm.flowDate),
        flowCard("DII net", pm.dii, null)
      ]),
      text({ fontSize:22, color:T2, fontWeight:700 }, "Global markets (last session)"),
      row({ gap:12, width:"100%" }, pm.global.map(function(m){ return smallCard(m.name, fmtPrice(m.ltp) || "--", m.changePct); })),
      text({ fontSize:22, color:T2, fontWeight:700 }, "NIFTY 50 pivot levels" + (pm.nifty ? " (from " + pm.nifty.date + " high, low, close)" : "")),
      lv ? row({ gap:12, width:"100%" }, [
        levelChip("S2", lv.s2, DOWN), levelChip("S1", lv.s1, DOWN), levelChip("Pivot", lv.pivot, GOLD), levelChip("R1", lv.r1, UP), levelChip("R2", lv.r2, UP)
      ]) : text({ fontSize:24, color:T3 }, "Data unavailable")
    ]),
    footer()
  ]);
}

// ---- Hourly Market Movers --------------------------------------------------------------------
function moverRow(x, color){
  return row({ justifyContent:"space-between", alignItems:"center", width:"100%" }, [
    col({ gap:2 }, [
      text({ fontSize:30, fontWeight:900, color:T1 }, displaySym(x.sym)),
      text({ fontSize:20, color:T2, fontWeight:700 }, "Rs " + (fmtPrice(x.price) || "--") + (typeof x.pace == "number" ? "  |  Vol " + x.pace + "x" : ""))
    ]),
    text({ fontSize:32, fontWeight:900, color:color }, fmtPct(x.changePct) || "")
  ]);
}
function moverCol(title, list, color){
  return col({ flex:1, background:CARD, border:"2px solid " + BORDER, borderRadius:22, padding:"22px 24px", gap:20 }, [
    text({ fontSize:24, color:color, fontWeight:900 }, title)
  ].concat(list.length ? list.map(function(x){ return moverRow(x, color); }) : [text({ fontSize:24, color:T3 }, "Data unavailable")]));
}

// mv: buildMovers() / fetchMovers() result
export function moversPosterTree(mv, now){
  return col({
    width:"100%", height:"100%", boxSizing:"border-box", background:BG, padding:"52px 56px 40px", fontFamily:"Geist", color:T1, justifyContent:"space-between",
    backgroundImage:"radial-gradient(circle at 50% 30%, rgba(59,130,246,0.26) 0%, rgba(5,5,5,0) 60%)"
  }, [
    header(istLabel(now)),
    col({ gap:22, width:"100%" }, [
      row({ alignItems:"baseline", gap:18 }, [
        text({ fontSize:56, fontWeight:900 }, "Hourly Market Movers"),
        text({ fontSize:32, fontWeight:900, color:GOLD }, mv.timeLabel.replace(" IST", ""))
      ]),
      row({ gap:16, width:"100%" }, mv.indices.map(function(i){
        return row({ flex:1, justifyContent:"space-between", alignItems:"center", background:CARD, border:"2px solid " + BORDER, borderRadius:18, padding:"16px 20px" }, [
          text({ fontSize:24, color:T2, fontWeight:700 }, displaySym(i.sym)),
          text({ fontSize:28, fontWeight:900, color:T1 }, fmtPrice(i.ltp) || "--"),
          text({ fontSize:24, fontWeight:900, color:pctColor(i.changePct) }, fmtPct(i.changePct) || "")
        ]);
      })),
      row({ gap:16, width:"100%" }, [
        moverCol("Top gainers", mv.gainers, UP),
        moverCol("Top losers", mv.losers, DOWN)
      ]),
      text({ fontSize:19, color:T3 }, "NIFTY 50 stocks. % move vs yesterday's close. Vol = volume pace vs 20-day average.")
    ]),
    footer()
  ]);
}

// Renders a tree to PNG bytes (Buffer).
// @vercel/og is loaded only when a poster is drawn, so the cron and JSON paths never depend on it.
var ogMod = null;
export async function renderPng(tree, width, height){
  if(!ogMod) ogMod = await import("@vercel/og");
  var img = new ogMod.ImageResponse(tree, { width:width || SIZE, height:height || SIZE, fonts:fonts() });
  var ab = await img.arrayBuffer();
  return Buffer.from(ab);
}
