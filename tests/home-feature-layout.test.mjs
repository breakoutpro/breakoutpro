// Dec 28 (his ask): Home redesign around our own features (layout only).
// Rules: no backtick, no triple-equals, ASCII only.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { candleShape, niftyCandle } from "../src/screens/home/homeCandleModel.js";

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

test("index strip: his six, in his order, GIFT NIFTY never invented", async function(){
  var src = read("src/screens/home/HomeIndexStrip.jsx");
  assert.ok(src.indexOf("[\"NIFTY\", \"SENSEX\", \"BANKNIFTY\", \"VIX\", \"USDINR\", \"GIFT\"]") > 0);
  assert.ok(src.indexOf("\"No feed\"") > 0 && src.indexOf("overflowX:\"auto\"") > 0 && src.indexOf("bp_open_index") > 0);
});

test("laptop Home: 3 columns + news line, fills the screen; phone: Mood, Range, Breakouts first", function(){
  var hub = read("src/screens/home/HomeHub.jsx");
  assert.ok(hub.indexOf("[[card.mood, card.expiry], [card.range, card.candle], [card.brk, card.movers]]") > 0);
  assert.ok(hub.indexOf("<HomeNewsLine setTab={goTab} wide={true}/>") > 0);
  assert.ok(hub.indexOf("[card.mood, card.range, card.brk, card.candle, card.expiry, card.movers]") > 0);
  assert.ok(hub.indexOf("rows={wide ? 6 : 3}") > 0, "phone: Breakouts top 3");
  assert.ok(read("src/screens/home/HomeNewsLine.jsx").indexOf("HOME_LINE_NEWS = 3") > 0);
  assert.ok(read("src/screens/home/ProHomeTerminal.jsx").indexOf("PC_CHROME_PX = 138") > 0);
  var cards = read("src/screens/home/HomeFeatureCards.jsx");
  assert.ok(cards.indexOf("b.kind == \"up\" ? \"Breakout\" : \"Breakdown\"") > 0, "a breakdown is never called a breakout");
});
