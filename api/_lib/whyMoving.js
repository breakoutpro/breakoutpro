// BreakoutPro - api/_lib/whyMoving.js
// "Why is it moving?" for Home (Dec 25, his ask). Server only.
//
// Which stocks: NSE's own top gainers and losers lists (NIFTY 50, NIFTY NEXT 50 and F&O stocks).
// A stock gets a card when it moved MORE than 3% (up or down) AND its volume is at least 1.5x its
// normal (average of the 10 sessions before). Biggest move first, at most 8 cards.
// Volume: today's volume from the live quote (Angel One / Yahoo), normal = 10 daily candles before
// the move day (Yahoo). No volume number -> no card (the rule needs a volume rise).
//
// The reason comes ONLY from these four places, checked in this order (his list):
//   a) NSE corporate announcements of that stock since the last session closed, and only the
//      ones that name a real event (results, order / contract win, dividend, acquisition, ...).
//      Shown as NSE's own text, its time and a link to NSE's file.
//   b) A news headline that names the stock, published since the last close: headline only,
//      the publisher's name, the time and the link. Never the article. Tip / target headlines
//      are dropped (newsScope.js).
//   c) Big Deals: a bulk / block deal in that stock on the last deal day (bigDeals.js).
//   d) Sector: the stock's NSE sector index moved 1.5% or more the same way.
// Nothing found -> reason null, and the app shows "No confirmed news yet. Reason not known."
// with the real volume multiple. A reason is never made up.
// No buy / sell / target words: the card only says what moved and what the exchange or a
// publisher said.
// Rules: no backtick, no triple-equals, ASCII only.

import { nseJson, NSE_HOME } from "./nseFetch.js";
import * as feed from "./marketFeed.js";
import { stockSearchUrl, fetchFeed, stockKeywords, mentionsStock } from "./rss.js";
import { dropAdviceHeadlines } from "./newsScope.js";
import { sectorIndexesOf } from "./sectorMembers.js";
import { getBigDeals, dealsForSymbol } from "./bigDeals.js";
import { getInstruments } from "./instruments.js";
import { isTradingDayIndex } from "../../src/screens/BreakoutTfEngine.js";
import { MOMENTUM_MID, MOMENTUM_SMALL } from "./momentumUniverse.js";

var URL_VAR = "https://www.nseindia.com/api/live-analysis-variations?index=";
var URL_ANN = "https://www.nseindia.com/api/corporate-announcements?index=equities&symbol=";
var URL_INDICES = "https://www.nseindia.com/api/allIndices";
var URL_CA = "https://www.nseindia.com/api/corporates-corporateActions?index=equities&symbol=";
var REF_CA = NSE_HOME + "companies-listing/corporate-filings-actions";
var REF_VAR = NSE_HOME + "market-data/top-gainers-losers";
var REF_ANN = NSE_HOME + "companies-listing/corporate-filings-announcements";

export var MOVE_MIN = 3;          // % move, more than this
export var VOL_MIN = 1.5;         // x normal volume, at least this
export var SECTOR_MIN = 1.5;      // % sector index move for reason d
export var MAX_CARDS = 8;
var GROUPS = ["NIFTY", "NIFTYNEXT50", "BANKNIFTY", "FOSec"];
var IST = 19800000, DAY = 86400000, CLOSE_MIN = 930;

// When NSE's lists do not answer: the same NIFTY 50 list as api/scanner-data.js plus the momentum
// mid / small caps, read from the live quote feed (Angel One / Yahoo).
export var FALLBACK_UNIVERSE = [
  "RELIANCE","HDFCBANK","BHARTIARTL","TCS","ICICIBANK","SBIN","INFY","BAJFINANCE",
  "HINDUNILVR","LT","ITC","MARUTI","M&M","HCLTECH","SUNPHARMA","KOTAKBANK",
  "AXISBANK","ULTRACEMCO","TITAN","NTPC","BAJAJFINSV","ADANIPORTS","ETERNAL","ONGC",
  "BEL","ADANIENT","POWERGRID","JSWSTEEL","WIPRO","TATASTEEL","BAJAJ-AUTO","COALINDIA",
  "NESTLEIND","ASIANPAINT","JIOFIN","TRENT","SBILIFE","HINDALCO","GRASIM","EICHERMOT",
  "HDFCLIFE","TECHM","SHRIRAMFIN","CIPLA","TATACONSUM","APOLLOHOSP","DRREDDY","INDIGO",
  "MAXHEALTH","TMPV"
].concat(MOMENTUM_MID, MOMENTUM_SMALL);

