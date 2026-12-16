// Tests for the auto news poster (api/_lib/social/*, api/social/news-poster.js, the cron door).
// No network: nothing is posted, fetch and the store are fakes.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import { matchSymbol, readsAsAdvice, scoreWords, pickStory, slotWindow, moverStory } from "../api/_lib/social/newsPicker.js";
import { newsCaptions, wrapCaptions, telegramCaption, DISCLAIMER_EN } from "../api/_lib/social/captions.js";
import { socialConfig, signPayload, verifyPayload, socialLimits, sendTelegram, sendWebhook } from "../api/_lib/social/publish.js";

var NOW = Date.parse("2026-12-16T06:10:00Z"); // 11:40 AM IST
var SECRET_ENV = { SESSION_SECRET: "test-session-secret-0123456789" };

function inSlot(min){ return new Date(slotWindow(NOW).start + min * 60000).toISOString(); }

test("symbols: longest name wins and look-alikes are left out", function(){
  assert.equal(matchSymbol("SBI Life shares jump after strong quarter").sym, "SBILIFE");
  assert.equal(matchSymbol("SBI raises deposit rates").sym, "SBIN");
  assert.equal(matchSymbol("Reliance Power shares surge 10%"), null);
  assert.equal(matchSymbol("ITC Hotels slumps on weak demand"), null);
  assert.equal(matchSymbol("HDFC Bank and ICICI Bank rally"), null);
});

test("advice-style headlines are never picked", function(){
  assert.ok(readsAsAdvice("Stocks to buy today: 5 picks for big gains"));
  assert.ok(readsAsAdvice("Buy Infosys, target Rs 2,000 says broker"));
  assert.ok(!readsAsAdvice("Infosys wins large deal from European bank"));
});

test("word tone: crash is bad, record high is good", function(){
  assert.equal(scoreWords("Sensex crashes 1,200 points as banks slump").tone, "bad");
  assert.equal(scoreWords("Nifty hits record high as IT stocks surge").tone, "good");
});

test("pickStory takes the strongest story in its own 30-minute slot and skips posted ones", function(){
  var news = [
    { title:"Sensex crashes 1,200 points as banks slump", pubDate:inSlot(5), source:"ET" },
    { title:"Infosys wins large deal", pubDate:inSlot(10), source:"Mint" },
    { title:"Tata Steel plunges after loss widens", pubDate:new Date(slotWindow(NOW).start - 3600000).toISOString(), source:"ET" }
  ];
  var quotes = { SENSEX:{ price:80000, changePct:-1.6 } };
  var w = slotWindow(NOW);
  var r = pickStory({ now:NOW, news:news, quotes:quotes, windowStart:w.start, windowEnd:w.end });
  assert.ok(r.story);
  assert.equal(r.story.sym, "SENSEX");
  assert.equal(r.story.tone, "bad");
  assert.equal(r.story.priority, "high");
  var posted = {}; posted[r.story.id] = true;
  var again = pickStory({ now:NOW, news:news, quotes:quotes, windowStart:w.start, windowEnd:w.end, posted:posted });
  assert.ok(!again.story || again.story.id != r.story.id);
});

test("mover headline is built only from the quote, no advice words", function(){
  var m = moverStory("TCS", { price:3500, changePct:4.2 }, NOW);
  assert.ok(m);
  assert.equal(m.tone, "good");
  assert.ok(!readsAsAdvice(m.headline));
  assert.equal(moverStory("TCS", { price:3500, changePct:1.1 }, NOW), null);
});

test("captions carry the disclaimer, Telugu text and hashtags, and Telegram fits 1024", function(){
  var story = { id:"x", type:"news", tone:"bad", headline:"Sensex crashes 1,200 points as banks slump", sym:"SENSEX", name:"Sensex", symKind:"index", source:"ET" };
  var c = newsCaptions(story, { ltp:80000, changePct:-1.6, source:"Dhan" });
  assert.ok(c.en.indexOf(DISCLAIMER_EN) >= 0);
  assert.ok(/[\u0c00-\u0c7f]/.test(c.te));
  assert.ok(c.tags.indexOf("#Nifty50") >= 0 && c.tags.indexOf("#BreakoutPro") >= 0);
  assert.ok(c.short.length <= 280);
  assert.ok(telegramCaption(c).length <= 1024);
  assert.ok(!/\b(buy|sell|target)\b/i.test(c.en));
  var wc = wrapCaptions({ indices:[{ sym:"NIFTY", price:24000, changePct:0.5 }], gainers:[], losers:[] });
  assert.ok(wc.en.indexOf(DISCLAIMER_EN) >= 0);
});

test("posting is off by default and needs AUTO_POST_ENABLED=true", function(){
  assert.equal(socialConfig({}).autoEnabled, false);
  assert.equal(socialConfig({ AUTO_POST_ENABLED:"yes" }).autoEnabled, false);
  assert.equal(socialConfig({ AUTO_POST_ENABLED:"true" }).autoEnabled, true);
  assert.equal(socialConfig({ SOCIAL_WEBHOOK_URL:"http://insecure.example" }).webhook, false);
});

