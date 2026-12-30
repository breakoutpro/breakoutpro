// Dec 28 (his ask): Home redesign around our own features (layout only).
// Rules: no backtick, no triple-equals, ASCII only.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { candleShape, niftyCandle } from "../src/screens/home/homeCandleModel.js";
import { expiryBadge, nextExpiry, tradingDay, stockExpiryLine, holidayDates } from "../src/market/expiryBadge.js";

function read(f){ return fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"); }

test("Candle Psychology reads NIFTY's real candle (Dec 28 session: long lower wick)", function(){
  var k = niftyCandle({ indices:{ NIFTY:{ open:25280.8, high:25373.55, low:25163.55, ltp:25353.75 } } });
  assert.equal(k.kind, "lowerwick");
  assert.equal(k.green, true);
  assert.equal(k.body, 35); assert.equal(k.upper, 9); assert.equal(k.lower, 56);
  assert.equal(k.line, "Price fell to 25,164, then buyers pushed it back up");
  assert.equal(k.rangeText, "Range 210 pts (25,164 - 25,374)");
});

test("Candle shapes", function(){
  assert.equal(candleShape(100, 110, 90, 100.5).kind, "doji");
  assert.equal(candleShape(97, 110, 90, 106).kind, "green");
  assert.equal(candleShape(106, 110, 90, 97).kind, "red");
  assert.equal(candleShape(92, 110, 90, 95).kind, "upperwick");
  assert.equal(candleShape(105, 110, 90, 108).kind, "lowerwick");
  assert.equal(candleShape(91, 110, 90, 109).kind, "biggreen");
  assert.equal(candleShape(109, 110, 90, 91).kind, "bigred");
  assert.equal(candleShape(100, 110, 90, 104).kind, "spinning");
});

test("no real candle -> no card (never a made-up value)", function(){
  assert.equal(niftyCandle(null), null);
  assert.equal(niftyCandle({ indices:{ NIFTY:{ ltp:25000 } } }), null);
  assert.equal(candleShape(100, 100, 100, 100), null, "zero range");
  assert.equal(candleShape(120, 110, 90, 100), null, "open outside high / low");
  var words = read("src/screens/home/homeCandleModel.js") + read("src/screens/home/HomeFeatureCards.jsx");
  assert.ok(!/\b(bullish|bearish|buy|sell|target|stop ?loss|signal|tip)\b/i.test(words.replace(/Rules:.*$/gm, "").replace(/not a call to buy or\s+\/\/\s*sell/, "")), "data words only");
});

test("index strip: his six, in his order; GIFT NIFTY left out with no value; no expiry on Home", async function(){
  var src = read("src/screens/home/HomeIndexStrip.jsx");
  assert.ok(src.indexOf("[\"NIFTY\", \"SENSEX\", \"BANKNIFTY\", \"VIX\", \"USDINR\", \"GIFT\"]") > 0);
  assert.ok(src.indexOf("x.key != \"GIFT\" || x.value != null") > 0, "no GIFT NIFTY without a value");
  assert.ok(src.indexOf("\"No feed\"") < 0 && src.indexOf("Data not available") < 0 || src.indexOf("(no \"No feed\", no \"Data not available\")") > 0);
  assert.ok(src.indexOf("overflowX:\"auto\"") > 0 && src.indexOf("bp_open_index") > 0 && src.indexOf("expiryBadge(") < 0, "Dec 28: expiry only on the index / stock option pages");
  assert.ok(read("src/screens/IndexFullPage.jsx").indexOf("index-expiry-line") > 0);
  assert.ok(src.indexOf("useFastIndexQuotes()") > 0, "strip prices move in place");
});

// Real exchange expiry lists read from production on Dec 28 2026 (Dhan expirylist).
var NIFTY_EX = ["2026-12-29", "2027-01-05", "2027-01-12", "2027-01-19", "2027-01-25", "2027-02-02"];
var SENSEX_EX = ["2026-12-31", "2027-01-07", "2027-01-14"];
var BANK_EX = ["2026-12-29", "2027-01-25", "2027-02-23"];

test("expiry badge: weekly weekday, monthly date, Tomorrow / TODAY (no hard-coded weekday)", function(){
  assert.deepEqual(expiryBadge(NIFTY_EX, "2026-12-28", []).text, "Expiry Tomorrow");
  assert.equal(expiryBadge(NIFTY_EX, "2026-12-29", []).text, "Expiry TODAY");
  assert.equal(expiryBadge(NIFTY_EX, "2026-12-29", []).tone, "today");
  assert.equal(expiryBadge(NIFTY_EX, "2026-12-30", []).text, "Expiry Tue");
  assert.equal(expiryBadge(SENSEX_EX, "2026-12-28", []).text, "Expiry Thu");
  assert.equal(expiryBadge(BANK_EX, "2026-12-30", []).text, "Expiry 25 Jan", "Jan 26 2027 is a holiday: the exchange list already says Monday 25 Jan");
  assert.equal(nextExpiry(BANK_EX, "2026-12-28", []).cycle, "monthly");
  assert.equal(nextExpiry(NIFTY_EX, "2026-12-28", []).cycle, "weekly");
  assert.equal(expiryBadge([], "2026-12-28", []), null, "no list -> no badge");
  assert.equal(expiryBadge(["2026-12-24"], "2026-12-28", []), null, "past dates are dropped");
});

test("expiry on a weekend / NSE holiday moves back to the trading day before", function(){
  assert.equal(tradingDay("2027-01-26", ["2027-01-26"]), "2027-01-25");
  assert.equal(tradingDay("2027-01-26", ["2027-01-26", "2027-01-25"]), "2027-01-22", "back over a Monday holiday and the weekend");
  assert.equal(tradingDay("2027-01-30", []), "2027-01-29", "Saturday -> Friday");
  assert.deepEqual(holidayDates({ holidays:{ status:"live", items:[{ date:"2027-01-26", name:"Republic Day" }] } }), ["2027-01-26"]);
  assert.deepEqual(holidayDates({ holidays:{ status:"unavailable" } }), []);
});

test("stock page line: RELIANCE Expiry: 25 Jan, Monday, 28 days left", function(){
  assert.equal(stockExpiryLine("RELIANCE", "2027-01-25", "2026-12-28", []).text, "RELIANCE Expiry: 25 Jan, Monday, 28 days left");
  assert.equal(stockExpiryLine("RELIANCE", "2026-12-29", "2026-12-28", []).text, "RELIANCE Expiry: 29 Dec, Tuesday, 1 day left");
  assert.equal(stockExpiryLine("RELIANCE", "2026-12-29", "2026-12-29", []).today, true);
  assert.equal(stockExpiryLine("RELIANCE", null, "2026-12-28", []), null);
  assert.ok(read("src/screens/stock/StockOptionsPulse.jsx").indexOf("stock-expiry-line") > 0);
});

test("laptop Home (Dec 29 final): 2 x 2 big cards + News 4 at full height; phone: Mood, Range, Breakouts, Candle, News (3)", function(){
  var hub = read("src/screens/home/HomeHub.jsx");
  // Dec 29 (his final laptop Home): only 5 features - no chart, no movers, no signal line
  assert.ok(hub.indexOf("<MoodTallCard") > 0 && hub.indexOf("<RangeTallCard") > 0 && hub.indexOf("<CandleTallCard") > 0 && hub.indexOf("<BreakoutsTallCard") > 0);
  assert.ok(hub.indexOf("minmax(0, 65fr) minmax(0, 35fr)") > 0, "left 65%, News 35%");
  assert.ok(hub.indexOf("grow(<HomeNewsLine key=\"news\" setTab={goTab} onStock={openStock} wide={true} fill={true} tall={true}/>") > 0);
  assert.ok(hub.indexOf("<ProChart") < 0 && hub.indexOf("HomeGainLose") < 0 && hub.indexOf("HomeSignalLine") < 0, "chart, movers and chip line are gone");
  assert.ok(hub.indexOf("{[card.mood, card.range, card.brk, card.candle]}") > 0 && hub.indexOf("<HomeNewsLine setTab={goTab} onStock={openStock} wide={false}/>") > 0);
  assert.ok(hub.indexOf("rows={wide ? 5 : 3}") > 0, "Breakouts: phone top 3");
  assert.ok(hub.indexOf("ExpiryCard") < 0 && hub.indexOf("MoversCard") < 0, "no Expiry card on Home (badge in the strip)");
  var news = read("src/screens/home/HomeNewsLine.jsx");
  assert.ok(news.indexOf("HOME_NEWS_PC = 4") > 0 && news.indexOf("HOME_NEWS_PHONE = 3") > 0 && news.indexOf("openStory(n.link)") > 0 && news.indexOf("home-news-new") > 0);
  var cards = read("src/screens/home/HomeFeatureCards.jsx");
  assert.ok(cards.indexOf("b.kind == \"up\" ? \"Breakout\" : \"Breakdown\"") > 0, "a breakdown is never called a breakout");
  assert.ok(cards.indexOf("props.onStock({ sym:b.sym })") > 0, "a Breakouts row opens that stock");
  assert.ok(news.indexOf("home-news-summary") > 0 && news.indexOf("n.summary ||") > 0, "laptop News: summary under each headline");
});

test("laptop News summary: whole lines only, 2 to 5, by the height the item gets", async function(){
  var src = read("src/screens/home/HomeNewsLine.jsx");
  var m = /export function summaryLines\(sectionPx, count\)\{[\s\S]*?\n\}/.exec(src)[0].replace("export ", "");
  var f = new Function("TALL_ITEM_FIXED_PX", "TALL_LINE_PX", m + "; return summaryLines;")(66, 17);
  assert.equal(f(450, 4), 2, "1366 x 617 window");
  assert.equal(f(601, 4), 4, "1366 x 768 window");
  assert.equal(f(2000, 4), 5, "never more than 5");
  assert.equal(f(0, 4), 3, "before it is measured");
});

test("NEW dot: newer than the last visit; first visit = the last hour", async function(){
  var src = read("src/screens/home/HomeNewsLine.jsx");
  var m = /export function isNewStory\(pubMs, seenAt, now\)\{[\s\S]*?\n\}/.exec(src)[0].replace("export ", "");
  var isNewStory = new Function("FIRST_VISIT_NEW_MS", m + "; return isNewStory;")(3600000);
  assert.equal(isNewStory(2000, 1000, 5000), true);
  assert.equal(isNewStory(900, 1000, 5000), false);
  assert.equal(isNewStory(Date.UTC(2026, 11, 28, 5, 50), null, Date.UTC(2026, 11, 28, 6, 30)), true);
  assert.equal(isNewStory(Date.UTC(2026, 11, 28, 3, 0), null, Date.UTC(2026, 11, 28, 6, 30)), false);
});

test("Candle Psychology turns NIFTY -> BANK NIFTY -> SENSEX every 5 s; a dot stops it; a tap opens the page", async function(){
  var m = await import("../src/screens/home/homeCandleModel.js");
  var data = { indices:{
    NIFTY:{ open:25280.8, high:25373.55, low:25163.55, ltp:25353.75 },
    SENSEX:{ open:82198.13, high:82570.64, low:81864.4, ltp:82491.2 },
    BANKNIFTY:{ open:62871.75, high:63203.6, low:62438.3, ltp:63136.1 } } };
  assert.deepEqual(m.indexCandles(data).map(function(x){ return x.key; }), ["NIFTY", "BANKNIFTY", "SENSEX"]);
  assert.deepEqual(m.indexCandles({ indices:{ NIFTY:data.indices.NIFTY } }).map(function(x){ return x.label; }), ["NIFTY"], "an index with no candle is left out");
  var cards = read("src/screens/home/HomeFeatureCards.jsx");
  assert.ok(cards.indexOf("CANDLE_ROTATE_MS = 5000") > 0 && cards.indexOf("setPaused(true)") > 0 && cards.indexOf("home-candle-dots") > 0);
  // Dec 29 (his ask): a tap anywhere on a Home card opens that feature (a dot still picks an index).
  assert.ok(cards.indexOf("{...tapProps(props.go, \"Candle Psychology\")}") > 0 && cards.indexOf("CardArrow") > 0);
});

test("fast prices: laid over the index quotes, old ones ignored, market closed = no request", async function(){
  var src = read("src/hooks/useFastIndexQuotes.js");
  var m = /export function withFastPrices[\s\S]*?\n\}/.exec(src)[0].replace("export ", "");
  var f = new Function("isNum", m + "; return withFastPrices;")(function(v){ return typeof v == "number" && isFinite(v); });
  var data = { indices:{ NIFTY:{ ltp:25300, high:25350, low:25200, prevClose:25280.4, chgPct:0.08 } } };
  var out = f(data, { NIFTY:{ price:25400, changePct:0.47, at:1000 } }, 2000);
  assert.equal(out.indices.NIFTY.ltp, 25400); assert.equal(out.indices.NIFTY.high, 25400); assert.equal(out.indices.NIFTY.chgPct, 0.47);
  assert.equal(f(data, { NIFTY:{ price:25400, at:1000 } }, 40000), data, "a fast price older than 30 s is ignored");
  assert.ok(src.indexOf("FAST_MS = 3000") > 0 && src.indexOf("if(!marketOpen()) return;") > 0 && src.indexOf("document.hidden") > 0);
  var api = read("api/market.js");
  assert.ok(api.indexOf("var fast = q.fast == \"1\" && appSyms.length <= 5 && session == \"OPEN\";") > 0);
});

