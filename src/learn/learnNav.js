// BreakoutPro - src/learn/learnNav.js
// Which Learn module to open next. The Home "Learn" mode sets it just before
// it switches to the "learn" screen; the Learn screen reads it once when it
// opens, so a beginner lands straight in that module.
// Rules: no backtick, no triple-equals, ASCII only.

var IDS = { priceaction:1, scalping:1, greeks:1, risk:1 };
var wanted = null;

export function requestLearnModule(id){ wanted = IDS[id] ? id : null; }

export function takeLearnModule(){
  var w = wanted;
  wanted = null;
  return w;
}