test("signed poster links refuse changed content", function(){
  var p = { k:"news", s:{ headline:"A", tone:"good", sym:"TCS" }, t:NOW };
  var s = signPayload(p, SECRET_ENV);
  assert.deepEqual(verifyPayload(s.d, s.sig, SECRET_ENV), p);
  var other = Buffer.from(JSON.stringify({ k:"news", s:{ headline:"Fake", tone:"good", sym:"TCS" } })).toString("base64url");
  assert.equal(verifyPayload(other, s.sig, SECRET_ENV), null);
  assert.equal(signPayload(p, {}), null);
  // A short SESSION_SECRET falls back to a long CRON_SECRET.
  var env2 = { SESSION_SECRET:"short", CRON_SECRET:"cron-secret-0123456789abcdef" };
  var s2 = signPayload(p, env2);
  assert.ok(s2 && s2.sig);
  assert.deepEqual(verifyPayload(s2.d, s2.sig, env2), p);
});

test("rate limits: social accounts only get high-priority or manual posts, and caps hold", async function(){
  var cfg = socialConfig({ SOCIAL_MAX_PER_DAY:"2", SOCIAL_MIN_GAP_MIN:"120" });
  var normal = await socialLimits({ now:NOW, priority:"normal", manual:false, store:null, cfg:cfg });
  assert.equal(normal.webhook.ok, false);
  var store = { count:async function(){ return 2; }, getLast:async function(){ return 0; } };
  var capped = await socialLimits({ now:NOW, priority:"high", manual:true, store:store, cfg:cfg });
  assert.equal(capped.webhook.ok, false);
  assert.equal(capped.webhook.reason, "webhook_daily_limit");
  var gapStore = { count:async function(){ return 0; }, getLast:async function(){ return NOW - 10 * 60000; } };
  var gap = await socialLimits({ now:NOW, priority:"high", manual:false, store:gapStore, cfg:cfg });
  assert.equal(gap.webhook.reason, "webhook_min_gap");
});

test("senders call only the configured Telegram and webhook addresses (fake fetch)", async function(){
  var calls = [];
  var f = async function(url, init){ calls.push(url); return { ok:true, status:200, json:async function(){ return { ok:true, result:{ message_id:7 } }; } }; };
  var env = { TELEGRAM_BOT_TOKEN:"123:abc", TELEGRAM_CHANNEL_ID:"@test", SOCIAL_WEBHOOK_URL:"https://hook.example/x" };
  var t = await sendTelegram(Buffer.from("png"), "cap", env, f);
  var w = await sendWebhook({ a:1 }, env, f);
  assert.ok(t.ok && w.ok);
  assert.equal(calls[0], "https://api.telegram.org/bot123:abc/sendPhoto");
  assert.equal(calls[1], "https://hook.example/x");
});

test("Post Now is admin only", async function(){
  var mod = await import("../api/social/news-poster.js");
  function token(role){
    var body = Buffer.from(JSON.stringify({ role:role, exp:Date.now() + 60000 })).toString("base64url");
    return body + "." + crypto.createHmac("sha256", SECRET_ENV.SESSION_SECRET).update(body).digest("base64url");
  }
  function req(t){ return { headers:{ authorization:"Bearer " + t } }; }
  assert.equal(mod.isAdminRequest(req(token("admin")), SECRET_ENV), true);
  assert.equal(mod.isAdminRequest(req(token("beta")), SECRET_ENV), false);
  assert.equal(mod.isAdminRequest(req(""), SECRET_ENV), false);
});

test("the 30-minute run posts nothing until AUTO_POST_ENABLED is true", async function(){
  var eng = await import("../api/_lib/social/engine.js");
  var out = await eng.runAuto({ env:{}, now:NOW });
  assert.equal(out.action, "off");
});

test("cron door refuses calls without CRON_SECRET", async function(){
  var mod = await import("../api/cron/auto-news-poster.js");
  var res = { code:0, body:null, headers:{}, setHeader:function(k, v){ this.headers[k] = v; },
    status:function(c){ this.code = c; return this; }, json:function(b){ this.body = b; return this; } };
  await mod.default({ headers:{}, query:{} }, res);
  assert.equal(res.code, 401);
});

test("workflow runs every 30 minutes 9 AM to 9 PM IST and Social Studio keeps Post Now admin-only", function(){
  var yml = fs.readFileSync(new URL("../.github/workflows/auto-news-poster.yml", import.meta.url), "utf8");
  assert.ok(yml.indexOf("0,30 4-14 * * *") >= 0);
  var jsx = fs.readFileSync(new URL("../src/screens/SocialStudio.jsx", import.meta.url), "utf8");
  assert.ok(jsx.indexOf("isAdmin ? (") >= 0);
  assert.ok(!/[^\x00-\x7f]/.test(jsx));
  var app = fs.readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
  assert.ok(app.indexOf("<SocialStudio setTab={setTab} isAdmin={isAdmin}/>") >= 0);
});