var cache = { at:0, body:null };
var symCache = {};
export function _resetCache(){ cache = { at:0, body:null }; symCache = {}; }

function num(v){
  if(typeof v == "number") return isFinite(v) ? v : null;
  var t = String(v == null ? "" : v).replace(/[,\s%]/g, "");
  if(!t || t == "-") return null;
  var n = Number(t);
  return isFinite(n) ? n : null;
}
function r1(v){ return Math.round(v * 10) / 10; }
function r2(v){ return Math.round(v * 100) / 100; }

// ---- time helpers (pure) ---------------------------------------------------------------------

function istDay(ms){ return Math.floor((ms + IST) / DAY); }
function dayCloseMs(day){ return day * DAY - IST + CLOSE_MIN * 60000; }
function dayOpenMs(day){ return day * DAY - IST + 555 * 60000; }

// The session a move belongs to: today when it is a trading day and the market has opened,
// else the last trading day before.
export function moveDay(now){
  var d = istDay(now);
  if(isTradingDayIndex(d) && now >= dayOpenMs(d)) return d;
  d--;
  for(var i = 0; i < 15 && !isTradingDayIndex(d); i++) d--;
  return d;
}
export function prevTradingDay(day){
  var d = day - 1;
  for(var i = 0; i < 15 && !isTradingDayIndex(d); i++) d--;
  return d;
}
// News / announcements count from the close of the session before the move day.
export function reasonWindow(now){
  var md = moveDay(now);
  var from = dayCloseMs(prevTradingDay(md));
  var to = Math.min(now, dayCloseMs(md) + 3 * 3600000);
  return { from:from, to:to, day:md };
}

// "24-Dec-2026 10:42:15" or "2026-12-24 10:42:15" (IST) -> ms, or null.
var MON = { JAN:0, FEB:1, MAR:2, APR:3, MAY:4, JUN:5, JUL:6, AUG:7, SEP:8, OCT:9, NOV:10, DEC:11 };
export function nseTime(s){
  var t = String(s || "").trim();
  var m = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(t);
  var y, mo, d, hh, mm, ss;
  if(m){
    mo = MON[m[2].toUpperCase()];
    if(mo == null) return null;
    y = +m[3]; d = +m[1]; hh = +(m[4] || 0); mm = +(m[5] || 0); ss = +(m[6] || 0);
  } else {
    m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(t);
    if(!m) return null;
    y = +m[1]; mo = +m[2] - 1; d = +m[3]; hh = +(m[4] || 0); mm = +(m[5] || 0); ss = +(m[6] || 0);
  }
  return Date.UTC(y, mo, d, hh, mm, ss) - IST;
}

// ---- parsers (pure) ----------------------------------------------------------------------------

// NSE live-analysis-variations JSON (gainers or loosers) -> [{ sym, pct, ltp }] from the groups.
export function parseVariations(j){
  if(!j || typeof j != "object") return [];
  var out = [];
  GROUPS.forEach(function(g){
    var rows = j[g] && Array.isArray(j[g].data) ? j[g].data : null;
    if(!rows) return;
    rows.forEach(function(r){
      if(!r || !r.symbol) return;
      if(r.series && String(r.series).trim() != "EQ") return;
      var pct = num(r.perChange != null ? r.perChange : (r.pChange != null ? r.pChange : r.net_price));
      var ltp = num(r.ltp != null ? r.ltp : r.lastPrice);
      if(pct == null) return;
      var ca = String(r.ca_purpose || "").trim();
      out.push({ sym:String(r.symbol).trim().toUpperCase(), pct:r2(pct), ltp:ltp, caPurpose:ca || null, caExDate:nseDay(r.ca_ex_dt) });
    });
  });
  return out;
}

