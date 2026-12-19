// Server alerts for index option contracts ("NIFTY-25600-CE") added from Scalper Mode.
// The scheduled check reads the contract's Dhan candles from the app's own procandles route.
// Everything external (store, procandles route, push service) is mocked.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import { handleAlerts } from "../api/alerts.js";
import { memoryAdapter } from "../api/_lib/alertStore.js";
import { parseProCandles, getSnapshotsWithOptions, isOptionSymbol, appBase } from "../api/_lib/optionFeed.js";
import { botRules } from "../src/alerts/botPlan.js";
import { symbolLabel, buildMessage } from "../src/alerts/alertMessage.js";
import { makeFrame, tradingDays, T0, istMs } from "./alert-helpers.mjs";

var NOW = istMs(2026, 10, 13, 11, 0) + 5000;
var PREV = tradingDays(T0 - 1, 5);
var SS = "s".repeat(32);

function proJson(price, now){
  var fn = function(di, k, isToday){ return isToday ? { o:price, h:price + 2, l:price - 2, c:price, v:5000 } : { o:100, h:104, l:96, c:100, v:4000 + (k % 3) * 100 }; };
  var c = makeFrame(PREV, 5, fn, T0, now);
  return { ok:true, source:"dhan", isOption:true, candles:c.map(function(x){ return [x.time, x.open, x.high, x.low, x.close, x.volume]; }) };
}
function router(prices, calls){
  return function(url, init){
    calls.push(url);
    if(url.indexOf("/api/market?action=procandles") > 0){
      var sym = decodeURIComponent(/symbol=([^&]+)/.exec(url)[1]);
      var j = prices[sym] == null ? { ok:false, reason:"no_candles" } : proJson(prices[sym], prices.now);
      return Promise.resolve({ ok:true, status:200, json:function(){ return Promise.resolve(j); } });
    }
    return Promise.resolve({ ok:true, status:201, headers:{ get:function(){ return "0"; } } });   // push service
  };
}

test("option keys are recognised, labelled for people and kept in the bot list", function(){
  assert.equal(isOptionSymbol("NIFTY-25600-CE"), true);
  assert.equal(isOptionSymbol("BANKNIFTY-54000-PE"), true);
  assert.equal(isOptionSymbol("RELIANCE"), false);
  assert.equal(symbolLabel("NIFTY-25600-CE"), "NIFTY 25600 CE");
  assert.equal(symbolLabel("BANKNIFTY-54000-PE"), "BANK NIFTY 54000 PE");
  var rules = botRules({ bot:{ items:[{ sym:"NIFTY-25600-CE", tf:"5m" }], on:true } }, NOW);
  assert.equal(rules.length, 3); assert.equal(rules[0].symbol, "NIFTY-25600-CE");
  var m = buildMessage({ symbol:"NIFTY-25600-CE", event:"candle", direction:"up", timeframe:"5m", price:120, reason:{ pattern:"bullish_engulfing", zone:{ kind:"support", level:118, touches:2 } } }, "en");
  assert.ok(/^NIFTY 25600 CE 5m/.test(m.title), m.title);
});

test("procandles JSON becomes an alert frame; bad answers are no data, never invented", function(){
  var f = parseProCandles({ ok:true, candles:[[1000, 1, 2, 0.5, 1.5, 10], [1300, 1.5, 2.5, 1, 2, 12], ["x", 1, 1, 1, 1]] }, 2000000);
  assert.equal(f.ok, true); assert.equal(f.candles.length, 2); assert.equal(f.candles[1].close, 2); assert.equal(f.quote.price, 2);
  assert.equal(parseProCandles({ ok:false, reason:"no_candles" }, 0).code, "no_data");
  assert.equal(parseProCandles(null, 0).ok, false);
  assert.equal(appBase({}), "https://www.breakoutpro.in");
  assert.equal(appBase({ VERCEL_PROJECT_PRODUCTION_URL:"breakoutpro.in" }), "https://breakoutpro.in");
  assert.equal(appBase({ ALERTS_APP_URL:"https://x.example.com/", VERCEL_PROJECT_PRODUCTION_URL:"breakoutpro.in" }), "https://x.example.com");
});

