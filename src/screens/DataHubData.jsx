// BreakoutPro - src/screens/DataHubData.jsx
// Data Hub categories built from the app's live sources only:
//  - indices: useQuotes + useGiftNifty (via usePulseIndices)
//  - mood: shared market-mood feed; breadth, sectors: NIFTY 50 scanner store
//  - FII / DII: NSE daily report (fiiDiiFeed)
//  - options: NIFTY option-chain snapshot
//  - global, crude, natural gas: market-mood feed (delayed USD quotes)
// A value with no live source reads "Data unavailable". Nothing is invented.
// Rules: no backtick, no triple-equals, ASCII only.

import { usePulseIndices, fmtNum, fmtPct } from "./PulseData";
import { useScannerData } from "./home/hooks/useScannerData";
import { useSharedMood } from "../state/sharedMood";
import { useFiiDii, fmtCr } from "../state/fiiDiiFeed";
import { useOptionChainSnapshot } from "../hooks/useOptionChainSnapshot";

var NA = "Data unavailable";

function num(v){ return typeof v=="number" && isFinite(v) ? v : null; }
function na(label){ return {label:label, value:NA, sub:"No live source", up:null}; }
function pctItem(label, ltp, pct, dp){
  if(num(ltp)==null) return na(label);
  return {label:label, value:fmtNum(ltp, dp), sub:num(pct)!=null ? fmtPct(pct) : "--", up:num(pct)!=null ? pct>=0 : null};
}
function link(label, sub, to){ return {label:label, value:"View", sub:sub, link:to}; }