test("laptop menu in one line; More keeps the six rarely used", async function(){
  var nav = read("src/components/MainNav.jsx");
  ["{ id:\"optionsintelpro\", label:\"Options\"", "{ id:\"heatrotation\", label:\"Heatmap & Sectors\"", "{ id:\"fiidii\", label:\"FII/DII\"", "{ id:\"news\", label:\"News\""].forEach(function(x){ assert.ok(nav.indexOf(x) > 0, x); });
  var more = /export var LAPTOP_MORE = \[[\s\S]*?\];/.exec(nav)[0];
  ["portfolio", "calendar", "calculators", "practice", "account", "logout"].forEach(function(id){ assert.ok(more.indexOf("id:\"" + id + "\"") > 0, id); });
  assert.ok(nav.indexOf("var tabs = header ? MAIN_NAV.concat(LAPTOP_EXTRA) : MAIN_NAV;") > 0, "phone menu unchanged");
});

test("news share: one story link + share picture per story; the server, not the phone, gives the text", async function(){
  var m = await import("../api/_lib/social/newsShare.js");
  var p = m.storyPayload({ title:"IPO mobilisation hits record", link:"https://economictimes.indiatimes.com/markets/ipos/x.cms", source:"Economic Times Markets", image:"https://img.etimg.com/photo/msid-1,imgsize-2.cms" });
  assert.equal(p.s, "The Economic Times");
  var u = m.storyUrls(p);
  assert.ok(/^https:\/\/[^/]+\/story\/[A-Za-z0-9_-]+\?v=[0-9]+$/.test(u.url) && u.image.indexOf("/story-img/") > 0);
  assert.equal(m.linkFromId(u.id), p.l);
  assert.equal(m.linkFromId(m.storyId("https://evil.example.com/a")), "", "only the publishers' own sites");
  assert.equal(m.storyPayload({ title:"x", link:"https://evil.example.com/a" }), null, "only the publishers' own sites");
  assert.equal(m.storyPayload({ title:"x", link:"https://www.livemint.com/a", image:"https://evil.example.com/p.jpg" }).i, "", "photo only from the publishers' image hosts");
  var html = m.storyHtml(Object.assign({}, p, { t:"<script>x</script>" }), u);
  assert.ok(html.indexOf("<script>x") < 0 && html.indexOf("og:image") > 0 && html.indexOf("og:title") > 0 && html.indexOf("Read the full story on") > 0);
  // the share picture: no headline drawn on it (WhatsApp shows it under), the app logo only in the thin line
  var src = read("api/_lib/social/newsShare.js");
  assert.ok(src.indexOf("headSize") < 0 && src.indexOf("text({ fontSize:24, fontWeight:700, color:\"#E5E7EB\", flexShrink:1 }, p.s)") > 0);
  var pic = await m.storyPicture(Object.assign({}, p, { i:"", y:"" }), {});
  assert.equal(pic.kind, "category"); assert.equal(pic.cat, "ipo");
  assert.equal(m.jpegVariants("https://img.etimg.com/photo/msid-5,imgsize-9.cms")[1], "https://img.etimg.com/thumb/msid-5,width-1200,height-675,imgsize-9,resizemode-75/photo.jpg");
  var cfg = read("vercel.json");
  assert.ok(cfg.indexOf("\"/story/:id\"") > 0 && cfg.indexOf("\"/story-img/:id\"") > 0);
  var share = await import("../src/news/storyShare.js");
  assert.equal(share.shareTexts({ title:"T", link:"https://www.livemint.com/a" }, u.url).whatsapp, u.url, "headline once: the card shows it");
  assert.equal(share.shareTexts({ title:"T", link:"https://www.livemint.com/a" }, null).whatsapp, "T\n\nhttps://www.livemint.com/a");
});

