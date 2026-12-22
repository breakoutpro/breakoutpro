import { useState, useEffect, useCallback } from "react";
import { callAlerts, fetchStatus, enrollDevice, getDevice, sessionToken } from "./alertsClient";
import { pushSupported, permissionState, subscribePush, currentSubscription } from "./pushClient";
import { useSmartWatch, smartItems, loadTfMap } from "../hooks/useSmartWatch";
import { loadBotSettings } from "../hooks/useMarketBackgroundRun";

// BreakoutPro - alerts/botClient.js
// Browser side of the SERVER Smart Watchlist Bot: turns background alerts on for this phone
// (push permission + device enrollment), keeps the server's stock list / timeframes in step with
// the screen, and links a WhatsApp number. The server decides the plan limit; this hook only shows
// what the server answered. Nothing here creates alerts.
// Rules: no backtick, no triple-equals, ASCII only.

export var SERVER_FLAG = "bp_bot_server";
export function serverMode(){ try{ return localStorage.getItem(SERVER_FLAG) == "1" && !!getDevice(); }catch(e){ return false; } }
function setServerMode(on){ try{ if(on) localStorage.setItem(SERVER_FLAG, "1"); else localStorage.removeItem(SERVER_FLAG); }catch(e){} }

function sameItems(a, b){
  if((a || []).length != (b || []).length) return false;
  for(var i = 0; i < a.length; i++){ if(a[i].sym != b[i].sym || a[i].tf != b[i].tf) return false; }
  return true;
}

