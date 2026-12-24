// BreakoutPro - src/market/QuoteBadge.jsx
// The one freshness badge for a quote: LIVE / DELAYED / STALE / UNAVAILABLE, the provider delay when
// it is known, and the quote's own timestamp. Colours are status colours, never green/red (those stay
// reserved for price direction). Text is translated in all five app languages (md.* keys).
// Rules: no backtick, no triple-equals, ASCII only.
import { useTheme } from "../theme/ThemeProvider";
import { t, useLang } from "../i18n/translations";
import { istStamp } from "../state/marketTickerModel";
import { priceStamp } from "./priceStamp.js";

export function badgeText(q, noTime){
  if(!q || q.price == null || q.status == "UNAVAILABLE") return t("md.unavail", "Unavailable");
  // Dec 24 (his ask): "Live \u2022 09:42" or "Close \u2022 23 Dec" beside every price (market/priceStamp.js).
  var ps = priceStamp(q);
  if(ps.kind == "live" || ps.kind == "close") return ps.text;
  if(q.status == "STALE") return t("md.stale", "Stale");
  // Dec 23 audit: this line used to run the return even when the delay was unknown, which printed
  // "Updated undefined min ago" under GIFT NIFTY. Minutes only when the delay is known; otherwise
  // the clean "Last update HH:MM" from the quote's own time.
  if(q.delayKnown && q.delayedBySec > 0){
    var mins = Math.max(1, Math.round(q.delayedBySec / 60));
    return t("md.delayed_min", { n:mins }) || ("Updated " + mins + " min ago");
  }
  var hm = stampOf(q.asOf);
  return t("md.delayed", "Last update") + (hm && !noTime ? " " + hm : "");
}

// asOf may be epoch ms or an ISO / date string (GIFT NIFTY feed). Returns "HH:MM" (IST) or null.
export function stampOf(asOf){
  var ms = typeof asOf == "number" ? asOf : (asOf ? Date.parse(asOf) : NaN);
  if(!isFinite(ms)) return null;
  return istStamp(ms, Date.now());
}

export default function QuoteBadge(props){
  var theme = useTheme(); useLang();
  var c = theme.c, q = props.quote;
  var st = q && q.price != null ? q.status : "UNAVAILABLE";
  var col = st == "LIVE" ? c.blue : (st == "DELAYED" ? c.warn : c.text3);
  var kind = priceStamp(q).kind;
  var hm = q && st != "UNAVAILABLE" && kind != "live" && kind != "close" ? stampOf(q.asOf) : null;
  var stamp = hm ? t("md.asof", { t:hm }) : "";
  return (
    <span title={t("md.delay_note", "Each price shows the time it was last updated.")}
          style={{display:"inline-flex",alignItems:"center",gap:4,fontSize:props.size || 11,fontWeight:700,color:col,whiteSpace:"nowrap"}}>
      <span aria-hidden="true" style={{width:6,height:6,borderRadius:"50%",background:col,display:"inline-block"}}></span>
      {badgeText(q, !props.compact && !!stamp)}{stamp && !props.compact ? " \u00B7 " + stamp : ""}
    </span>
  );
}
