// BreakoutPro - utils/dataWords.js
// Display-only wording (Dec 18). Breakout Pro is not SEBI registered, so screens
// show data words (Up / Down / Mixed), never a Bullish / Bearish verdict. The
// engines keep their internal labels; only what a person reads goes through here.
var MAP = [
  [/\bStrong Bullish\b/g, "Strong Up"], [/\bStrong Bearish\b/g, "Strong Down"],
  [/\bSTRONG BULLISH\b/g, "STRONG UP"], [/\bSTRONG BEARISH\b/g, "STRONG DOWN"],
  [/\bBullish\b/g, "Up"], [/\bBearish\b/g, "Down"], [/\bBULLISH\b/g, "UP"], [/\bBEARISH\b/g, "DOWN"],
  [/\bbullish\b/g, "up"], [/\bbearish\b/g, "down"],
  [/\bStrong Bull Trend\b/g, "Strong Uptrend"], [/\bStrong Bear Trend\b/g, "Strong Downtrend"],
  [/\bBull Trend\b/g, "Uptrend"], [/\bBear Trend\b/g, "Downtrend"]
];

export function dataWord(s){
  if(typeof s != "string") return s;
  var out = s;
  for(var i = 0; i < MAP.length; i++) out = out.replace(MAP[i][0], MAP[i][1]);
  return out;
}
