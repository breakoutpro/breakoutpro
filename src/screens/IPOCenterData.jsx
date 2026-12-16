// BreakoutPro - IPOCenterData.jsx
// IPO list from /api/market?action=ipo (IndianAPI, server-side key). The provider's response
// shape is read fail-closed: a row is kept only when it names the company, and every other
// field is shown only when the response carries it. Nothing is filled in or guessed; with no
// readable rows the screen says "Data unavailable". Educational explainer text lives here too.
// Rules: no backtick, no triple-equals, ASCII only.

export var STATUSES = ["Upcoming","Open","Closed","Listed"];

// Provider list name -> status shown.
var LIST_STATUS = { upcoming:"Upcoming", active:"Open", open:"Open", ongoing:"Open", closed:"Closed", listed:"Listed", recent:"Listed" };

function str(v){ return typeof v == "string" && v.trim() ? v.trim() : (typeof v == "number" && isFinite(v) ? String(v) : null); }
function num(v){ var n = typeof v == "string" ? parseFloat(v.replace(/,/g,"")) : v; return typeof n == "number" && isFinite(n) && n > 0 ? n : null; }
function first(o, keys){ for(var i = 0; i < keys.length; i++){ var v = str(o[keys[i]]); if(v) return v; } return null; }

function readRow(o, status){
  if(!o || typeof o != "object") return null;
  var name = first(o, ["name","company_name","companyName","company"]);
  if(!name) return null;
  var lo = num(o.min_price), hi = num(o.max_price);
  var band = lo && hi ? "Rs " + lo + " - " + hi : (num(o.issue_price) ? "Rs " + num(o.issue_price) : first(o, ["price_band","priceBand"]));
  return {
    id:first(o, ["symbol"]) || name,
    company:name,
    symbol:first(o, ["symbol"]),
    status:status,
    sme:o.is_sme == true,
    priceBand:band,
    lotSize:num(o.lot_size) || num(o.lotSize),
    open:first(o, ["bidding_start_date","open_date","openDate"]),
    close:first(o, ["bidding_end_date","close_date","closeDate"]),
    listing:first(o, ["listing_date","listingDate"])
  };
}

// Normalise the provider answer into [{id, company, status, ...}]. [] when unreadable.
export function readIpoList(data){
  var out = [];
  if(!data || typeof data != "object") return out;
  Object.keys(LIST_STATUS).forEach(function(k){
    if(!Array.isArray(data[k])) return;
    data[k].forEach(function(o){ var r = readRow(o, LIST_STATUS[k]); if(r) out.push(r); });
  });
  return out;
}

export var EDUCATIONAL_TEXT = {
  whatIsIPO:"An IPO (Initial Public Offering) is the first time a private company offers its shares for sale to the general public on a stock exchange, allowing it to raise capital and become publicly traded.",
  howToApply:"IPOs are commonly applied for through a broker's app or net banking using ASBA (Application Supported by Blocked Amount), where your funds are blocked but not debited until shares are allotted.",
  risks:"IPO investing carries real risks: the company may not have a long public track record, allotment is not guaranteed even if you apply, and listing price can be below the issue price. Past IPO performance does not guarantee future results.",
  listingGains:"Listing gains refer to the difference between the issue price and the price at which shares first trade on listing day. This can be positive or negative and is never guaranteed - this app does not predict listing gains for any IPO."
};