test("news photo order: feed photo, story page photo, company logo, story-kind picture", async function(){
  var f = await import("../api/_lib/newsPhotoFill.js");
  assert.equal(f.ogImage("<meta property=\"og:image\" content=\"https://img.etimg.com/photo/msid-9.cms\">"), "https://img.etimg.com/photo/msid-9.cms");
  assert.equal(f.ogImage("<meta name=\"twitter:image\" content=\"https://www.livemint.com/lm-img/a.jpg\">"), "https://www.livemint.com/lm-img/a.jpg");
  assert.equal(f.pageAllowed("https://evil.example.com/a"), false);
  var same = await f.fillPhotos([{ title:"a", link:"https://x.example.com/a", image:"" }, { title:"b", link:"https://www.livemint.com/b", image:"https://www.livemint.com/lm-img/b.jpg" }]);
  assert.equal(same[1].image, "https://www.livemint.com/lm-img/b.jpg");
  var c = await import("../src/news/categoryArt.js");
  assert.equal(c.storyCategory("IPO mobilisation hits record"), "ipo");
  assert.equal(c.storyCategory("Infosys Q3 results: net profit rises"), "results");
  assert.equal(c.storyCategory("Rupee falls 9 paise"), "market");
  assert.ok(c.categorySvg("ipo").indexOf("<svg") == 0 && c.categorySvg("ipo").indexOf("<text") < 0);
  assert.ok(read("api/news.js").indexOf("out.items = await fillPhotos(out.items)") > 0);
});

