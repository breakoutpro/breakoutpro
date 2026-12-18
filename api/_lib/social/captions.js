// BreakoutPro - api/_lib/social/captions.js
// English + Telugu captions for the auto news poster and the market wrap poster.
// News words only: no buy / sell / target. Every caption ends with the disclaimer.
// Telugu text is written as \u escapes so this file stays ASCII (repo rule).
// Rules: no backtick, no triple-equals, ASCII only.

export var TE = {
  GOOD: "\u0c36\u0c41\u0c2d\u0c35\u0c3e\u0c30\u0c4d\u0c24",
  BAD: "\u0c1a\u0c46\u0c21\u0c41 \u0c35\u0c3e\u0c30\u0c4d\u0c24",
  ALERT: "\u0c2e\u0c3e\u0c30\u0c4d\u0c15\u0c46\u0c1f\u0c4d \u0c05\u0c32\u0c30\u0c4d\u0c1f\u0c4d",
  PRICE: "\u0c37\u0c47\u0c30\u0c4d \u0c27\u0c30",
  INDEX: "\u0c38\u0c42\u0c1a\u0c40",
  CTA: "\u0c2c\u0c4d\u0c30\u0c47\u0c15\u0c4c\u0c1f\u0c4d \u0c2a\u0c4d\u0c30\u0c4b \u0c32\u0c4b \u0c07\u0c28\u0c4d\u200c\u0c38\u0c4d\u0c1f\u0c02\u0c1f\u0c4d \u0c35\u0c3e\u0c2f\u0c3f\u0c38\u0c4d \u0c05\u0c32\u0c30\u0c4d\u0c1f\u0c4d\u0c38\u0c4d \u0c2a\u0c4a\u0c02\u0c26\u0c02\u0c21\u0c3f",
  DISC: "\u0c07\u0c26\u0c3f \u0c35\u0c3e\u0c30\u0c4d\u0c24\u0c3e \u0c38\u0c2e\u0c3e\u0c1a\u0c3e\u0c30\u0c02 \u0c2e\u0c3e\u0c24\u0c4d\u0c30\u0c2e\u0c47, \u0c2a\u0c46\u0c1f\u0c4d\u0c1f\u0c41\u0c2c\u0c21\u0c3f \u0c38\u0c32\u0c39\u0c3e \u0c15\u0c3e\u0c26\u0c41.",
  WRAP: "\u0c08 \u0c30\u0c4b\u0c1c\u0c41 \u0c2e\u0c3e\u0c30\u0c4d\u0c15\u0c46\u0c1f\u0c4d \u0c2e\u0c41\u0c17\u0c3f\u0c02\u0c2a\u0c41",
  UP: "\u0c32\u0c3e\u0c2d\u0c3e\u0c32\u0c4d\u0c32\u0c4b \u0c2e\u0c41\u0c17\u0c3f\u0c38\u0c3f\u0c02\u0c26\u0c3f",
  DOWN: "\u0c28\u0c37\u0c4d\u0c1f\u0c3e\u0c32\u0c4d\u0c32\u0c4b \u0c2e\u0c41\u0c17\u0c3f\u0c38\u0c3f\u0c02\u0c26\u0c3f",
  FLAT: "\u0c26\u0c3e\u0c26\u0c3e\u0c2a\u0c41 \u0c2e\u0c3e\u0c30\u0c4d\u0c2a\u0c41 \u0c32\u0c47\u0c15\u0c41\u0c02\u0c21\u0c3e \u0c2e\u0c41\u0c17\u0c3f\u0c38\u0c3f\u0c02\u0c26\u0c3f",
  GAINERS: "\u0c1f\u0c3e\u0c2a\u0c4d \u0c17\u0c46\u0c2f\u0c3f\u0c28\u0c30\u0c4d\u0c38\u0c4d",
  LOSERS: "\u0c1f\u0c3e\u0c2a\u0c4d \u0c32\u0c42\u0c1c\u0c30\u0c4d\u0c38\u0c4d",
  BREADTH: "\u0c28\u0c3f\u0c2b\u0c4d\u0c1f\u0c40 50 \u0c32\u0c4b \u0c2a\u0c46\u0c30\u0c3f\u0c17\u0c3f\u0c28\u0c35\u0c3f / \u0c24\u0c17\u0c4d\u0c17\u0c3f\u0c28\u0c35\u0c3f"
};