test("snapshots: option contracts are read from the app's procandles route with the right timeframe", async function(){
  var calls = [];
  var out = await getSnapshotsWithOptions({ "NIFTY-25600-CE":["5m", "1H"], "SENSEX-80000-PE":["5m"] }, { now:NOW, fetchImpl:router({ "NIFTY-25600-CE":110, now:NOW }, calls), env:{} });
  assert.equal(out["NIFTY-25600-CE"].ok, true);
  assert.ok(out["NIFTY-25600-CE"].frames["5m"].candles.length > 50);
  assert.equal(out["SENSEX-80000-PE"].ok, false);
  assert.ok(calls.some(function(u){ return u.indexOf("symbol=NIFTY-25600-CE&tf=1h") > 0; }));
  assert.ok(calls.every(function(u){ return u.indexOf("https://www.breakoutpro.in/api/market?action=procandles") == 0; }));
});

function vapidEnv(){
  var kp = crypto.generateKeyPairSync("ec", { namedCurve:"prime256v1" });
  var j = kp.privateKey.export({ format:"jwk" });
  var pub = Buffer.concat([Buffer.from([4]), Buffer.from(j.x, "base64url"), Buffer.from(j.y, "base64url")]);
  return { SESSION_SECRET:SS, BETA_CODES:"CODE-ONE", CRON_SECRET:"c".repeat(24), VAPID_PUBLIC_KEY:pub.toString("base64url"), VAPID_PRIVATE_KEY:j.d, VAPID_SUBJECT:"https://www.breakoutpro.in" };
}
function subKeys(){
  var e = crypto.createECDH("prime256v1"); e.generateKeys();
  return { endpoint:"https://fcm.googleapis.com/fcm/send/" + crypto.randomBytes(8).toString("hex"), keys:{ p256dh:e.getPublicKey().toString("base64url"), auth:crypto.randomBytes(16).toString("base64url") } };
}

test("END-TO-END (mocks): a NIFTY option in the watchlist is checked by the schedule and pushed as NIFTY 25600 CE", async function(){
  var env = vapidEnv(); var store = memoryAdapter();
  function call(action, body, secret, extra){
    return handleAlerts({ method:"POST", query:{ action:action }, body:body || {}, headers:secret ? { "x-bp-device":secret } : {} }, Object.assign({ store:store, env:env, now:NOW }, extra || {}));
  }
  var A = (await call("enroll", { code:"CODE-ONE" })).json.secret;
  await call("subscribe", { subscription:subKeys() }, A);
  var sv = await call("saveBot", { items:[{ sym:"NIFTY-25600-CE", tf:"5m" }], indices:false, onlyNearZones:false }, A);
  assert.equal(sv.json.bot.items[0].sym, "NIFTY-25600-CE");
  var calls = [];
  async function cron(at, price){
    return handleAlerts({ method:"POST", query:{ action:"cron" }, body:{}, headers:{ authorization:"Bearer " + env.CRON_SECRET } },
      { store:store, env:env, now:at, fetchImpl:router({ "NIFTY-25600-CE":price, now:at }, calls) });
  }
  var r1 = await cron(NOW, 100);
  assert.equal(r1.status, 200);
  assert.ok(r1.json.summary.evaluated >= 3, JSON.stringify(r1.json.summary));
  var r2 = await cron(NOW + 300000, 112);
  var h = (await call("get", {}, A)).json.history;
  assert.ok(h.length >= 1, JSON.stringify(r2.json.summary));
  assert.ok(h.every(function(x){ return x.symbol == "NIFTY-25600-CE" && x.bot && /NIFTY 25600 CE/.test(x.title); }));
  var pushes = calls.filter(function(u){ return u.indexOf("fcm.googleapis.com") >= 0; }).length;
  assert.equal(pushes, h.length);
});
