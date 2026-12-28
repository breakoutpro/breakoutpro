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

test("index strip: his six, in his order; GIFT NIFTY left out with no value; expiry badges", async function(){
  var src = read("src/screens/home/HomeIndexStrip.jsx");
  assert.ok(src.indexOf("[\"NIFTY\", \"SENSEX\", \"BANKNIFTY\", \"VIX\", \"USDINR\", \"GIFT\"]") > 0);
  assert.ok(src.indexOf("x.key != \"GIFT\" || x.value != null") > 0, "no GIFT NIFTY without a value");
  assert.ok(src.indexOf("\"No feed\"") < 0 && src.indexOf("Data not available") < 0 || src.indexOf("(no \"No feed\", no \"Data not available\")") > 0);
  assert.ok(src.indexOf("overflowX:\"auto\"") > 0 && src.indexOf("bp_open_index") > 0 && src.indexOf("expiryBadge(") > 0);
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

test("laptop Home: Mood + Candle | Range + Breakouts | News (5); phone: Mood, Range, Breakouts, Candle, News (3)", function(){
  var hub = read("src/screens/home/HomeHub.jsx");
  assert.ok(hub.indexOf("var cols = [[card.mood, card.candle], [card.range, card.brk],") > 0 && hub.indexOf("[grow(<HomeNewsLine key=\"news\"") > 0);
  assert.ok(hub.indexOf("{[card.mood, card.range, card.brk, card.candle]}") > 0 && hub.indexOf("<HomeNewsLine setTab={goTab} onStock={openStock} wide={false}/>") > 0);
  assert.ok(hub.indexOf("rows={wide ? 5 : 3}") > 0, "Breakouts: laptop top 5, phone top 3");
  assert.ok(hub.indexOf("ExpiryCard") < 0 && hub.indexOf("MoversCard") < 0, "no Expiry card on Home (badge in the strip)");
  var news = read("src/screens/home/HomeNewsLine.jsx");
  assert.ok(news.indexOf("HOME_NEWS_PC = 5") > 0 && news.indexOf("HOME_NEWS_PHONE = 3") > 0 && news.indexOf("openStory(n.link)") > 0 && news.indexOf("home-news-new") > 0);
  var cards = read("src/screens/home/HomeFeatureCards.jsx");
  assert.ok(cards.indexOf("b.kind == \"up\" ? \"Breakout\" : \"Breakdown\"") > 0, "a breakdown is never called a breakout");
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
