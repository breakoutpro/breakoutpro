// BreakoutPro - api/_lib/whatsapp.js
// WhatsApp alerts through Meta's WhatsApp Cloud API (graph.facebook.com). Server only.
// Nothing is sent unless ALL of these Vercel env vars are set (no VITE_ prefix):
//   WHATSAPP_TOKEN            permanent access token of a Meta system user
//   WHATSAPP_PHONE_NUMBER_ID  the sending number's id from WhatsApp Manager
//   WHATSAPP_ALERT_TEMPLATE   approved UTILITY template, body with 2 variables: {{1}} title, {{2}} details
//   WHATSAPP_OTP_TEMPLATE     approved AUTHENTICATION template (copy-code button) for number verification
// Optional: WHATSAPP_TEMPLATE_LANG (default "en"), WHATSAPP_API_VERSION (default "v21.0"),
//   WHATSAPP_FREE ("1" lets free-plan users use WhatsApp; default Pro only),
//   WHATSAPP_DAILY_CAP (max alert messages per user per day, default 40).
// Meta charges per template message (India 2026: utility and authentication about Rs 0.115 each).
// Rules: no backtick, no triple-equals, ASCII only.

export function waConfig(env){
  env = env || process.env;
  var token = env.WHATSAPP_TOKEN || "", phoneId = env.WHATSAPP_PHONE_NUMBER_ID || "";
  var alertT = env.WHATSAPP_ALERT_TEMPLATE || "", otpT = env.WHATSAPP_OTP_TEMPLATE || "";
  var ok = !!(token && /^[0-9]{5,25}$/.test(phoneId) && /^[a-z0-9_]{1,512}$/.test(alertT) && /^[a-z0-9_]{1,512}$/.test(otpT));
  var cap = parseInt(env.WHATSAPP_DAILY_CAP || "40", 10);
  return {
    ok:ok, token:token, phoneId:phoneId, alertTemplate:alertT, otpTemplate:otpT,
    lang: /^[a-zA-Z_]{2,10}$/.test(env.WHATSAPP_TEMPLATE_LANG || "") ? env.WHATSAPP_TEMPLATE_LANG : "en",
    version: /^v[0-9]{1,3}\.[0-9]$/.test(env.WHATSAPP_API_VERSION || "") ? env.WHATSAPP_API_VERSION : "v21.0",
    freeAllowed: env.WHATSAPP_FREE == "1",
    dailyCap: isFinite(cap) && cap > 0 && cap <= 500 ? cap : 40
  };
}

// Indian mobile numbers only: 10 digits starting 6-9, with or without +91 / 0. Returns "91XXXXXXXXXX" or null.
export function normalizePhone(raw){
  if(typeof raw != "string" && typeof raw != "number") return null;
  var d = String(raw).replace(/[^0-9]/g, "");
  if(d.length == 11 && d.charAt(0) == "0") d = d.slice(1);
  if(d.length == 12 && d.indexOf("91") == 0) d = d.slice(2);
  if(!/^[6-9][0-9]{9}$/.test(d)) return null;
  return "91" + d;
}
export function maskPhone(p){
  if(typeof p != "string" || p.length < 12) return "";
  return "+91 " + p.slice(2, 4) + "xxxxxx" + p.slice(-2);
}

// Template variables may not hold new lines, tabs or more than 4 spaces in a row (Meta rule).
export function cleanParam(s, max){
  var t = String(s == null ? "" : s).replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim();
  if(t.length > (max || 900)) t = t.slice(0, (max || 900) - 3) + "...";
  return t || "-";
}

function post(cfg, body, fetchImpl){
  var f = fetchImpl || fetch;
  var url = "https://graph.facebook.com/" + cfg.version + "/" + cfg.phoneId + "/messages";
  return Promise.resolve().then(function(){
    return f(url, { method:"POST", headers:{ Authorization:"Bearer " + cfg.token, "Content-Type":"application/json" }, body:JSON.stringify(body) });
  }).then(function(r){
    if(r.ok) return r.json().then(function(j){ return { ok:true, id:j && j.messages && j.messages[0] ? j.messages[0].id : null }; }, function(){ return { ok:true, id:null }; });
    var code = r.status == 429 ? "rate_limited" : (r.status == 401 || r.status == 403 ? "auth" : (r.status >= 500 ? "transient" : "rejected"));
    return { ok:false, code:code, status:r.status };
  }, function(){ return { ok:false, code:"transient" }; });
}

export function sendAlertWa(cfg, to, title, details, fetchImpl){
  if(!cfg || !cfg.ok) return Promise.resolve({ ok:false, code:"not_configured" });
  return post(cfg, {
    messaging_product:"whatsapp", to:to, type:"template",
    template:{ name:cfg.alertTemplate, language:{ code:cfg.lang },
      components:[{ type:"body", parameters:[{ type:"text", text:cleanParam(title, 200) }, { type:"text", text:cleanParam(details, 700) }] }] }
  }, fetchImpl);
}

export function sendCodeWa(cfg, to, code, fetchImpl){
  if(!cfg || !cfg.ok) return Promise.resolve({ ok:false, code:"not_configured" });
  return post(cfg, {
    messaging_product:"whatsapp", to:to, type:"template",
    template:{ name:cfg.otpTemplate, language:{ code:cfg.lang },
      components:[
        { type:"body", parameters:[{ type:"text", text:String(code) }] },
        { type:"button", sub_type:"url", index:"0", parameters:[{ type:"text", text:String(code) }] }
      ] }
  }, fetchImpl);
}
