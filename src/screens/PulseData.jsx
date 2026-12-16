// BreakoutPro - PulseData.jsx
// Time-aware market status + live index rows for AI Market Briefing.
// Index prices come from the shared quote store (useQuotes) and GIFT NIFTY
// from useGiftNifty; a value with no live source stays null and the screen
// says "Data unavailable". Nothing here is a stored price.
// Rules: no backticks, no triple-equals, ASCII only.
import { useQuotes } from "../market/useQuotes";
import { useGiftNifty } from "../hooks/useGiftNifty";

// Time-aware market status. Returns phase + label + color.
export function getMarketStatus(){
  var d=new Date();
  var day=d.getDay();
  var mins=d.getHours()*60+d.getMinutes();
  var weekend=(day==0||day==6);
  if(weekend){
    return {phase:"closed",label:"Market Closed",sub:"Weekend - Opens Monday 9:15 AM",dot:"#5B6472",col:"#A0A7B4"};
  }
  if(mins>=540&&mins<555){
    return {phase:"preopen",label:"Pre-Open Session",sub:"9:00 - 9:15 AM - Order matching",dot:"#F59E0B",col:"#F59E0B"};
  }
  if(mins>=555&&mins<930){
    return {phase:"live",label:"Market Live",sub:"NSE - BSE open till 3:30 PM",dot:"#22C55E",col:"#22C55E"};
  }
  if(mins>=300&&mins<540){
    return {phase:"premarket",label:"Pre-Market",sub:"Opens 9:15 AM - Check SGX, US, Crude",dot:"#F59E0B",col:"#F59E0B"};
  }
  if(mins>=930&&mins<1410){
    return {phase:"closed",label:"Market Closed",sub:"Closed at 3:30 PM - MCX till 11:30 PM",dot:"#5B6472",col:"#A0A7B4"};
  }
  return {phase:"closed",label:"Market Closed",sub:"Opens 9:15 AM tomorrow",dot:"#5B6472",col:"#A0A7B4"};
}

// Index list for the briefing: names and descriptions only, no numbers.
export var INDEX_DEFS = [
  {label:"NIFTY 50",   key:"NIFTY",     desc:"Top 50 large-cap NSE stocks"},
  {label:"SENSEX",     key:"SENSEX",    desc:"Top 30 large-cap BSE stocks"},
  {label:"BANK NIFTY", key:"BANKNIFTY", desc:"Top 12 liquid banking stocks"},
  {label:"GIFT NIFTY", key:"GIFTNIFTY", desc:"NSE IX early indicator for Nifty"},
  {label:"FIN NIFTY",  key:"FINNIFTY",  desc:"Financial services index"},
  {label:"MIDCAP",     key:"MIDCAP",    desc:"Mid-cap companies index"},
  {label:"INDIA VIX",  key:"VIX",       desc:"Market fear gauge - volatility index"}
];

var QUOTE_KEYS = INDEX_DEFS.filter(function(d){ return d.key!="GIFTNIFTY"; }).map(function(d){ return d.key; });

function num(v){ return typeof v=="number" && isFinite(v) ? v : null; }

// Live rows for INDEX_DEFS. ltp is null when no live source answered.
export function usePulseIndices(){
  var q = useQuotes(QUOTE_KEYS);
  var gift = useGiftNifty();
  return INDEX_DEFS.map(function(d){
    if(d.key=="GIFTNIFTY"){
      var gl = gift ? num(gift.ltp) : null;
      var gc = gift ? num(gift.chg) : null;
      var gp = gift ? num(gift.chgPct) : null;
      return Object.assign({}, d, { ltp:gl, pct:gp, up:gp!=null ? gp>=0 : null, chg:gc,
        prevClose:gl!=null && gc!=null ? gl-gc : null, open:null, dayHigh:null, dayLow:null, status:gl!=null ? "DELAYED" : "UNAVAILABLE", asOf:gift ? gift.asOf : null });
    }
    var r = q.quotes[d.key] || {};
    var p = num(r.changePct);
    return Object.assign({}, d, { ltp:num(r.price), pct:p, up:p!=null ? p>=0 : null, chg:num(r.change),
      prevClose:num(r.prevClose), open:num(r.open), dayHigh:num(r.high), dayLow:num(r.low), status:r.status || "UNAVAILABLE", asOf:r.asOf || null });
  });
}

export function fmtNum(v, dp){
  if(typeof v!="number" || !isFinite(v)) return "--";
  return v.toLocaleString("en-IN",{minimumFractionDigits:dp==null?2:dp, maximumFractionDigits:dp==null?2:dp});
}

export function fmtPct(v){
  if(typeof v!="number" || !isFinite(v)) return "--";
  return (v>=0?"+":"")+v.toFixed(2)+"%";
}
