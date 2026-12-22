// Dec 22 (his ask): no "NIFTY 50 stocks" wording anywhere in the app's text.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

function walk(dir, out){
  fs.readdirSync(dir).forEach(function(n){
    var p = path.join(dir, n);
    if(fs.statSync(p).isDirectory()) walk(p, out);
    else if(/\.(js|jsx)$/.test(n)) out.push(p);
  });
  return out;
}
var STOCK_WORDS = /NIFTY 50 (stock|Stock|STOCK|\\u0c38\\u0c4d\\u0c1f\\u0c3e\\u0c15|\\u0938\\u094d\\u091f\\u0949\\u0915|\\u0915\\u0947 \\u0938\\u092d\\u0940)/;

test("no NIFTY 50 stocks label in any screen text (comments aside)", function(){
  var bad = [];
  walk("src", []).forEach(function(f){
    fs.readFileSync(f, "utf8").split("\n").forEach(function(line, i){
      var t = line.trim();
      if(t.indexOf("//") == 0 || t.indexOf("{/*") == 0 || t.indexOf("*") == 0) return;
      if(STOCK_WORDS.test(line)) bad.push(f + ":" + (i + 1));
    });
  });
  assert.deepEqual(bad, []);
});

test("swing screen counts large caps without the NIFTY 50 label", function(){
  var s = fs.readFileSync("src/screens/SwingScreen.jsx", "utf8");
  assert.ok(s.indexOf("Large caps: {largeN} stocks.") > 0);
});