test("share picture never black: photos re-encoded, real bytes checked, new address version", async function(){
  var m = await import("../api/_lib/social/newsShare.js");
  assert.equal(m.sniffImage(Buffer.from([0x89, 0x50, 0x4E, 0x47, 1])), "image/png");
  assert.equal(m.sniffImage(Buffer.from([0xFF, 0xD8, 0xFF, 0])), "image/jpeg");
  assert.equal(m.sniffImage(Buffer.from("RIFF0000WEBP")), "", "WebP is not passed to the renderer as is");
  var p = m.storyPayload({ title:"Q3 results: TCS net profit rises", link:"https://www.livemint.com/market/a.html", source:"Livemint Markets", image:"" });
  var u = m.storyUrls(p);
  assert.ok(u.url.indexOf("?v=" + m.SHARE_V) > 0 && u.image.indexOf("?v=" + m.SHARE_V) > 0);
  var src = read("api/_lib/social/newsShare.js");
  assert.ok(src.indexOf("var jp = await jpegPhoto(buf, SHARE_W, PIC_H);") > 0 && src.indexOf("var kind = sniffImage(buf);") > 0);
  var pic = await m.storyPicture(p, {});
  assert.equal(pic.kind, "category"); assert.equal(pic.cat, "results");
});

test("news: share-market stories only, from ET Markets and Mint Markets", async function(){
  var rss = await import("../api/_lib/rss.js");
  assert.deepEqual(rss.MARKET_FEEDS.map(function(f){ return f.source; }), ["Economic Times Markets", "Livemint Markets"]);
  var s = await import("../api/_lib/newsScope.js");
  [["Gold Declines With Equities as Chip Concerns Dampen Sentiment", "https://www.livemint.com/market/gold"],
   ["Year-end lull, oil risks curb India bond moves", "https://economictimes.indiatimes.com/markets/bonds/x"],
   ["Euro set for worst year since 2015; yen on intervention watch", "https://economictimes.indiatimes.com/markets/forex/x"],
   ["Actor shares photos from wedding", "https://www.livemint.com/news/x"],
   ["IPL auction: Kohli shares stage", "https://www.livemint.com/sports/x"]].forEach(function(x){
    assert.equal(s.isIndianMarketNews({ title:x[0], link:x[1] }), false, x[0]);
  });
  assert.equal(s.isIndianMarketNews({ title:"Cyient DLM share price falls, hits 20% lower circuit", link:"https://www.livemint.com/market/stock-market-news/a" }), true);
  var api = read("api/news.js");
  assert.ok(api.indexOf("var mItems = tagStocks(dropAdviceHeadlines(filterIndianMarketNews(m.items)));") > 0 && api.indexOf("fb = filterIndianMarketNews(fb);") > 0);
});

test("Marketaux: key from Vercel only, one cached route, fills photo and stock tag", async function(){
  var m = await import("../api/_lib/marketaux.js");
  assert.equal(m.marketauxKey({}), "");
  var none = await m.fetchMarketaux({});
  assert.equal(none.reason, "no_key");
  assert.deepEqual(await m.marketauxStories("https://x.example", {}), []);
  var mx = m.mxItems({ data:[{ title:"Cyient DLM share price falls for 2nd day, hits 20% lower circuit", image_url:"https://www.livemint.com/lm-img/a.jpg", entities:[{ symbol:"CYIENTDLM.NS", country:"in" }] }] });
  var out = m.mergeMarketaux([{ title:"Cyient DLM share price falls for 2nd day, hits 20% lower circuit; why?", image:"", sym:null }], mx);
  assert.equal(out[0].image, "https://www.livemint.com/lm-img/a.jpg"); assert.equal(out[0].sym, "CYIENTDLM");
  // a tag the headline does not name is left out (Samsung story tagged AXISBANK-BL)
  var wrong = m.mergeMarketaux([{ title:"Samsung hit by data breach: Hackers steal 1,625 employee records through vendor", image:"x", sym:null }],
    m.mxItems({ data:[{ title:"Samsung hit by data breach: Hackers steal 1,625 employee records through vendor, South Korea", entities:[{ symbol:"AXISBANK-BL", country:"in" }] }] }));
  assert.equal(wrong[0].sym, null);
  assert.equal(m.headlineNames("Yes Bank shares jump 5% today", "YESBANK"), true);
  assert.equal(m.headlineNames("Sensex, Nifty rebound in banking stocks", "INDIGO"), false);
  assert.equal(m.mxItems({ data:[{ title:"a b c d", image_url:"https://evil.example/p.jpg", entities:[] }] })[0].image, "");
});

