// BreakoutPro - GlobalMarketsData.jsx
// Names only - no stored numbers. Live values come from:
//  - /api/market-mood-data "global" group (Dow Jones, Nasdaq, Nikkei 225,
//    Hang Seng, Crude Oil WTI, Dollar Index) and its macro.natGas quote,
//  - useGiftNifty (/api/market?action=giftnifty) for Gift Nifty.
// Every other instrument listed has no connected source and shows
// "--" with a "No data source" note. Never Math.random, never a fixed figure.
// Rules: no backtick, no triple-equals, ASCII only.

// Display name -> name key in /api/market-mood-data's global group.
export var REAL_NAME_MAP = {
  "Dow Jones":"Dow Jones",
  "Nasdaq":"Nasdaq",
  "Nikkei":"Nikkei 225",
  "Hang Seng":"Hang Seng",
  "Crude Oil":"Crude Oil (WTI)",
  "Dollar Index":"Dollar Index"
};

export var REGIONS = ["US Markets","Europe","Asia","Commodities","Currency Watch"];

// Instruments per region. Names with a live source are listed in REAL_ITEMS_BY_REGION
// (or are Gift Nifty / Natural Gas, read from their own feeds); the rest show no number.
export var REGION_ITEMS = {
  "US Markets": ["Dow Jones","Nasdaq","S&P 500"],
  "Europe": ["FTSE 100","DAX","CAC 40"],
  "Asia": ["Nikkei","Hang Seng","Shanghai Composite","Gift Nifty"],
  "Commodities": ["Crude Oil","Natural Gas","Gold","Silver"],
  "Currency Watch": ["Dollar Index","USD/INR","EUR/USD","USD/JPY"]
};

export var REAL_ITEMS_BY_REGION = {
  "US Markets": ["Dow Jones","Nasdaq"],
  "Europe": [],
  "Asia": ["Nikkei","Hang Seng","Gift Nifty"],
  "Commodities": ["Crude Oil","Natural Gas"],
  "Currency Watch": ["Dollar Index"]
};

export var EDUCATIONAL_TEXT = {
  whyMatters:"Global markets matter because capital, sentiment, and news flow across borders - a large move in one major market can influence how traders elsewhere approach the next session.",
  overnightImpact:"Since global markets operate in different time zones, moves that happen overnight (relative to India) are often discussed the next morning as context for the local session's opening tone.",
  correlation:"Correlation describes how closely two markets tend to move together over time. It is not constant - it can strengthen or weaken depending on conditions, and it never guarantees a specific day's outcome."
};

export function generateInsight(items){
  var up = items.filter(function(i){ return i.chgPct!=null && i.chgPct>=0; }).length;
  var down = items.filter(function(i){ return i.chgPct!=null; }).length - up;
  if(up+down==0) return "No data available to summarize.";
  return "In this view, "+up+" instruments are showing gains and "+down+" are showing losses. This describes the current snapshot only, not a prediction of future market direction.";
}
