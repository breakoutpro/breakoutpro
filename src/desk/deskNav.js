// BreakoutPro - src/desk/deskNav.js
// Which part of the Pro Trader Desk to open next ("journal", "log" or
// "mentor"). The Home card sets it just before it switches to the "prodesk"
// screen; the screen reads it once when it opens.
// Rules: no backtick, no triple-equals, ASCII only.

var wanted = null;

export function requestDesk(section){ wanted = section || null; }

export function takeDesk(){
  var w = wanted;
  wanted = null;
  return w == "mentor" || w == "log" ? w : "journal";
}