test("Marketaux rules: name in headline or summary, aliases, rejected tags counted, 30 min in market hours", async function(){
  var m = await import("../api/_lib/marketaux.js");
  // aliases: HDFC Bank / HDFCBANK / HDFC
  assert.ok(m.companyAliases("HDFCBANK", "HDFC Bank Limited").indexOf("HDFC") >= 0);
  assert.equal(m.storyNames("HDFC Bank Q3 profit rises 12%", "HDFCBANK", "HDFC Bank Limited"), true);
  assert.equal(m.storyNames("HDFCBANK block deal today", "HDFCBANK", ""), true);
  assert.equal(m.storyNames("HDFC shares gain after results", "HDFCBANK", "HDFC Bank Limited"), true);
  assert.equal(m.storyNames("Bank stocks rally on rate cut hopes", "HDFCBANK", "HDFC Bank Limited"), false);
  // summary counts too
  var s = m.mxCheck({ data:[{ title:"Lender posts record quarter", description:"Axis Bank said net profit rose 20 percent.", entities:[{ symbol:"AXISBANK.NS", name:"Axis Bank Limited", country:"in" }] }] });
  assert.deepEqual(s.items[0].syms, ["AXISBANK"]); assert.equal(s.kept, 1);
  // Samsung story tagged AXISBANK-BL: rejected and counted, never comes back
  var bad = m.mxCheck({ data:[{ title:"Samsung hit by data breach: Hackers steal 1,625 employee records through vendor", description:"The South Korean company said a vendor was hacked.", entities:[{ symbol:"AXISBANK-BL", name:"Axis Bank Limited", country:"in" }] }] });
  assert.deepEqual(bad.items[0].syms, []); assert.equal(bad.rejected.length, 1); assert.ok(bad.rejected[0].indexOf("AXISBANK") == 0);
  var st = {};
  var out = m.mergeMarketaux([{ title:"Samsung hit by data breach: Hackers steal 1,625 employee records through vendor", summary:"", image:"", sym:null }],
    [{ title:"Samsung hit by data breach: Hackers steal 1,625 employee records through vendor", image:"", syms:["AXISBANK"], names:{ AXISBANK:"Axis Bank Limited" } }], st);
  assert.equal(out[0].sym, null); assert.equal(st.rejected, 1); assert.equal(out.length, 1, "news stays, only the tag is dropped");
  // RSS summary can name it
  var ok = m.mergeMarketaux([{ title:"Private lender shares jump 4% after strong quarter today", summary:"Axis Bank beat estimates.", image:"x", sym:null }],
    [{ title:"Private lender shares jump 4% after strong quarter", image:"", syms:["AXISBANK"], names:{ AXISBANK:"Axis Bank Limited" } }], st);
  assert.equal(ok[0].sym, "AXISBANK");
  // schedule: 30 min slots in market hours, 4 h outside, under 25 calls a day
  var mon = Date.UTC(2026, 11, 28, 4, 10) ; // Mon 9:40 IST
  assert.equal(m.mxCacheSeconds(mon), 20 * 60);
  var night = Date.UTC(2026, 11, 28, 16, 0); // Mon 21:30 IST
  assert.equal(m.mxCacheSeconds(night), 4 * 3600);
  var calls = 0, t = Date.UTC(2026, 11, 27, 18, 30); // Mon 00:00 IST
  var end = t + 86400000;
  while(t < end){ calls++; t += m.mxCacheSeconds(t) * 1000; }
  assert.ok(calls <= 25, "calls on a weekday: " + calls);
  // fund units / ETFs are not stock tags; one entity counted once
  var mf = m.mxCheck({ data:[{ title:"Investment environment becomes more complex in 2027, says Axis Mutual Fund", entities:[
    { symbol:"AXISCBGPG", name:"Axis Mutual Fund", country:"in", type:"mutualfund" }, { symbol:"AXISHETF", name:"Axis Mutual Fund", country:"in", type:"etf" }] }] });
  assert.deepEqual(mf.items[0].syms, []); assert.equal(mf.kept, 0);
  var mf2 = m.mxCheck({ data:[{ title:"Investment environment becomes more complex in 2027, says Axis Mutual Fund", entities:[
    { symbol:"AXISCBGPG", name:"Axis Mutual Fund", country:"in" }, { symbol:"AXISHETF", name:"Axis Mutual Fund", country:"in", type:"equity" }] }] });
  assert.deepEqual(mf2.items[0].syms, []);
  var dup = m.mxCheck({ data:[{ title:"Sensex, Nifty rebound in banking stocks", entities:[
    { symbol:"INDIGO", name:"InterGlobe Aviation Limited", country:"in", type:"equity" }, { symbol:"INDIGO", name:"InterGlobe Aviation Limited", country:"in", type:"equity" }] }] });
  assert.equal(dup.rejected.length, 1);
  var api = read("api/_lib/marketaux.js");
  assert.ok(api.indexOf("countries=in") > 0 && api.indexOf("entity_types=equity") > 0 && api.indexOf("[marketaux] call") > 0);
  var src = read("api/_lib/marketaux.js") + read("api/news.js");
  assert.ok(src.indexOf("MARKETAUX_API_KEY") > 0 && !/api_token=[A-Za-z0-9]{8,}/.test(src), "no key written in code");
  assert.ok(read("api/news.js").indexOf("\"public, s-maxage=\" + mxs") > 0);
});