export var DISCLAIMER_EN = "News update for information only. Not investment advice. Breakout Pro is not a SEBI registered adviser.";
export var CTA_EN = "Get Instant Voice Alerts on Breakout Pro - breakoutpro.in";
export var BASE_TAGS = ["#Nifty50", "#StockMarketIndia", "#BreakoutPro"];

var DISPLAY = { NIFTY:"NIFTY 50", BANKNIFTY:"BANK NIFTY", SENSEX:"SENSEX" };
export function displaySym(sym){ return DISPLAY[sym] || sym; }

export function fmtPrice(n){
  if(typeof n != "number" || !isFinite(n)) return null;
  return n.toLocaleString("en-IN", { minimumFractionDigits:2, maximumFractionDigits:2 });
}
export function fmtPct(p){
  if(typeof p != "number" || !isFinite(p)) return null;
  return (p > 0 ? "+" : "") + p.toFixed(2) + "%";
}

// "#TCS" style tag: letters and digits only (M&M -> #MandM, BAJAJ-AUTO -> #BAJAJAUTO).
export function symTag(sym){
  var s = String(sym || "").replace(/&/g, "and").replace(/[^A-Za-z0-9]/g, "");
  return s ? "#" + s : "";
}
export function hashtags(sym){
  var tags = BASE_TAGS.slice();
  var t = symTag(displaySym(sym));
  if(t && tags.indexOf(t) < 0) tags.push(t);
  return tags;
}

// story: { tone, headline, sym, name, symKind }  quote: { ltp, changePct } or null
// Returns { en, te, tags, short } - short fits X's 280 characters.
export function newsCaptions(story, quote){
  var good = story.tone == "good";
  var label = good ? "GOOD NEWS" : "BAD NEWS";
  var who = displaySym(story.sym);
  var tags = hashtags(story.sym);
  var priceLine = "";
  if(quote && fmtPrice(quote.ltp)){
    priceLine = who + " " + (story.symKind == "index" ? "" : "Rs ") + fmtPrice(quote.ltp) + (fmtPct(quote.changePct) ? " (" + fmtPct(quote.changePct) + ")" : "");
  }
  var en = [
    (good ? "[GOOD NEWS] " : "[BAD NEWS] ") + who + " | Market Alert",
    story.headline,
    priceLine,
    CTA_EN,
    DISCLAIMER_EN,
    tags.join(" ")
  ].filter(Boolean).join("\n\n");
  var tePrice = "";
  if(quote && fmtPrice(quote.ltp)){
    tePrice = who + " " + (story.symKind == "index" ? TE.INDEX : TE.PRICE) + ": " + (story.symKind == "index" ? "" : "Rs ") + fmtPrice(quote.ltp) + (fmtPct(quote.changePct) ? " (" + fmtPct(quote.changePct) + ")" : "");
  }
  var te = [
    (good ? TE.GOOD : TE.BAD) + " | " + who + " | " + TE.ALERT,
    story.headline,
    tePrice,
    TE.CTA + ": breakoutpro.in",
    TE.DISC,
    tags.join(" ")
  ].filter(Boolean).join("\n\n");
  var head = label + ": " + story.headline;
  var tail = " | Not advice. breakoutpro.in " + tags.join(" ");
  if(head.length + tail.length > 280) head = head.slice(0, Math.max(40, 277 - tail.length)) + "...";
  return { en:en, te:te, tags:tags, short:head + tail };
}

