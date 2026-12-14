import { callAlerts, fetchStatus, getDevice, enrollDevice, sessionToken } from "./alertsClient";

// BreakoutPro - alerts/payClient.js
// Server-checked Pro payment. The server makes the Razorpay order and checks Razorpay's signature
// before it marks this account Pro, so a closed or faked checkout never unlocks Pro.
// Used only when the server says payments are set up (status.pay); otherwise the subscription
// screen keeps its old behaviour.
// Rules: no backtick, no triple-equals, ASCII only.

export function serverPayReady(){
  return fetchStatus().then(function(r){ return !!(r.ok && r.json.pay && r.json.storage); }, function(){ return false; });
}

function ensureDevice(){
  if(getDevice()) return Promise.resolve({ ok:true });
  var tok = sessionToken();
  if(!tok) return Promise.resolve({ ok:false, reason:"login_needed" });
  return enrollDevice({ token:tok }, "en");
}

// ui: { open(options) -> opens Razorpay with the given options }
// Resolves { ok, reason, json }.
export function payWithServer(planId, color, openCheckout){
  return ensureDevice().then(function(d){
    if(!d.ok) return { ok:false, reason:d.reason || "login_needed" };
    return callAlerts("payOrder", { planId:planId }).then(function(o){
      if(!o.ok) return { ok:false, reason:o.json.reason || "order_failed" };
      return new Promise(function(resolve){
        openCheckout({
          key:o.json.keyId, order_id:o.json.orderId, amount:o.json.amount, currency:o.json.currency || "INR",
          name:"BreakoutPro", description:o.json.name + " Subscription", theme:{ color:color },
          handler:function(resp){
            callAlerts("payVerify", { orderId:resp.razorpay_order_id, paymentId:resp.razorpay_payment_id, signature:resp.razorpay_signature })
              .then(function(v){ resolve(v.ok ? { ok:true, json:v.json, paymentId:resp.razorpay_payment_id } : { ok:false, reason:v.json.reason || "verify_failed", paymentId:resp.razorpay_payment_id }); });
          },
          modal:{ ondismiss:function(){ resolve({ ok:false, reason:"dismissed" }); } }
        });
      });
    });
  });
}