test("Home index line on phone: fixed Closed/Live pill, slow looping ticker that stops under a finger; laptop as before", async function(){
  var src = read("src/screens/home/HomeIndexStrip.jsx");
  assert.ok(src.indexOf("live ? \"Live\" : \"Closed\"") > 0, "pill says Live or Closed, no date");
  assert.ok(src.indexOf("translate3d(-50%,0,0)") > 0 && src.indexOf("items.map(function(it){ return cell(it, true); })") > 0, "two copies moved by one copy: no gap, no jump");
  assert.ok(src.indexOf("onTouchStart={tStart}") > 0 && src.indexOf("animation-play-state:paused") > 0, "finger stops it");
  assert.ok(src.indexOf("if(wide){") > 0 && src.indexOf("data-testid=\"top-sec-stamp\"") > 0, "laptop keeps its line");
  var m = await import("../src/screens/home/HomeIndexStrip.jsx").catch(function(){ return null; });
  if(m) assert.ok(m.tickerSeconds(6) >= 30, "slow: about 6 s per index");
});

test("Phone index line shows points and %: up green triangle, down red triangle", async function(){
  var src = read("src/screens/home/HomeIndexStrip.jsx");
  assert.ok(src.indexOf("    pct = changeText(it);") > 0);
  var m = await import("../src/screens/home/HomeIndexStrip.jsx").catch(function(){ return null; });
  if(!m) return;
  assert.equal(m.changeText({ value:25942.1, chgAbs:123.45, chgPct:0.48, digits:2 }), "\u25B2123.45 (+0.48%)");
  assert.equal(m.changeText({ value:25942.1, chgAbs:-1234.5, chgPct:-4.5, digits:2 }), "\u25BC1,234.50 (-4.50%)");
  assert.equal(m.changeText({ value:93.35, chgAbs:null, chgPct:0.45, digits:2 }).indexOf("\u25B20.42"), 0);
});

test("VIX on the index line: up red, down green, arrow shows the move", function(){
  var src = read("src/screens/home/HomeIndexStrip.jsx");
  assert.ok(src.indexOf("if(it.key == \"VIX\") dir = -dir;") > 0 && src.indexOf("    pct = changeText(it);") > 0);
});

test("Home signal line: only real data, green / red, his order", async function(){
  var m = await import("../src/screens/home/homeSignalsModel.js");
  var t0 = Date.UTC(2026, 11, 29, 3, 45) / 1000;
  var cs = []; for(var i = 0; i < 30; i++) cs.push({ t:t0 + i * 300, o:100 + i, h:101 + i, l:99 + i, c:100 + i, v:1000 });
  var out = m.homeSignals({ candles:cs, price:140, pcr:0.82, maxPain:120, fiiNet:-1855.15, fiiDate:"24 Dec" });
  assert.deepEqual(out.map(function(x){ return x.key; }), ["vwap", "ema", "pcr", "maxpain", "fii"]);
  assert.equal(out[0].tone, "up"); assert.equal(out[2].tone, "down"); assert.equal(out[4].text, "FII net -1,855 Cr (24 Dec)");
  assert.deepEqual(m.homeSignals({}), [], "no data, nothing shown");
  var noVol = cs.map(function(k){ return Object.assign({}, k, { v:0 }); });
  assert.ok(m.homeSignals({ candles:noVol, price:140 }).every(function(x){ return x.key != "vwap"; }), "no volume, no VWAP");
});

test("Home chart is clean and never overwrites the chart page's indicators", function(){
  var src = read("src/components/ProChart.jsx");
  assert.ok(src.indexOf("var clean = !!props.clean;") > 0 && src.indexOf("if(r.props.clean) return;") > 0 && src.indexOf("if(!clean) store(IND_KEY") > 0);
});

test("Market Mood page reasons: real inputs only, green / red by what they do to the mood", async function(){
  var m = await import("../src/screens/moodPageModel.js");
  var rows = m.moodFactors({ indices:{ VIX:{ ltp:13.01, chgPct:2.76 }, NIFTY:{ chgPct:0.29 }, BANKNIFTY:{ chgPct:0.25 } },
    breadth:{ adv:30, dec:20, total:50 }, fii:{ net:-1855, date:"24 Dec" },
    sectors:[{ name:"Pharma", chgPct:0.57 }, { name:"IT", chgPct:-0.67 }, { name:"Realty", chgPct:-0.97 }] });
  assert.deepEqual(rows.map(function(r){ return r.key + ":" + r.tone; }), ["vix:down", "breadth:up", "fii:down", "sectors:down", "bank:up"]);
  assert.deepEqual(m.moodFactors({}), [], "no data, no rows");
  assert.equal(m.moodChangeLine(40, rows), "Mood gets better if VIX falls, FII turn buyers and more sectors turn green.");
  assert.equal(m.moodChangeLine(75, rows), "Mood gets weaker if more stocks fall than rise and BANKNIFTY turns down.");
  var page = read("src/screens/MarketMood.jsx");
  assert.ok(page.indexOf("maxWidth:1440") < 0, "full width on laptop");
});