function useDataHubCategories(){
  var idx = usePulseIndices();
  var scan = useScannerData();
  var mm = useSharedMood();
  var fd = useFiiDii();
  var oc = useOptionChainSnapshot("NIFTY");

  var data = mm && mm.data ? mm.data : null;
  var mood = mm && mm.mood && mm.mood.score!=null ? mm.mood : null;
  var br = scan.breadth || null;
  var fii = fd.state=="live" && fd.data ? fd.data.fii : null;
  var dii = fd.state=="live" && fd.data ? fd.data.dii : null;
  var s = oc.state=="ok" ? oc.summary : null;
  var gItems = data && data.global && data.global.status!="UNAVAILABLE" && data.global.items ? data.global.items : [];
  var ng = data && data.macro && data.macro.natGas ? data.macro.natGas : null;

  function g(name){
    for(var i=0;i<gItems.length;i++){ if(gItems[i].name==name) return gItems[i]; }
    return null;
  }
  function gItem(label, name){
    var it = g(name);
    return it ? pctItem(label, it.ltp, it.chgPct) : na(label);
  }
  function flow(label, x){
    if(!x || num(x.net)==null) return na(label);
    return {label:label, value:fmtCr(x.net, true)+" Cr", sub:x.net>=0 ? "Net Buy" : "Net Sell", up:x.net>=0};
  }

  var netFlow = fii && dii && num(fii.net)!=null && num(dii.net)!=null ? fii.net+dii.net : null;

  var sectorItems = (scan.sectors || []).filter(function(x){ return num(x.chgPct)!=null; }).map(function(x){
    return {label:x.sym, value:fmtPct(x.chgPct), sub:"NIFTY "+x.sym, up:x.chgPct>=0};
  });

  return [
    {id:"market",title:"Market Overview",icon:"&#127968;",items:idx.map(function(r){ return pctItem(r.label, r.ltp, r.pct); })},
    {id:"sentiment",title:"Market Sentiment",icon:"&#128522;",items:[
      mood ? {label:"Market Mood", value:mood.label, sub:"Score "+mood.score, up:null} : na("Market Mood"),
      br ? {label:"Advance/Decline", value:br.adv+" / "+br.dec, sub:"NIFTY 50 stocks", up:br.adv>=br.dec} : na("Advance/Decline"),
    ]},
    {id:"fiidii",title:"FII / DII Data",icon:"&#127974;",items:[
      flow("FII Cash", fii),
      flow("DII Cash", dii),
      netFlow!=null ? {label:"Net Flow", value:fmtCr(netFlow, true)+" Cr", sub:fd.data && fd.data.date ? fd.data.date : "Latest day", up:netFlow>=0} : na("Net Flow"),
    ]},
    {id:"movers",title:"Market Movers",icon:"&#128200;",items:[
      link("Top Gainers","Best performers","markets"),
      link("Top Losers","Worst performers","markets"),
      link("Most Active","By trade count","markets"),
      link("52W High / Low","New highs and lows","markets"),
    ]},
    {id:"breakout",title:"Breakout Data",icon:"&#128293;",items:[
      link("Breakout Stocks","Resistance crossed","scan"),
      link("Breakdown Stocks","Support broken","scan"),
      link("Gap Up / Down","Opening gaps","scan"),
      link("Volume Spike","Unusual activity","scan"),
    ]},
    {id:"technical",title:"Technical Signals",icon:"&#128202;",items:[
      link("RSI Scan","RSI extremes","scan"),
      link("MACD Scan","Signal crosses","scan"),
      link("Supertrend","Trend flips","scan"),
      link("ORB","Opening range break","scan"),
    ]},
    {id:"options",title:"Options Data",icon:"&#127974;",items:[
      s && num(s.pcr)!=null ? {label:"PCR (OI)", value:s.pcr.toFixed(2), sub:"NIFTY", up:null} : na("PCR (OI)"),
      s && num(s.maxPain)!=null ? {label:"Max Pain", value:fmtNum(s.maxPain, 0), sub:"NIFTY", up:null} : na("Max Pain"),
      s && s.callWall && num(s.callWall.strike)!=null ? {label:"Highest Call OI", value:fmtNum(s.callWall.strike, 0), sub:"NIFTY strike", up:null} : na("Highest Call OI"),
      s && s.putWall && num(s.putWall.strike)!=null ? {label:"Highest Put OI", value:fmtNum(s.putWall.strike, 0), sub:"NIFTY strike", up:null} : na("Highest Put OI"),
      link("OI Buildup","Long / short buildup","oi"),
    ]},
    {id:"global",title:"Global Markets",icon:"&#127757;",items:[
      gItem("Dow Jones","Dow Jones"),
      gItem("Nasdaq","Nasdaq"),
      gItem("Nikkei 225","Nikkei 225"),
      gItem("Hang Seng","Hang Seng"),
      gItem("Dollar Index","Dollar Index"),
    ]},
    {id:"commodities",title:"Commodities",icon:"&#129747;",items:[
      na("Gold (MCX)"),
      na("Silver (MCX)"),
      gItem("Crude Oil (WTI, USD)","Crude Oil (WTI)"),
      ng ? pctItem("Natural Gas (USD)", ng.ltp, ng.chgPct) : na("Natural Gas (USD)"),
    ]},
    {id:"currency",title:"Currency",icon:"&#128176;",items:[
      na("USD/INR"),
    ]},
    {id:"news",title:"News Data",icon:"&#128240;",items:[
      link("Market News","Latest updates","news"),
    ]},
    {id:"sector",title:"Sector Data",icon:"&#127981;",items:sectorItems.length ? sectorItems : [na("Sectors")]},
    {id:"events",title:"Events",icon:"&#128197;",items:[
      link("Economic Calendar","Upcoming events","econcalendar"),
      link("IPO Center","IPO list","ipo"),
    ]},
    {id:"alerts",title:"Smart Alerts",icon:"&#128276;",items:[
      {label:"Price Alerts",value:"Manage",sub:"Set custom levels",link:"alerts"},
      {label:"Breakout Alerts",value:"Manage",sub:"Auto-detect",link:"alerts"},
    ]},
  ];
}

export { useDataHubCategories };
