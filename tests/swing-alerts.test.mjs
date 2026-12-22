// Phone alerts for the Swing Trading list. Store, scanner-data answers and push service are mocked.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import { handleAlerts } from "../api/alerts.js";
import { memoryAdapter } from "../api/_lib/alertStore.js";
import { swingEvents, swingWindowOpen } from "../src/alerts/swingAlerts.js";
import { fetchSwingTop } from "../api/_lib/swingFeed.js";
import { swingTop } from "../src/screens/home/swingModel.js";
import { istMs } from "./alert-helpers.mjs";

var NOW = istMs(2026, 10, 13, 11, 0);
var SS = "s".repeat(32);
function row(sym, chg, extra){
  return Object.assign({ sym:sym, chgPct:chg, ltp:100 + chg, ema20:95, ema50:90, rsi14:60, atrMove:1.4, volRatio:1.8, date:"2026-10-13" }, extra || {});
}
var LARGE = [row("TCS", 2.1), row("INFY", 3.4), row("SBIN", 1.2), row("ITC", -0.5), row("HDFCBANK", 0.8, { rsi14:75 })];
var MID = [row("PERSISTENT", 4.0), row("CUMMINSIND", 0.6)];

test("swing events follow the screen's ranking; free sees ranks 1-2, Pro sees all", function(){
  var top = swingTop(LARGE, MID);
  assert.deepEqual(top.map(function(r){ return r.sym; }), ["PERSISTENT", "INFY", "TCS", "SBIN", "CUMMINSIND"]);
  var free = swingEvents(top, false, NOW), pro = swingEvents(top, true, NOW);
  assert.equal(free.length, 2); assert.equal(pro.length, 5);
  assert.equal(free[0].msg.title, "Swing list: PERSISTENT +4.00% (#1)");
  assert.ok(/Not advice/.test(free[0].msg.body));
  assert.equal(free[0].key, "swing|PERSISTENT|2026-10-13");
  assert.equal(swingWindowOpen(istMs(2026, 10, 13, 9, 30)), false);
  assert.equal(swingWindowOpen(istMs(2026, 10, 13, 9, 45)), true);
});

function scanFetch(calls, large, mid){
  return function(url){
    calls.push(url);
    if(url.indexOf("/api/scanner-data") > 0){
      var j = url.indexOf("universe=midcap") > 0 ? { ok:true, movers:mid } : { ok:true, movers:large };
      return Promise.resolve({ ok:true, status:200, json:function(){ return Promise.resolve(j); } });
    }
    return Promise.resolve({ ok:true, status:201, headers:{ get:function(){ return "0"; } } });
  };
}

test("swing feed reads both scanner lists from the app and marks mid caps", async function(){
  var calls = [];
  var r = await fetchSwingTop({ fetchImpl:scanFetch(calls, LARGE, MID), env:{} });
  assert.equal(r.ok, true); assert.equal(r.top[0].sym, "PERSISTENT"); assert.equal(r.top[0].cap, "mid");
  assert.equal(calls.length, 2);
  var bad = await fetchSwingTop({ fetchImpl:function(){ return Promise.resolve({ ok:false, status:500 }); }, env:{} });
  assert.equal(bad.ok, false);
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

test("END-TO-END (mocks): switched on, the schedule pushes each new swing stock once per session; off sends nothing", async function(){
  var env = vapidEnv(); var store = memoryAdapter();
  function call(action, body, secret){ return handleAlerts({ method:"POST", query:{ action:action }, body:body || {}, headers:secret ? { "x-bp-device":secret } : {} }, { store:store, env:env, now:NOW }); }
  var A = (await call("enroll", { code:"CODE-ONE" })).json.secret;
  var B = (await call("enroll", { code:"CODE-ONE" })).json.secret;
  await call("subscribe", { subscription:subKeys() }, A);
  await call("subscribe", { subscription:subKeys() }, B);
  assert.equal((await call("saveBot", { swing:true }, A)).json.bot.swing, true);
  var calls = [];
  async function cron(at, large, mid){
    return handleAlerts({ method:"POST", query:{ action:"cron" }, body:{}, headers:{ authorization:"Bearer " + env.CRON_SECRET } }, { store:store, env:env, now:at, fetchImpl:scanFetch(calls, large, mid) });
  }
  var r1 = await cron(NOW, LARGE, MID);
  assert.equal(r1.json.summary.swing, 5);
  var hA = (await call("get", {}, A)).json.history, hB = (await call("get", {}, B)).json.history;
  assert.equal(hA.length, 2, "free device: ranks 1-2"); assert.equal(hB.length, 0, "switched off: nothing");
  assert.ok(hA.every(function(h){ return h.event == "swing" && h.bot && h.delivery.sent == 1 && /Swing list/.test(h.title) && h.voice; }));
  await cron(NOW + 300000, LARGE, MID);
  assert.equal((await call("get", {}, A)).json.history.length, 2, "same stocks are not sent twice");
  await cron(NOW + 600000, LARGE.concat([row("LT", 5.5)]), MID);
  var h3 = (await call("get", {}, A)).json.history;
  assert.equal(h3.length, 3); assert.equal(h3[0].symbol, "LT");
  var before = calls.length;
  await cron(istMs(2026, 10, 13, 9, 20), LARGE, MID);
  assert.equal(calls.filter(function(u){ return u.indexOf("scanner-data") > 0; }).length, calls.slice(0, before).filter(function(u){ return u.indexOf("scanner-data") > 0; }).length, "no swing check before 9:45");
});
