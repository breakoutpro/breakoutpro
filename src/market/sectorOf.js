import { SECTOR_STOCKS } from "../../api/_lib/sectorMembers.js";

// BreakoutPro - market/sectorOf.js
// Short sector name of an NSE stock for the flat quote rows ("NSE &bull; IT"), from the
// one shared sector list (api/_lib/sectorMembers.js, also used by the Sector view and
// the Range Intelligence badge). A stock in no list gets null, so the row shows "NSE" only.
// Rules: no backtick, no triple-equals, ASCII only.

var SHORT = { "BANK":"Banks", "IT":"IT", "AUTO":"Auto", "PHARMA":"Pharma", "FMCG":"FMCG", "METAL":"Metal",
  "REALTY":"Realty", "ENERGY":"Energy", "PSU BANK":"PSU Bank" };

export function sectorOf(sym){
  var s = String(sym || "").toUpperCase();
  var keys = Object.keys(SECTOR_STOCKS);
  for(var i = 0; i < keys.length; i++){
    if(SECTOR_STOCKS[keys[i]].indexOf(s) >= 0) return SHORT[keys[i]] || keys[i];
  }
  return null;
}

// "09:45:12" (IST) from epoch ms, or "" when there is no real time.
export function istClock(ms){
  if(typeof ms != "number" || !isFinite(ms) || ms <= 0) return "";
  try{ return new Date(ms).toLocaleTimeString("en-GB", { hour:"2-digit", minute:"2-digit", second:"2-digit", hour12:false, timeZone:"Asia/Kolkata" }); }catch(e){ return ""; }
}

// "09:45:12 | NSE &bull; IT" style subtitle parts: { time, venue }.
export function quoteSubtitle(ms, sym, venue){
  var sec = sym ? sectorOf(sym) : null;
  return { time:istClock(ms), venue:(venue || "NSE") + (sec ? " \u2022 " + sec : "") };
}