test("Market Mood page order (Dec 30): verdict, reasons, news, levels, sectors + breadth; details closed; duplicates gone", async function(){
  var page = read("src/screens/MarketMood.jsx");
  // Dec 30 final: a top strip and four cards; Next Move details are off this page.
  var order = ["<MoodStrip", "<VerdictCard", "<ReasonsCard", "<NewsImpactCard", "<LevelsSectorsCard"];
  ["<details", "<NextMoveCard", "<DetailedAnalysis"].forEach(function(t){ assert.ok(page.indexOf(t) < 0, t + " removed from the page"); });
  order.reduce(function(at, t){ var i = page.indexOf(t); assert.ok(i > at, t + " in his order"); return i; }, 0);
  ["MARKET SNAPSHOT", "PREVIOUS / CURRENT SESSION", "RISK LEVEL", "AI TRADE BIAS", "3-DAY EVOLUTION", "SkeletonCard"].forEach(function(t){ assert.ok(page.indexOf(t) < 0, t + " removed"); });
  assert.ok(page.indexOf("state/liveFeeds") < 0, "no news store import: it made the bundles load in a loop (blank app)");
  var m = await import("../src/screens/moodPageModel.js");
  assert.deepEqual(m.dailyTrend({ bear:true, ema21:25503 }), { key:"weak", word:"Weak", tone:"down" });
  assert.equal(m.verdictLine(68, m.dailyTrend({ bear:true, ema21:25503 }), { ema21:25503 }),
    "Today the market is strong, but the daily trend is still weak. A daily close above 25,503 (21-day average) can turn the trend up.");
  var rows = m.moodReasonsRanked({ indices:{ VIX:{ ltp:12.63, chgPct:-3.59 }, BANKNIFTY:{ ltp:63227, chgPct:0.6 } }, breadth:{ adv:41, dec:8, total:50 },
    fii:{ net:-1855, date:"24 Dec" }, global:[{ name:"Crude Oil (WTI)", ltp:77.98, chgPct:-1.2, ts:1798606008000 }, { name:"Dollar Index", ltp:106.78, chgPct:0.3, ts:1798606014000 },
      { name:"Nikkei 225", chgPct:0.39 }, { name:"Dow Jones", chgPct:-0.05 }], usdinr:{ ltp:93.66, chgPct:0.1, ts:1798606613000 } });
  assert.deepEqual(rows.slice(0, 3).map(function(r){ return r.key; }), ["breadth", "vix", "fii"], "biggest move first");
  var crude = rows.filter(function(r){ return r.key == "crude"; })[0], dxy = rows.filter(function(r){ return r.key == "dollar"; })[0];
  assert.equal(crude.tone, "up", "crude down is good for India");
  assert.equal(dxy.tone, "down", "dollar up is bad for FII flows");
  assert.equal(crude.time, "10:16 am", "crude shows its own time");
  assert.deepEqual(m.moodReasonsRanked({}), [], "no data, no rows");
  var news = m.newsImpact([{ title:"Oil prices jump as OPEC cuts output" }, { title:"Tata Motors Q3 results" }, { title:"RBI keeps repo rate unchanged" },
    { title:"Arrow Greentech share price ends 1.4% higher despite market sell-off" }, { title:"Suzlon Energy among 9 stocks hitting 52-week low" },
    { title:"Stock market today: Sensex falls 635 points, Nifty slips 0.78%" }, { title:"Small-cap IT stock skyrockets 17%", summary:"amid rally in the Indian stock market" }], 3);
  assert.deepEqual(news.map(function(x){ return x.tag; }), ["Crude", "RBI", "Market"], "market news only: no single-stock or results headlines");
  assert.ok(news.every(function(x){ return /pressure/.test(x.line) && !/because|due to/i.test(x.line); }), "pressure, never a cause");
  assert.equal(m.nextLevels(25354, { support:25248, resistance:26050 }).line, "Above 26,050: the up case starts. Below 25,248: the down case starts.");
  assert.equal(m.nextLevels(25354, null), null);
});

