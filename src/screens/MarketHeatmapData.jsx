// BreakoutPro - MarketHeatmapData.jsx
// Text and pure helpers only - no stored numbers. MarketHeatmapPro reads
// live values from the shared scanner store (NIFTY 50 constituents and
// NSE sector indices), /api/scanner-data?sector=BANK (Bank Nifty
// constituents) and /api/market-mood-data (sector indices).
// Rules: no backtick, no triple-equals, ASCII only.

export var EDUCATIONAL_TEXT = {
  heatmap:"A heatmap shows many stocks or sectors at once, colored by how much each has moved, letting you scan for broad patterns quickly instead of checking each one individually.",
  changePct:"Change % shows how much a stock or index has moved from its previous close - a simple, real measure of movement, not a signal by itself.",
  sector:"Grouping stocks by sector (like IT or Pharma) shows whether a move is broad across an industry or limited to a few individual names.",
  direction:"Green tiles indicate a positive change, red indicates negative - this is a description of what already happened, not a prediction of what happens next."
};

export function generateInsight(items){
  items = items.filter(function(i){ return typeof i.chgPct=="number"; });
  var up = items.filter(function(i){ return i.chgPct>=0; }).length;
  var down = items.length-up;
  if(items.length==0) return "No data available to summarize.";
  if(up>down*1.5) return "More names are showing gains than losses in this view ("+up+" up vs "+down+" down). This describes the current snapshot only, not a prediction of future direction.";
  if(down>up*1.5) return "More names are showing losses than gains in this view ("+down+" down vs "+up+" up). This describes the current snapshot only, not a prediction of future direction.";
  return "Gains and losses are fairly balanced in this view ("+up+" up vs "+down+" down). This describes the current snapshot only, not a prediction of future direction.";
}