// wrap: { indices:[{sym, ltp, changePct}], breadth:{adv, dec}, gainers:[{sym, changePct}], losers:[...] }
export function wrapCaptions(wrap){
  var nifty = null;
  (wrap.indices || []).forEach(function(i){ if(i.sym == "NIFTY") nifty = i; });
  var dir = nifty && typeof nifty.changePct == "number" ? (nifty.changePct > 0.05 ? "up" : (nifty.changePct < -0.05 ? "down" : "flat")) : null;
  var idx = (wrap.indices || []).filter(function(i){ return fmtPrice(i.ltp); }).map(function(i){
    return displaySym(i.sym) + " " + fmtPrice(i.ltp) + (fmtPct(i.changePct) ? " (" + fmtPct(i.changePct) + ")" : "");
  });
  var g = (wrap.gainers || []).map(function(x){ return x.sym + " " + fmtPct(x.changePct); }).join(", ");
  var l = (wrap.losers || []).map(function(x){ return x.sym + " " + fmtPct(x.changePct); }).join(", ");
  var br = wrap.breadth && wrap.breadth.adv != null ? (wrap.breadth.adv + " / " + wrap.breadth.dec) : "";
  var tags = BASE_TAGS.slice().concat(["#MarketWrap"]);
  var en = [
    "[MARKET WRAP] 3:45 PM | " + (wrap.dateLabel || ""),
    idx.join("\n"),
    br ? "NIFTY 50 advances / declines: " + br : "",
    g ? "Top gainers: " + g : "",
    l ? "Top losers: " + l : "",
    CTA_EN,
    DISCLAIMER_EN,
    tags.join(" ")
  ].filter(Boolean).join("\n\n");
  var te = [
    TE.WRAP + " | " + (wrap.dateLabel || ""),
    dir ? "NIFTY 50 " + (dir == "up" ? TE.UP : (dir == "down" ? TE.DOWN : TE.FLAT)) : "",
    idx.join("\n"),
    br ? TE.BREADTH + ": " + br : "",
    g ? TE.GAINERS + ": " + g : "",
    l ? TE.LOSERS + ": " + l : "",
    TE.CTA + ": breakoutpro.in",
    TE.DISC,
    tags.join(" ")
  ].filter(Boolean).join("\n\n");
  var short = "Market wrap " + (wrap.dateLabel || "") + ": " + idx.slice(0, 2).join(", ") + " | Not advice. breakoutpro.in " + tags.join(" ");
  if(short.length > 280) short = short.slice(0, 277) + "...";
  return { en:en, te:te, tags:tags, short:short };
}

// Telegram photo captions can be at most 1024 characters: English first, then Telugu if it fits.
export function telegramCaption(c){
  var both = c.en + "\n\n----\n\n" + c.te;
  if(both.length <= 1024) return both;
  return c.en.length <= 1024 ? c.en : c.en.slice(0, 1020) + "...";
}

// Daily Market Banner captions (Home "Share"): the same facts as the banner, nothing more.
export function dailyCaptions(b){
  var idx = (b.indices || []).filter(function(i){ return fmtPrice(i.ltp); }).map(function(i){
    return displaySym(i.sym) + " " + fmtPrice(i.ltp) + (fmtPct(i.changePct) ? " (" + fmtPct(i.changePct) + ")" : "");
  });
  var br = b.breadth ? (b.breadth.adv + " / " + b.breadth.dec) : "";
  var g = (b.gainers || []).map(function(x){ return x.sym + " " + fmtPct(x.changePct); }).join(", ");
  var l = (b.losers || []).map(function(x){ return x.sym + " " + fmtPct(x.changePct); }).join(", ");
  var tags = BASE_TAGS.slice().concat(["#MarketUpdate"]);
  var head = "[" + (b.live ? "MARKET UPDATE" : "MARKET CLOSE") + "] " + (b.day || "") + " " + (b.date || "");
  var en = [head, idx.join("\n"), br ? "NIFTY 50 advances / declines: " + br : "", g ? "Top gainers: " + g : "", l ? "Top losers: " + l : "",
    "Daily banner by Breakout Pro - breakoutpro.in", DISCLAIMER_EN, tags.join(" ")].filter(Boolean).join("\n\n");
  var te = [TE.WRAP + " | " + (b.date || ""), idx.join("\n"), br ? TE.BREADTH + ": " + br : "", g ? TE.GAINERS + ": " + g : "", l ? TE.LOSERS + ": " + l : "",
    TE.CTA + ": breakoutpro.in", TE.DISC, tags.join(" ")].filter(Boolean).join("\n\n");
  var short = head + (idx[0] ? " | " + idx[0] : "") + " | breakoutpro.in";
  return { en:en, te:te, short:short, tags:tags };
}
