// Tests for the scheduled market posts (9:10 AM pre-market, hourly movers) and the admin-only
// Auto-Poster Studio. No network: nothing is posted, fetch and data are fakes.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { scheduledJob, pivotLevels, prevDayOhlc, volumePace, avgDailyVolume, buildMovers, buildPremarket,
  premarketCaptions, moversCaptions, studioPost, STUDIO_TAGS, lastChange } from "../api/_lib/social/schedule.js";
import { readsAsAdvice } from "../api/_lib/social/newsPicker.js";
import { DISCLAIMER_EN } from "../api/_lib/social/captions.js";

// Wednesday 23 Dec 2026 (a trading day). IST = UTC + 5:30.
function ist(hh, mm){ return Date.UTC(2026, 11, 23, hh, mm) - 330 * 60000; }

test("schedule: 9:10 AM pre-market and hourly movers 9:30 AM to 3:30 PM, 10-minute windows", function(){
  assert.deepEqual(scheduledJob(ist(9, 10)), { job:"premarket", slotMin:550 });
  assert.equal(scheduledJob(ist(9, 19)).job, "premarket");
  assert.equal(scheduledJob(ist(9, 20)), null);
  assert.deepEqual(scheduledJob(ist(9, 30)), { job:"movers", slotMin:570 });
  assert.deepEqual(scheduledJob(ist(11, 34)), { job:"movers", slotMin:690 });
  assert.equal(scheduledJob(ist(11, 41)), null);
  assert.deepEqual(scheduledJob(ist(15, 30)), { job:"movers", slotMin:930 });
  assert.equal(scheduledJob(ist(16, 30)), null);
  // Saturday 26 Dec 2026: nothing.
  assert.equal(scheduledJob(Date.UTC(2026, 11, 26, 4, 0)), null);
});

test("pivot levels are plain arithmetic from yesterday's high, low, close", function(){
  var lv = pivotLevels(110, 90, 100);
  assert.deepEqual(lv, { s2:80, s1:90, pivot:100, r1:110, r2:120 });
  assert.equal(pivotLevels(90, 110, 100), null);
});

function chart(rows, meta){
  return { chart:{ result:[{ meta:meta || {}, timestamp:rows.map(function(r){ return Math.floor(r.t / 1000); }),
    indicators:{ quote:[{ open:rows.map(function(r){ return r.c; }), high:rows.map(function(r){ return r.h; }), low:rows.map(function(r){ return r.l; }),
      close:rows.map(function(r){ return r.c; }), volume:rows.map(function(r){ return r.v; }) }] } }] } };
}

test("previous day OHLC skips today's bar; volume pace scales to the time of day", function(){
  var now = ist(9, 10);
  var j = chart([
    { t:ist(9, 15) - 2 * 86400000, h:200, l:180, c:190, v:1000 },
    { t:ist(9, 15) - 86400000, h:210, l:190, c:205, v:1000 },
    { t:ist(9, 15), h:220, l:200, c:215, v:50 }
  ]);
  var p = prevDayOhlc(j, now);
  assert.equal(p.close, 205);
  assert.equal(p.high, 210);
  var rows = [];
  for(var i = 20; i >= 1; i--) rows.push({ t:ist(9, 15) - i * 86400000, h:1, l:1, c:1, v:1000 });
  assert.equal(avgDailyVolume(chart(rows), ist(12, 0)), 1000);
  // At 12:00 noon 165 of 375 minutes have passed: 880 shares so far is 2.0x the usual pace.
  assert.equal(volumePace(880, 1000, ist(12, 0)), 2);
  assert.equal(volumePace(null, 1000, ist(12, 0)), null);
  assert.deepEqual(lastChange(chart([{ t:1, h:1, l:1, c:100, v:1 }, { t:2, h:1, l:1, c:101, v:1 }])), { ltp:101, changePct:1 });
});

test("hourly movers: top 3 gainers and losers of NIFTY 50, data-only captions", function(){
  var q = { NIFTY:{ price:25000, changePct:0.2 }, BANKNIFTY:{ price:55000, changePct:-0.1 } };
  [["TCS", 2.5], ["INFY", 3.1], ["ITC", 1.2], ["SBIN", 0.4], ["RELIANCE", -2.2], ["HDFCBANK", -0.3], ["WIPRO", -4.0], ["TITAN", -1.1], ["LT", 0]].forEach(function(x){
    q[x[0]] = { price:1000, changePct:x[1], volume:5000 };
  });
  var mv = buildMovers(q, ist(11, 30));
  assert.deepEqual(mv.gainers.map(function(g){ return g.sym; }), ["INFY", "TCS", "ITC"]);
  assert.deepEqual(mv.losers.map(function(g){ return g.sym; }), ["WIPRO", "RELIANCE", "TITAN"]);
  assert.equal(mv.timeLabel, "11:30 AM IST");
  var caps = moversCaptions(mv);
  assert.ok(caps.en.indexOf(DISCLAIMER_EN) >= 0);
  assert.ok(caps.title.indexOf("Hourly Market Movers") == 0);
  assert.ok(!readsAsAdvice(caps.title));
  assert.ok(!/\b(buy|sell|target|stop ?loss)\b/i.test(caps.en));
  assert.ok(caps.short.length <= 280);
  var post = studioPost({ k:"movers", m:mv, t:ist(11, 30) }, caps);
  STUDIO_TAGS.forEach(function(t){ assert.ok(post.hashtags.indexOf(t) >= 0, t); });
  assert.ok(post.text.indexOf("not investment advice") >= 0);
  assert.ok(post.levels.indexOf("INFY") >= 0);
});

