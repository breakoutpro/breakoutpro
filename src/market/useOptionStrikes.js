// BreakoutPro - market/useOptionStrikes.js
// Strikes around ATM for an index's nearest weekly expiry, with CE / PE last price, from the
// existing Dhan option chain endpoints (action=expirylist, then action=optionchain&window=10).
// Used by the Scalper option picker. Returns { status:"loading"|"ok"|"error", expiry, atm, strikes, message }.
// Rules: no backtick, no triple-equals, ASCII only.

import { useEffect, useState } from "react";
import { nearestExpiry } from "./optionExpiry.js";

function getJson(url){ return fetch(url).then(function(r){ return r.json(); }); }

export function useOptionStrikes(under, open){
  var [st, setSt] = useState({ status:"idle", expiry:null, atm:null, strikes:[], message:null });
  useEffect(function(){
    if(!open || !under) return;
    var live = true;
    setSt({ status:"loading", expiry:null, atm:null, strikes:[], message:null });
    getJson("/api/market?action=expirylist&symbol=" + encodeURIComponent(under)).then(function(j){
      var list = j && j.ok && j.data ? j.data.expiries : [];
      var exp = nearestExpiry(list);
      if(!exp) throw new Error((j && j.data && j.data.message) || "Option expiries unavailable right now.");
      return getJson("/api/market?action=optionchain&symbol=" + encodeURIComponent(under) + "&expiry=" + encodeURIComponent(exp) + "&window=10").then(function(c){
        var d = c && c.ok ? c.data : null;
        if(!live) return;
        if(!d || !d.strikes || !d.strikes.length){ setSt({ status:"error", expiry:exp, atm:null, strikes:[], message:(d && d.message) || "Option chain unavailable right now." }); return; }
        setSt({ status:"ok", expiry:exp, atm:d.atmStrike, strikes:d.strikes, message:null });
      });
    }).catch(function(e){ if(live) setSt({ status:"error", expiry:null, atm:null, strikes:[], message:String(e && e.message || "Option chain unavailable right now.") }); });
    return function(){ live = false; };
  }, [under, open]);
  return st;
}
