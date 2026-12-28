// Dec 23: Investing.com-style news cards (photo, stock logo badge with live % change).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parseRss, itemImage, cleanImageUrl } from "../api/_lib/rss.js";
import { headlineStock, tagStocks } from "../api/_lib/newsStock.js";
import { logoUrl, logoDomain, logoInitials, pngWidth, LOGO_DOMAINS } from "../src/utils/stockLogos.js";
import { NEWS_KEYS } from "../api/_lib/momentumUniverse.js";
import { parseItems } from "../src/hooks/newsParse.js";

function read(p){ return fs.readFileSync(new URL("../" + p, import.meta.url), "utf8"); }

test("RSS photo comes from enclosure, media:content or the description img, https only", function(){
  var xml = "<rss>" +
    "<item><title>TCS shares fall</title><enclosure type=\"image/jpeg\" url=\"https://img.etimg.com/thumb/msid-1/photo.jpg\"/></item>" +
    "<item><title>Mint story</title><media:content url=\"https://www.livemint.com/lm-img/x.jpg\" medium=\"image\"/></item>" +
    "<item><title>MC story</title><description><![CDATA[<img src='http://images.moneycontrol.com/a.jpg'/> Nifty ended flat]]></description></item>" +
    "<item><title>Escaped</title><description>&lt;img src=&quot;https://images.moneycontrol.com/b.jpg?w=1&amp;h=2&quot; /&gt; Text here</description></item>" +
    "<item><title>No photo</title><description>Plain text</description></item>" +
    "<item><title>Audio</title><enclosure type=\"audio/mpeg\" url=\"https://x.example/a.mp3\"/></item>" +
    "</rss>";
  var items = parseRss(xml, "S", 10);
  assert.equal(items[0].image, "https://img.etimg.com/thumb/msid-1/photo.jpg");
  assert.equal(items[1].image, "https://www.livemint.com/lm-img/x.jpg");
  assert.equal(items[2].image, "https://images.moneycontrol.com/a.jpg", "http moved to https");
  assert.equal(items[2].summary, "Nifty ended flat");
  assert.equal(items[3].image, "https://images.moneycontrol.com/b.jpg?w=1&h=2");
  assert.equal(items[3].summary, "Text here", "escaped img tag is not left in the summary");
  assert.equal(items[4].image, "");
  assert.equal(items[5].image, "", "a non-image enclosure is not a photo");
  assert.equal(cleanImageUrl("javascript:alert(1)"), "");
  assert.equal(cleanImageUrl("https://x.example/1x1.gif"), "");
  assert.equal(itemImage(null), "");
});

test("headline stock: first named company wins, longer name at the same place wins", function(){
  assert.equal(headlineStock("SBI Life Q3 profit rises"), "SBILIFE");
  assert.equal(headlineStock("SBI raises lending rates"), "SBIN");
  assert.equal(headlineStock("TCS, Infosys shares slip"), "TCS");
  assert.equal(headlineStock("Market closes higher on global cues"), null);
  var t = tagStocks([{ title:"Infosys wins deal" }, { title:"Nifty ends flat" }]);
  assert.equal(t[0].sym, "INFY"); assert.equal(t[1].sym, null);
  assert.equal(tagStocks([{ title:"Any line" }], "TCS")[0].sym, "TCS");
});

test("every tagged stock has a logo site; logo helpers", function(){
  Object.keys(NEWS_KEYS).forEach(function(s){ assert.ok(LOGO_DOMAINS[s], "logo site for " + s); });
  assert.equal(logoDomain("tcs"), "tcs.com");
  assert.equal(logoUrl("M&M"), "/api/news?logo=M%26M");
  assert.equal(logoUrl("NOTREAL"), "");
  assert.equal(logoInitials("TCS"), "TCS"); assert.equal(logoInitials("HDFCBANK"), "HDF"); assert.equal(logoInitials("M&M"), "MM");
  var png = new Uint8Array(24); png.set([137, 80, 78, 71], 0); png[19] = 64;
  assert.equal(pngWidth(png), 64); assert.equal(pngWidth(new Uint8Array(30)), null);
});

test("parseItems keeps the photo and the server's stock symbol, never a guessed one", function(){
  var out = parseItems({ ok:true, items:[
    { title:"Nifty rallies", image:"https://a.example/p.jpg", sym:null },
    { title:"TCS results", image:"http://a.example/p.jpg", sym:"TCS" }
  ] });
  assert.equal(out[0].image, "https://a.example/p.jpg"); assert.equal(out[0].sym, null); assert.equal(out[0].stock, null);
  assert.equal(out[1].image, ""); assert.equal(out[1].sym, "TCS");
});

test("news API: logo action and tagging are wired; no new serverless function", function(){
  var s = read("api/news.js");
  assert.ok(s.indexOf("q.logo") > 0 && s.indexOf("sendLogo") > 0 && s.indexOf("tagStocks(") > 0);
  assert.ok(!fs.existsSync(new URL("../api/logo.js", import.meta.url)));
});

test("News screen and Reader use the rich cards; badge opens Range Intelligence", function(){
  var news = read("src/screens/News.jsx"), reader = read("src/components/MarketNewsReader.jsx"), cards = read("src/components/news/NewsCards.jsx"), app = read("src/App.jsx");
  assert.ok(news.indexOf("<TopStoryCard") > 0 && news.indexOf("<NewsListCard") > 0 && news.indexOf("useQuotes(") > 0);
  assert.ok(news.indexOf("minmax(0, 65fr) minmax(300px, 35fr)") > 0, "laptop 65/35 layout kept");
  assert.ok(reader.indexOf("<TopStoryCard") > 0 && reader.indexOf("<NewsListCard") > 0);
  assert.ok(cards.indexOf("onError") > 0 && cards.indexOf("data-kind=\"category\"") > 0, "fallback, never a broken image");
  assert.ok(app.indexOf("bp_open_stock") > 0 && cards.indexOf("bp_open_stock") > 0);
  [news, reader, cards].forEach(function(f){ assert.ok(f.indexOf("===") < 0 && f.indexOf("!==") < 0); });
});

test("logo: the largest icon a company home page declares wins; tiny and svg icons are skipped", async function(){
  var m = await import("../api/news.js");
  var html = "<link rel=\"icon\" href=\"/f16.png\" sizes=\"16x16\"><link rel=\"apple-touch-icon\" href=\"/content/a.png\"><link rel=\"icon\" sizes=\"192x192\" href=\"https://cdn.x.com/i192.png\"><link rel=\"mask-icon\" href=\"/m.svg\">";
  assert.equal(m.declaredIcon(html, "https://www.x.com/"), "https://cdn.x.com/i192.png");
  assert.equal(m.declaredIcon("<link rel=\"apple-touch-icon\" href=\"/content/a.png\">", "https://www.x.com/"), "https://www.x.com/content/a.png");
  assert.equal(m.declaredIcon("<link rel=\"shortcut icon\" href=\"/favicon.ico\">", "https://www.x.com/"), "");
});