test("pre-market: missing feeds stay Data unavailable, levels come from yesterday", function(){
  var pm = buildPremarket({ gift:{ ok:false }, flows:{ ok:true, date:"22-Dec-2026", fii:{ net:-1234.5 }, dii:{ net:2345 } },
    global:{ DOW:{ ltp:44000, changePct:0.5 } }, niftyPrev:{ date:"2026-12-22", high:110, low:90, close:100 } }, ist(9, 10));
  assert.equal(pm.gift, null);
  assert.equal(pm.fii, -1234.5);
  assert.equal(pm.nifty.levels.pivot, 100);
  var caps = premarketCaptions(pm);
  assert.ok(caps.en.indexOf("GIFT NIFTY: Data unavailable") >= 0);
  assert.ok(caps.en.indexOf("Pivot 100.00") >= 0);
  assert.ok(caps.en.indexOf(DISCLAIMER_EN) >= 0);
  assert.ok(!/\b(buy|sell|target)\b/i.test(caps.en));
});

test("scheduled posts go to the webhook only; auto news stays on Telegram", async function(){
  var eng = await import("../api/_lib/social/engine.js");
  var env = { TELEGRAM_BOT_TOKEN:"1:a", TELEGRAM_CHANNEL_ID:"@x", SOCIAL_WEBHOOK_URL:"https://hook.example/x", SESSION_SECRET:"test-session-secret-0123456789" };
  var mv = buildMovers({ TCS:{ price:1, changePct:1 }, INFY:{ price:1, changePct:-1 } }, ist(10, 30));
  var sch = await eng.publishPayload({ k:"movers", m:mv, t:ist(10, 30) }, { env:env, store:null, dryRun:true, scheduled:true, now:ist(10, 30) });
  assert.equal(sch.skipped.telegram, "scheduled_posts_go_to_webhook_only");
  assert.equal(sch.skipped.webhook, undefined);
  assert.ok(sch.imageUrl.indexOf("/api/social/news-poster?d=") > 0);
  var story = { id:"x", tone:"good", headline:"Infosys wins large deal", sym:"INFY", priority:"high", source:"ET" };
  var news = await eng.publishPayload({ k:"news", s:story, q:null, t:ist(10, 30) }, { env:env, store:null, dryRun:true, now:ist(10, 30) });
  assert.equal(news.skipped.webhook, "news_goes_to_telegram_only");
  assert.equal(news.skipped.telegram, undefined);
  var manual = await eng.publishPayload({ k:"news", s:story, q:null, t:ist(10, 0) }, { env:env, store:null, dryRun:true, manual:true, now:ist(10, 0) });
  assert.equal(manual.skipped.webhook, undefined);
});

test("auto run stays off until AUTO_POST_ENABLED=true", async function(){
  var eng = await import("../api/_lib/social/engine.js");
  assert.equal((await eng.runAuto({ env:{}, now:ist(9, 10) })).action, "off");
  assert.equal((await eng.runAuto({ env:{ AUTO_POST_ENABLED:"true" }, now:ist(9, 10) })).action, "no_keys");
});

test("Auto-Poster Studio is admin only and the 9:10 AM run is scheduled", function(){
  var app = fs.readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
  assert.ok(app.indexOf('tab=="studio" && isAdmin ? <SocialStudio') >= 0);
  // The only menu entry for the studio is inside the admin-only branch.
  var entries = app.split('{id:"studio"');
  assert.equal(entries.length, 2);
  assert.ok(entries[0].slice(-200).indexOf("if(props.isAdmin)") >= 0);
  var jsx = fs.readFileSync(new URL("../src/screens/SocialStudio.jsx", import.meta.url), "utf8");
  assert.ok(jsx.indexOf("Copy Title & Hashtags") >= 0 && jsx.indexOf("Generate Now") >= 0);
  assert.ok(!/[^\x00-\x7f]/.test(jsx));
  var yml = fs.readFileSync(new URL("../.github/workflows/auto-news-poster.yml", import.meta.url), "utf8");
  assert.ok(yml.indexOf('"40 3 * * *"') >= 0);
});

test("the Make.com webhook gets a JPEG poster link for Instagram, and the poster door serves fmt=jpg", async function(){
  var eng = await import("../api/_lib/social/engine.js");
  var env = { SOCIAL_WEBHOOK_URL:"https://hook.example/x", SESSION_SECRET:"test-session-secret-0123456789" };
  var mv = buildMovers({ TCS:{ price:1, changePct:1 }, INFY:{ price:1, changePct:-1 } }, ist(10, 30));
  var sent = null, realFetch = globalThis.fetch;
  globalThis.fetch = async function(url, init){ sent = JSON.parse(init.body); return { ok:true, status:200 }; };
  try{
    var r = await eng.publishPayload({ k:"movers", m:mv, t:ist(10, 30) }, { env:env, store:null, scheduled:true, now:ist(10, 30) });
    assert.ok(r.posted.webhook.ok);
  } finally { globalThis.fetch = realFetch; }
  assert.equal(sent.kind, "hourly_movers");
  assert.ok(sent.imageUrlJpg.indexOf(sent.imageUrl) == 0 && /&fmt=jpg$/.test(sent.imageUrlJpg));
  assert.deepEqual(sent.platforms, ["telegram", "instagram", "linkedin"]);
  var api = fs.readFileSync(new URL("../api/social/news-poster.js", import.meta.url), "utf8");
  assert.ok(api.indexOf('q.fmt == "jpg"') > 0 && api.indexOf("image/jpeg") > 0);
});
