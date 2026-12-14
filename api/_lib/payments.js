// BreakoutPro - api/_lib/payments.js
// Razorpay one-time plan payments, verified on the SERVER before Pro is granted.
//   createOrder  - POST https://api.razorpay.com/v1/orders (amount is set here, never by the browser)
//   verifyPayment - HMAC-SHA256(order_id + "|" + payment_id, key_secret) must equal the signature
// Env (server only, no VITE_ prefix): RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET.
// The key id is public by Razorpay's design and is returned to the checkout; the secret never is.
// Rules: no backtick, no triple-equals, ASCII only.

import crypto from "crypto";

export function payConfig(env){
  env = env || process.env;
  var id = env.RAZORPAY_KEY_ID || "", secret = env.RAZORPAY_KEY_SECRET || "";
  if(!/^rzp_(live|test)_[A-Za-z0-9]{6,40}$/.test(id) || secret.length < 10) return { ok:false };
  return { ok:true, keyId:id, secret:secret, test:id.indexOf("rzp_test_") == 0 };
}

export function createOrder(cfg, amount, receipt, notes, fetchImpl){
  var f = fetchImpl || fetch;
  var auth = Buffer.from(cfg.keyId + ":" + cfg.secret).toString("base64");
  return Promise.resolve().then(function(){
    return f("https://api.razorpay.com/v1/orders", {
      method:"POST", headers:{ Authorization:"Basic " + auth, "Content-Type":"application/json" },
      body:JSON.stringify({ amount:amount, currency:"INR", receipt:receipt, notes:notes || {} })
    });
  }).then(function(r){
    if(!r.ok) return { ok:false, code:"provider_" + r.status };
    return r.json().then(function(j){
      if(!j || typeof j.id != "string" || j.amount != amount) return { ok:false, code:"bad_order" };
      return { ok:true, id:j.id, amount:j.amount, currency:j.currency || "INR" };
    }, function(){ return { ok:false, code:"bad_order" }; });
  }, function(){ return { ok:false, code:"network" }; });
}

export function signatureOk(cfg, orderId, paymentId, signature){
  if(!cfg || !cfg.ok || typeof orderId != "string" || typeof paymentId != "string" || typeof signature != "string") return false;
  if(!/^order_[A-Za-z0-9]{6,40}$/.test(orderId) || !/^pay_[A-Za-z0-9]{6,40}$/.test(paymentId) || !/^[a-f0-9]{64}$/.test(signature)) return false;
  var expected = crypto.createHmac("sha256", cfg.secret).update(orderId + "|" + paymentId).digest("hex");
  var a = Buffer.from(expected), b = Buffer.from(signature);
  return a.length == b.length && crypto.timingSafeEqual(a, b);
}