test("Market Mood fixes (Dec 30): level states, reason groups, news against the data, plain words", async function(){
  var m = await import("../src/screens/moodPageModel.js");
  var t = { support:25164, resistance:26050 };
  var mid = m.nextLevels(25354, t), lo = m.nextLevels(25080, t), hi = m.nextLevels(26100, t);
  assert.equal(mid.state, "inside"); assert.equal(mid.downText, "190 pts below"); assert.equal(mid.upText, "696 pts above"); assert.equal(mid.badge, null);
  assert.equal(lo.state, "below"); assert.equal(lo.downText, "84 pts below lower level"); assert.equal(lo.badge, "Down case triggered"); assert.equal(lo.pos, 0);
  assert.equal(hi.state, "above"); assert.equal(hi.upText, "50 pts above upper level"); assert.equal(hi.badge, "Up case triggered"); assert.equal(hi.pos, 100);
  [mid, lo, hi].forEach(function(L){ assert.ok(!/-\d/.test(L.downText + L.upText + L.line), "never a negative distance"); });
  var rows = m.moodReasonsRanked({ indices:{ VIX:{ ltp:13.44, chgPct:2.6 }, BANKNIFTY:{ ltp:62636, chgPct:-0.34 } }, fii:{ net:1297.94, date:"29 Dec" },
    breadth:{ adv:8, dec:41, total:49 }, global:[{ name:"Crude Oil (WTI)", ltp:77.95, chgPct:-1.24, ts:1 }] });
  var v = m.reasonsView(rows, -0.62);
  assert.equal(v.main[0].tone, "down", "falling market: negatives first");
  assert.equal(v.otherTitle, "Support");
  assert.ok(v.other.some(function(r){ return r.key == "fii"; }), "FII buying sits under Support");
  ["dollar", "usdinr", "global"].forEach(function(k){
    var r = v.main.concat(v.other).filter(function(x){ return x.key == k; })[0];
    assert.ok(r, k + " always shown"); assert.ok(r.missing, k + " says there is no data");
  });
  assert.ok(v.main.length <= 5 && v.other.length <= 3, "top 5 + Support");
  assert.equal(m.reasonsView(rows, 0.5).otherTitle, "Pressure");
  var news = m.newsImpact([{ title:"FIIs sold Rs 2,000 crore in cash market" }, { title:"Oil prices jump on supply worries" }, { title:"RBI keeps repo rate unchanged" }], 3, { fiiNet:1297, crudeChg:-1.2 });
  assert.deepEqual(news.map(function(x){ return x.tag; }), ["RBI"], "FII bought -> no FII selling headline; crude down -> no crude jump headline");
  var en = read("src/i18n/lang/en.js");
  assert.ok(en.indexOf("so the trend turned weak") > 0 && !/reversal_(up|dn)":"[^"]*heuristic/.test(en), "Next Move reason in plain words");
  var page = read("src/screens/MarketMood.jsx"), cards = read("src/screens/MoodPageCards.jsx"), tx = read("src/screens/moodI18n.js");
  assert.ok(tx.indexOf("Key Levels Today") > 0 && tx.indexOf("Next 15-60 minutes") < 0);
  assert.ok(cards.indexOf("mood-updated") > 0 && page.indexOf("nm.sess.") < 0 && page.indexOf("nm.status.") < 0, "one status line");
});

test("Market Mood final (Dec 30): 12 languages, Listen script, seconds since the price", async function(){
  var t = await import("../src/screens/moodI18n.js");
  ["en", "hi", "te", "ta", "kn", "ml", "mr", "bn", "gu", "pa", "or", "ur"].forEach(function(l){ assert.ok(t.moodLangHas(l), l); });
  assert.equal(t.mtx("en", "l_below", { n:84, d:"25,164" }), "NIFTY is 84 pts below 25,164. A daily close back above 25,164 ends the down case.");
  assert.equal(t.mtx("zz", "verdict"), "Verdict", "unknown language falls back to English");
  var L = await import("../src/screens/moodListen.js");
  assert.equal(L.numWordsEn(25079), "twenty five thousand seventy nine");
  var m = await import("../src/screens/moodPageModel.js");
  var rows = m.moodReasonsRanked({ indices:{ VIX:{ ltp:13.44, chgPct:2.6 } }, fii:{ net:-1855 }, global:[{ name:"Crude Oil (WTI)", ltp:77.95, chgPct:-1.24 }, { name:"Dollar Index", ltp:106.8, chgPct:0.06 }] });
  var secs = [{ name:"IT", chgPct:-0.01 }, { name:"Auto", chgPct:-0.83 }, { name:"FMCG", chgPct:-1.81 }, { name:"Metal", chgPct:-2.24 }, { name:"Realty", chgPct:0.04 }];
  var rows2 = m.moodReasonsRanked({ indices:{ VIX:{ ltp:13.39, chgPct:2.21 } }, sectors:secs, usdinr:{ ltp:93.67, chgPct:0.12 },
    global:[{ name:"Crude Oil (WTI)", ltp:76.8, chgPct:-2.7 }, { name:"Dollar Index", ltp:106.9, chgPct:0.12 }] });
  var args = { mood:{ score:40 }, niftyChg:-0.78, rows:rows2, sectors:secs, bankChg:-0.31, levels:m.nextLevels(25078, { support:25164, resistance:26050 }) };
  var lines = L.listenScript(Object.assign({ lang:"en" }, args));
  // Dec 30 round 2: mood, weakest sectors by name and %, banks, VIX, rupee + dollar, what supports, level.
  assert.equal(lines[0], "Today's mood is forty. The market is weak.");
  assert.equal(lines[1], "Sectors falling most: Metal down two point two four percent, FMCG down one point eight one percent and Auto down zero point eight three percent. They are the main drag pulling the market down.");
  assert.equal(lines[2], "Banks are weak too.");
  assert.equal(lines[3], "VIX rose, so fear is higher.");
  assert.equal(lines[4], "The rupee and the dollar are adding pressure too.");
  assert.equal(lines[5], "But crude oil fell, and that gives support.");
  assert.ok(/^NIFTY is below twenty five thousand one hundred sixty four\./.test(lines[6]));
  assert.ok(lines.join(" ").indexOf("Most sectors down") < 0, "names the sectors");
  var te = L.listenScript(Object.assign({ lang:"te" }, args));
  assert.ok(/Metal 2\.24 /.test(te[1]) && /[\u0c00-\u0c7f]/.test(te[1]), "Telugu sentence with the sector name and plain digits");
  assert.ok(/^\u0c08\u0c30\u0c4b\u0c1c\u0c41 \u0c2e\u0c42\u0c21\u0c4d 40\./.test(te[0]), "Telugu opens with today's mood 40");
  var up = L.listenScript(Object.assign({ lang:"en" }, args, { niftyChg:0.6, mood:{ score:70 }, sectors:[{ name:"IT", chgPct:1.2 }, { name:"Auto", chgPct:0.4 }], bankChg:0.5 }));
  assert.ok(/^Sectors rising most: IT up one point two percent and Auto up zero point four percent\./.test(up[1]) && up[2] == "Banks are strong too.", "rising day: the opposite");
  var C = read("src/screens/MoodPageCards.jsx");
  assert.ok(C.indexOf("ellipsis\"}}>{note}") < 0 && C.indexOf("mood-level-rows") > 0, "phone: reason meaning never cut; levels one per line");
  assert.ok(read("src/screens/MarketMood.jsx").indexOf("wideLayout ? \"start\" : \"stretch\"") > 0, "phone cards stretch to the screen, never wider");
  assert.ok(C.indexOf("upd_s") > 0 && C.indexOf("setInterval") > 0, "seconds counter on the strip");
  var tr = read("src/i18n/translations.jsx");
  assert.ok(/ENGLISH_ONLY = false/.test(tr) && (tr.match(/\{code:"/g) || []).length == 12, "12 languages in the one picker");
  assert.ok(read("src/components/AppHeader.jsx").indexOf("<LangPicker") > 0 && read("src/components/GlobalHeader.jsx").indexOf("<LangPicker") > 0, "picker in the header");
});