export function useBotServer(){
  var list = useSmartWatch();
  var s1 = useState({ phase:"loading", srv:null, data:null });
  var st = s1[0], setSt = s1[1];
  var s2 = useState(null); var busy = s2[0], setBusy = s2[1];
  var s3 = useState(null); var msg = s3[0], setMsg = s3[1];
  var s4 = useState(permissionState()); var perm = s4[0], setPerm = s4[1];
  var items = smartItems(list, loadTfMap());
  var itemsKey = items.map(function(i){ return i.sym + ":" + i.tf; }).join(",");
  var indices = loadBotSettings().indices == true;

  var refresh = useCallback(function(){
    return fetchStatus().then(function(sr){
      var srv = sr.ok ? sr.json : null;
      if(!srv) return setSt({ phase:"error", srv:null, data:null });
      if(!srv.storage) return setSt({ phase:"unconfigured", srv:srv, data:null });
      if(!getDevice()) return setSt({ phase:"needs_enable", srv:srv, data:null });
      return callAlerts("get", {}).then(function(res){
        if(res.ok) setSt({ phase:"ready", srv:srv, data:res.json });
        else setSt({ phase:res.status == 401 ? "needs_enable" : "error", srv:srv, data:null });
      });
    });
  }, []);

  useEffect(function(){ refresh(); }, []);

  // stock list / timeframes / index switch -> server (the server trims to the plan limit)
  useEffect(function(){
    if(st.phase != "ready" || !st.data || !serverMode()) return;
    var b = st.data.bot || {};
    if(sameItems(b.items || [], items) && (b.indices == true) == indices) return;
    callAlerts("saveBot", { items:items, indices:indices }).then(function(res){
      if(res.ok) setSt(function(p){ return p.data ? { phase:p.phase, srv:p.srv, data:Object.assign({}, p.data, { bot:res.json.bot, plan:res.json.plan, whatsapp:res.json.whatsapp }) } : p; });
    });
  }, [st.phase, itemsKey, indices]);

  function note(kind, text){ setMsg({ kind:kind, text:text }); }
  function merge(json){ setSt(function(p){ return p.data ? { phase:p.phase, srv:p.srv, data:Object.assign({}, p.data, { bot:json.bot, plan:json.plan, whatsapp:json.whatsapp }) } : p; }); }

  // code: invite code, only needed when this tab has no login token.
  var enable = useCallback(function(code){
    setBusy("enable"); setMsg(null);
    var srv = st.srv || {};
    var pushP = srv.push && pushSupported() ? subscribePush(srv.vapidPublicKey) : Promise.resolve({ ok:false, reason:srv.push ? "unsupported" : "no_keys" });
    return pushP.then(function(pr){
      setPerm(permissionState());
      var need = getDevice() ? Promise.resolve({ ok:true }) : (function(){
        var auth = code ? { code:code } : (sessionToken() ? { token:sessionToken() } : null);
        return auth ? enrollDevice(auth, "en") : Promise.resolve({ ok:false, reason:"need_code" });
      })();
      return need.then(function(er){
        if(!er.ok){ setBusy(null); note("error", er.reason == "need_code" ? "Enter your invite code once to turn on background alerts." : "That code was not accepted."); return er; }
        var subP = pr.ok ? callAlerts("subscribe", { subscription:pr.subscription }) : Promise.resolve({ ok:true });
        return subP.then(function(){ return callAlerts("saveBot", { items:items, indices:indices, on:true }); }).then(function(sb){
          setServerMode(true);
          setBusy(null);
          if(sb.ok && sb.json.capped) note("warn", "Free plan: the server watches your first 2 stocks.");
          else if(pr.reason == "denied") note("error", "Notifications are blocked for this site in the browser settings.");
          else if(pr.reason == "unsupported") note("error", "This browser cannot get background notifications. On iPhone add Breakout Pro to the Home Screen first.");
          else if(pr.reason == "no_keys") note("warn", "Saved. Phone notifications start once push keys are set on the server.");
          else note("ok", "Background alerts are on for this phone.");
          return refresh();
        });
      });
    });
  }, [st.srv, itemsKey, indices, refresh]);

  var disable = useCallback(function(){
    setBusy("disable");
    return callAlerts("saveBot", { on:false }).then(function(){ setServerMode(false); setBusy(null); return refresh(); });
  }, [refresh]);

  var setOnlyZones = useCallback(function(v){
    return callAlerts("saveBot", { onlyNearZones:v }).then(function(res){ if(res.ok) merge(res.json); return res; });
  }, []);

  var setSwing = useCallback(function(v){
    return callAlerts("saveBot", { swing:v == true }).then(function(res){ if(res.ok) merge(res.json); return res; });
  }, []);

  var sendTest = useCallback(function(){
    setBusy("test");
    return currentSubscription().then(function(sub){
      var p = sub ? callAlerts("subscribe", { subscription:sub.toJSON() }) : Promise.resolve({ ok:true });
      return p.then(function(){ return callAlerts("test", {}); });
    }).then(function(res){
      setBusy(null);
      note(res.ok ? "ok" : "error", res.ok ? "Test notification sent. It should appear in a few seconds." : "Test failed. Allow notifications and try again.");
    });
  }, []);

  var waStart = useCallback(function(phone){
    setBusy("wa");
    return callAlerts("waStart", { phone:phone }).then(function(res){
      setBusy(null);
      var r = res.json.reason;
      if(res.ok) note("ok", "Code sent on WhatsApp to " + res.json.phone + ".");
      else note("error", r == "invalid_phone" ? "Enter a 10-digit Indian mobile number." : (r == "needs_pro" ? "WhatsApp alerts are part of Breakout Pro." : (r == "too_many_codes" ? "Too many codes. Try again in an hour." : "Could not send the code right now.")));
      return res;
    });
  }, []);
  var waVerify = useCallback(function(code){
    setBusy("wa");
    return callAlerts("waVerify", { code:code }).then(function(res){
      setBusy(null);
      if(res.ok){ merge(res.json); note("ok", "WhatsApp alerts are linked."); }
      else note("error", res.json.reason == "code_expired" ? "The code expired. Send a new one." : "Wrong code.");
      return res;
    });
  }, []);
  var waSet = useCallback(function(on){
    return callAlerts(on == null ? "waRemove" : "waSet", { on:on }).then(function(res){ if(res.ok) merge(res.json); return res; });
  }, []);

  return { phase:st.phase, srv:st.srv, data:st.data, busy:busy, msg:msg, perm:perm, active:serverMode() && st.phase == "ready",
    refresh:refresh, enable:enable, disable:disable, setOnlyZones:setOnlyZones, setSwing:setSwing, sendTest:sendTest, waStart:waStart, waVerify:waVerify, waSet:waSet };
}