// "24-Dec-2026" / "2026-12-24" -> "2026-12-24", or null.
export function nseDay(s){
  var t = nseTime(s);
  return t == null ? null : new Date(t + IST).toISOString().slice(0, 10);
}

// Dec 25 (his ask): a bonus / split ex-date moves the price without any news. Such a move is
// shown as "Price adjusted for bonus shares." (or a stock split), never as a fall or a rise.
var BONUS_RE = /\bbonus\b/i;
var SPLIT_RE = /\b(split|sub-?division|face value)\b/i;
function actionOf(text){ return BONUS_RE.test(text) ? "bonus" : (SPLIT_RE.test(text) ? "split" : null); }

// NSE corporate actions rows -> adjustment when a bonus / split goes ex on the move day.
export function pickCorporateAction(rows, dayIso){
  if(!Array.isArray(rows) || !dayIso) return null;
  for(var i = 0; i < rows.length; i++){
    var r = rows[i];
    if(!r) continue;
    var act = actionOf(String(r.subject || r.purpose || ""));
    if(act && nseDay(r.exDate || r.exdate || r.ex_date) == dayIso) return { kind:"adjustment", action:act, source:"corporate_action", exDate:dayIso };
  }
  return null;
}
// The gainers / losers row itself may carry the corporate action (ca_purpose, ca_ex_dt).
export function adjustmentFromMover(m, dayIso){
  if(!m || !m.caPurpose || m.caExDate != dayIso) return null;
  var act = actionOf(m.caPurpose);
  return act ? { kind:"adjustment", action:act, source:"corporate_action", exDate:dayIso } : null;
}
// An NSE announcement in the window about a bonus / split (allotment, record date, ex-date).
export function adjustmentFromAnnouncements(rows, win){
  if(!Array.isArray(rows)) return null;
  var best = null;
  rows.forEach(function(r){
    if(!r) return;
    var t = nseTime(r.sort_date) || nseTime(r.an_dt) || nseTime(r.exchdisstime);
    if(t == null || t < win.from || t > win.to) return;
    var text = String(r.desc || "") + " " + String(r.attchmntText || "");
    var act = actionOf(text);
    if(!act || !/(allot|record date|ex-?date|credit|corporate action|approv)/i.test(text)) return;
    if(best && best.time >= t) return;
    var link = String(r.attchmntFile || "").trim();
    best = { kind:"adjustment", action:act, source:"announcement", time:t, link:/^https:\/\/(nsearchives|www|archives)\.nseindia\.com\//.test(link) ? link : null };
  });
  return best;
}

// Unique by symbol, |move| > MOVE_MIN, biggest move first.
export function bigMovers(list, min){
  var lim = min == null ? MOVE_MIN : min;
  var seen = {}, out = [];
  (list || []).forEach(function(x){
    if(!x || seen[x.sym] || x.pct == null || Math.abs(x.pct) <= lim) return;
    seen[x.sym] = true;
    out.push(x);
  });
  out.sort(function(a, b){ return Math.abs(b.pct) - Math.abs(a.pct); });
  return out;
}

// Volume multiple: today's volume / average of the 10 completed sessions before the move day.
// candles: [{ time (s), volume }]. Returns null when there are fewer than 5 earlier sessions.
export function volumeMultiple(candles, todayVol, day){
  if(!Array.isArray(candles)) return null;
  var before = candles.filter(function(c){ return c && num(c.volume) > 0 && istDay(c.time * 1000) < day; });
  var tv = num(todayVol);
  if(tv == null || tv <= 0){
    var same = candles.filter(function(c){ return c && num(c.volume) > 0 && istDay(c.time * 1000) == day; });
    tv = same.length ? same[same.length - 1].volume : null;
  }
  if(tv == null || before.length < 5) return null;
  var last = before.slice(-10);
  var avg = last.reduce(function(s, c){ return s + c.volume; }, 0) / last.length;
  if(!(avg > 0)) return null;
  return r1(tv / avg);
}

// Announcements that name a real event. Routine filings (trading window, newspaper copies,
// share certificates, investor meets schedule, ...) are not a reason.
var EVENT_RE = /(financial result|results?\b|outcome of board meeting|order|contract|award|letter of (intent|acceptance)|dividend|bonus|split|buy.?back|acqui|merger|amalgamation|demerger|fund rais|qip|preferential|rights issue|allotment of|stake|joint venture|agreement|partnership|approval|usfda|launch|commission|capacity|expansion|credit rating|guidance|business update|operational update|sales update|production|resignation|appointment of (md|ceo|managing)|search|raid|penalty|default|insolvency|fire|accident|strike)/i;
var ROUTINE_RE = /(trading window|newspaper|copy of|share certificate|loss of share|duplicate|regulation 74|closure of|schedule of analyst|investor meet|analysts? ?\/? ?institutional investor meet|compliance certificate|reg\.? 7|record date|intimation of record|change in registrar)/i;

function firstSentence(t, max){
  var s = String(t || "").replace(/\s+/g, " ").trim();
  if(!s) return "";
  var cut = s.search(/\.\s/);
  if(cut > 30) s = s.slice(0, cut + 1);
  if(s.length > (max || 170)) s = s.slice(0, (max || 170) - 3).replace(/\s+\S*$/, "") + "...";
  return s;
}

// NSE announcements JSON -> the newest event announcement inside the window, or null.
export function pickAnnouncement(rows, win){
  if(!Array.isArray(rows)) return null;
  var best = null;
  rows.forEach(function(r){
    if(!r) return;
    var t = nseTime(r.sort_date) || nseTime(r.an_dt) || nseTime(r.exchdisstime);
    if(t == null || t < win.from || t > win.to) return;
    var desc = String(r.desc || "").trim();
    var text = String(r.attchmntText || "").trim();
    var both = desc + " " + text;
    if(!EVENT_RE.test(both) || (ROUTINE_RE.test(desc) && !/result|order|dividend/i.test(desc))) return;
    if(best && best.time >= t) return;
    var link = String(r.attchmntFile || "").trim();
    best = {
      kind:"announcement", exchange:"NSE", time:t, title:desc || null,
      text:firstSentence(text, 170) || desc,
      link:/^https:\/\/(nsearchives|www|archives)\.nseindia\.com\//.test(link) ? link : null,
      company:String(r.sm_name || "").trim() || null
    };
  });
  return best;
}

// News items -> the newest headline that names the stock inside the window, or null.
// pubDate is ms or an ISO time (rss.js gives ISO).
export function itemTime(it){
  if(!it) return null;
  if(typeof it.pubDate == "number") return isFinite(it.pubDate) ? it.pubDate : null;
  var t = Date.parse(String(it.pubDate || ""));
  return isFinite(t) ? t : null;
}
// Round-up headlines that list many stocks ("Stock picks today: A, B, C ...") are not a reason for one stock.
var ROUNDUP_RE = /\b(stock picks?|picks? today|on (brokerages?'?|analysts?'?) radar|stocks? (in focus|to watch|in news)|top (gainers|losers)|buzzing stocks|market live|live updates?)\b/i;
// Comparison / price pages are not news.
var NOT_NEWS_RE = /^(compare|share price|stock price)\b|\b(share|stock) price (today|live|chart|history|analysis|prediction|forecast)\b|\b(fundamental|technical) (analysis|view|outlook)\b|\bpeer comparison\b|\b(key )?levels( to watch)?\b|\bsupport and resistance\b|\bmarket cap\b|\b(nse|bse):\s?[a-z0-9&-]+\b|\bstock quote\b/i;
// Dec 25 (his ask): no weak headline as a reason. A headline counts only when it names a real event
// (results, order, deal, stake, rating, approval ...), not when it only says the price moved.
var NEWS_EVENT_RE = /\b(results?|q[1-4]|quarter(ly)?|profit|loss|revenue|earnings|ebitda|margin|order|contract|deal|acqui\w*|sale|sells?|divest\w*|merger|demerger|stake|dividend|bonus|split|buy-?back|fund ?rais\w*|qip|ipo|ofs|offer for sale|approval|approves|usfda|fda|launch\w*|rating|upgrades?|downgrades?|guidance|penalty|fine|raid|probe|default|insolvency|resign\w*|appoint\w*|ceo|md|block deal|bulk deal|tariff|ban|plant|capacity|expansion|partnership|agreement|joint venture|wins?|bags?|secures?|settle\w*|lawsuit|court|sebi|rbi|license|licence)\b/i;
var WEAK_RE = /\b(no (fresh|specific|major|company|clear|new)( \w+)? (news|triggers?)|nothing new|without (any )?(news|trigger)|for no (clear )?reason)\b/i;
export function pickHeadline(items, keys, win){
  var list = dropAdviceHeadlines(items || []).filter(function(it){ var t = String(it && it.title || ""); return it && !ROUNDUP_RE.test(t) && !NOT_NEWS_RE.test(t) && NEWS_EVENT_RE.test(t) && !WEAK_RE.test(t); }).map(function(it){ return { it:it, t:itemTime(it) }; }).filter(function(x){
    var it = x.it;
    return it && it.title && /^https:\/\//.test(String(it.link || "")) && x.t != null && x.t >= win.from && x.t <= win.to && mentionsStock(it.title, keys);
  });
  list.sort(function(a, b){ return b.t - a.t; });
  var top = list[0];
  if(!top) return null;
  return { kind:"news", headline:top.it.title, source:top.it.source || null, time:top.t, link:top.it.link };
}

// Deals of the stock -> one reason (the biggest deal), or null.
export function pickDeal(deals, dealDate){
  if(!deals || !deals.length) return null;
  var d = deals.slice().sort(function(a, b){ return b.value - a.value; })[0];
  return { kind:"deal", dealKind:d.kind, exchange:d.exchange, date:dealDate || d.date, client:d.client, side:d.side, qty:d.qty, price:d.price, value:d.value, count:deals.length };
}

// NSE allIndices JSON -> { "NIFTY IT": pct, ... }
export function parseIndices(j){
  var rows = j && Array.isArray(j.data) ? j.data : null;
  if(!rows) return null;
  var out = {};
  rows.forEach(function(r){
    if(!r || !r.index) return;
    var p = num(r.percentChange != null ? r.percentChange : r.pChange);
    if(p != null) out[String(r.index).trim().toUpperCase()] = r2(p);
  });
  return out;
}

// Sector reason: a sector index of the stock that moved SECTOR_MIN% or more the same way.
export function pickSector(sym, pct, indices){
  if(!indices) return null;
  var best = null;
  sectorIndexesOf(sym).forEach(function(name){
    var p = indices[String(name).toUpperCase()];
    if(p == null || Math.abs(p) < SECTOR_MIN || (p > 0) != (pct > 0)) return;
    if(!best || Math.abs(p) > Math.abs(best.pct)) best = { kind:"sector", index:name.toUpperCase(), pct:p };
  });
  return best;
}

// First reason in his order a, b, c, d - or null.
export function pickReason(parts){
  return parts.announcement || parts.news || parts.deal || parts.sector || null;
}

// ---- fetch -------------------------------------------------------------------------------------

function withTimeout(p, ms, fallback){
  return Promise.race([p, new Promise(function(r){ setTimeout(function(){ r(fallback); }, ms); })]).catch(function(){ return fallback; });
}

// Live quotes -> [{ sym, pct, ltp }] (only quotes of the move day).
export function moversFromQuotes(quotes, day){
  var out = [];
  Object.keys(quotes || {}).forEach(function(sym){
    var q = quotes[sym];
    if(!q || num(q.changePct) == null || num(q.price) == null) return;
    if(q.asOf && istDay(q.asOf) != day) return;
    out.push({ sym:sym, pct:r2(q.changePct), ltp:q.price });
  });
  return out;
}

async function moversFromNse(){
  var list = [];
  try{ list = list.concat(parseVariations(await nseJson(URL_VAR + "gainers", REF_VAR))); }catch(e){}
  try{ list = list.concat(parseVariations(await nseJson(URL_VAR + "loosers", REF_VAR))); }catch(e){}
  return list;
}

var nameMemo = { at:0, map:null };
async function nameOf(sym){
  if(!nameMemo.map || Date.now() - nameMemo.at > 12 * 3600000){
    try{
      var ins = await withTimeout(getInstruments(), 6000, null);
      if(ins && ins.ok && Array.isArray(ins.items)){
        var m = {};
        ins.items.forEach(function(r){ if(r && r[0] && !r[4]) m[r[0]] = r[1]; });
        nameMemo = { at:Date.now(), map:m };
      }
    }catch(e){}
  }
  return nameMemo.map ? (nameMemo.map[sym] || null) : null;
}

async function volumeFor(sym, day, quote){
  var h = await withTimeout(feed.getHistory(sym, "1mo", "1d"), 7000, null);
  if(!h || !Array.isArray(h.candles)) return null;
  var qv = quote && quote.volume ? quote.volume : null;
  // A quote from before the move day (e.g. stale cache) is not today's volume.
  if(quote && quote.asOf && istDay(quote.asOf) != day) qv = null;
  return volumeMultiple(h.candles, qv, day);
}

async function reasonsFor(sym, pct, win, ctx, mover){
  var parts = { announcement:null, news:null, deal:null, sector:null };
  var company = null;
  var dayIso = new Date(win.day * DAY).toISOString().slice(0, 10);
  // A bonus / split going ex is checked first: that move is a price adjustment, not news.
  var adj = adjustmentFromMover(mover, dayIso);
  if(!adj){
    try{
      var ca = await nseJson(URL_CA + encodeURIComponent(sym), REF_CA);
      adj = pickCorporateAction(Array.isArray(ca) ? ca : (ca && Array.isArray(ca.data) ? ca.data : null), dayIso);
    }catch(e){}
  }
  if(adj) return adj;
  try{
    var rows = await nseJson(URL_ANN + encodeURIComponent(sym), REF_ANN);
    var arr = Array.isArray(rows) ? rows : (rows && Array.isArray(rows.data) ? rows.data : null);
    var adjA = adjustmentFromAnnouncements(arr, win);
    if(adjA) return adjA;
    parts.announcement = pickAnnouncement(arr, win);
    if(arr && arr[0] && arr[0].sm_name) company = String(arr[0].sm_name).trim();
  }catch(e){}
  if(!parts.announcement){
    var name = company || await nameOf(sym);
    var keys = stockKeywords(sym, name);
    var q = (name ? "\"" + name.replace(/"/g, "").replace(/\s+(ltd|limited)\.?$/i, "") + "\"" : sym) + " share";
    var got = await withTimeout(fetchFeed(stockSearchUrl(q), "", { timeoutMs:5000, limit:30 }), 6000, { ok:false, items:[] });
    // A news search that failed is not "no news": try once more before the card says so.
    if(!got.ok && !(got.items && got.items.length)){
      await new Promise(function(r){ setTimeout(r, 400); });
      got = await withTimeout(fetchFeed(stockSearchUrl(q), "", { timeoutMs:5000, limit:30 }), 6000, { ok:false, items:[] });
    }
    parts.news = pickHeadline(got.items, keys, win);
  }
  if(!parts.announcement && !parts.news) parts.deal = pickDeal(dealsForSymbol(ctx.deals, sym), ctx.deals && ctx.deals.date);
  if(!parts.announcement && !parts.news && !parts.deal) parts.sector = pickSector(sym, pct, ctx.indices);
  return pickReason(parts);
}

async function context(now){
  var deals = await withTimeout(getBigDeals({ now:now }), 8000, null);
  var indices = null;
  try{ indices = parseIndices(await nseJson(URL_INDICES, NSE_HOME)); }catch(e){}
  return { deals:deals, indices:indices };
}

function card(sym, pct, ltp, volX, reason, day){
  return { sym:sym, pct:pct, ltp:ltp, volX:volX, reason:reason, day:new Date(day * DAY).toISOString().slice(0, 10) };
}

// Home list. opts: { now }
export async function getWhyMoving(opts){
  opts = opts || {};
  var now = opts.now != null ? opts.now : Date.now();
  var open = isTradingDayIndex(istDay(now)) && now >= dayOpenMs(istDay(now)) && now < dayCloseMs(istDay(now)) + 600000;
  var ttl = open ? 4 * 60000 : 30 * 60000;
  if(cache.body && now - cache.at < ttl) return cache.body;
  var win = reasonWindow(now);
  var started = Date.now();
  var all = await moversFromNse();
  var source = "nse";
  var quotes = {};
  if(!all.length){
    try{ quotes = (await withTimeout(feed.getQuotes(FALLBACK_UNIVERSE), 9000, { quotes:{} })).quotes || {}; }catch(e){ quotes = {}; }
    all = moversFromQuotes(quotes, win.day);
    source = "quotes";
  }
  var cands = bigMovers(all).slice(0, 16);
  var body;
  if(!all.length){
    body = { ok:false, reason:"movers_unavailable", fetchedAt:new Date(now).toISOString() };
    cache = { at:now - ttl + 60000, body:body };
    return body;
  }
  if(cands.length && source == "nse"){
    try{ quotes = (await withTimeout(feed.getQuotes(cands.map(function(c){ return c.sym; })), 7000, { quotes:{} })).quotes || {}; }catch(e){ quotes = {}; }
  }
  var vols = await Promise.all(cands.map(function(c){ return volumeFor(c.sym, win.day, quotes[c.sym]).catch(function(){ return null; }); }));
  var picked = [];
  cands.forEach(function(c, i){ if(vols[i] != null && vols[i] >= VOL_MIN && picked.length < MAX_CARDS) picked.push({ c:c, volX:vols[i] }); });
  var ctx = picked.length ? await context(now) : { deals:null, indices:null };
  // Reasons, 2 stocks at a time (more at once made the news search fail now and then). Keep inside the function time limit: a stock whose check did not
  // finish by 24 s from the start is left out (a card is never shown without its check).
  var TIMEOUT = {};
  var done = new Array(picked.length);
  var next = 0;
  async function worker(){
    while(next < picked.length){
      var i = next++;
      var left = 24000 - (Date.now() - started);
      if(left < 1500){ done[i] = TIMEOUT; continue; }
      var p = picked[i];
      done[i] = await withTimeout(reasonsFor(p.c.sym, p.c.pct, win, ctx, p.c), left, TIMEOUT).catch(function(){ return TIMEOUT; });
    }
  }
  await Promise.all([worker(), worker()]);
  var cards = [];
  picked.forEach(function(p, i){
    if(done[i] == TIMEOUT) return;
    var q = quotes[p.c.sym];
    cards.push(card(p.c.sym, p.c.pct, p.c.ltp != null ? p.c.ltp : (q && q.price) || null, p.volX, done[i] || null, win.day));
  });
  body = { ok:true, source:source, day:new Date(win.day * DAY).toISOString().slice(0, 10), rule:{ moveMin:MOVE_MIN, volMin:VOL_MIN }, checked:cands.length, cards:cards, fetchedAt:new Date(now).toISOString() };
  cache = { at:now, body:body };
  return body;
}

// One stock (search). Same sources, no threshold: the card says what is known.
export async function getWhyFor(symIn, opts){
  opts = opts || {};
  var now = opts.now != null ? opts.now : Date.now();
  var sym = String(symIn || "").toUpperCase().trim();
  if(!/^[A-Z0-9][A-Z0-9&-]{0,19}$/.test(sym)) return { ok:false, reason:"bad_symbol" };
  var hit = symCache[sym];
  if(hit && now - hit.at < 5 * 60000) return hit.body;
  var win = reasonWindow(now);
  var quotes = {};
  try{ quotes = (await withTimeout(feed.getQuotes([sym]), 7000, { quotes:{} })).quotes || {}; }catch(e){}
  var q = quotes[sym];
  var pct = q && num(q.changePct) != null ? r2(q.changePct) : null;
  var ltp = q && num(q.price) != null ? q.price : null;
  if(pct == null || ltp == null){
    var body0 = { ok:false, reason:"no_quote", sym:sym };
    symCache[sym] = { at:now, body:body0 };
    return body0;
  }
  var volX = await volumeFor(sym, win.day, q).catch(function(){ return null; });
  var ctx = await context(now);
  var reason = await reasonsFor(sym, pct, win, ctx).catch(function(){ return null; });
  var body = { ok:true, card:card(sym, pct, ltp, volX, reason, win.day), fetchedAt:new Date(now).toISOString() };
  symCache[sym] = { at:now, body:body };
  return body;
}
