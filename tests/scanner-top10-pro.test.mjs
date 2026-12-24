// Live Scanner upgrade (Dec 23): top 10 by % change, Pro lock, "+ Add Any Stock"
// custom scan, at most 2 tags per card, no "Education Only" box in the header.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { byGain, topGainers, TOP_N, matrixRows } from "../src/screens/scannerModel.js";
import { parseSymbols, cleanSymbol, addToList, removeFromList, CUSTOM_MAX } from "../src/utils/scanSymbols.js";

function read(f){ return fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"); }

test("top gainers are strictly by % change, highest first, 10 at most", function(){
  var rows = [];
  for(var i = 0; i < 14; i++) rows.push({ sym:"S" + i, chgPct:(i % 2 ? -1 : 1) * i * 0.3 });
  rows.push({ sym:"NONE", chgPct:null });
  var top = topGainers(rows);
  assert.equal(TOP_N, 10);
  assert.equal(top.length, 10);
  for(var k = 1; k < top.length; k++) assert.ok(top[k - 1].chgPct >= top[k].chgPct);
  assert.equal(top[0].sym, "S12");
  assert.equal(byGain(rows)[rows.length - 1].sym, "NONE", "no % change goes last");
  assert.equal(rows[0].sym, "S0", "input is not reordered");
});

test("matrix rows keep their order input for byGain (signals no longer decide the order)", function(){
  var feed = { movers:[
    { sym:"A", ltp:100, chgPct:0.5, volRatio:3, rsi14:75, high52:101 },
    { sym:"B", ltp:100, chgPct:4.2, volRatio:1, rsi14:50 },
    { sym:"C", ltp:100, chgPct:-2, volRatio:1, rsi14:50 }
  ], results:[{ sym:"A", tags:["breakout"] }] };
  assert.deepEqual(topGainers(matrixRows(feed)).map(function(r){ return r.sym; }), ["B", "A", "C"]);
});

test("custom stock list: any NSE symbol, clean, no duplicates, capped", function(){
  assert.deepEqual(parseSymbols("tcs, M&M,,bad sym,BAJAJ-AUTO,tcs"), ["TCS", "M&M", "BAJAJ-AUTO"]);
  assert.equal(cleanSymbol("<script>"), null);
  var l = addToList([], "irfc");
  l = addToList(l, "SUZLON");
  assert.deepEqual(l, ["SUZLON", "IRFC"]);
  assert.equal(addToList(l, "IRFC"), l, "already there");
  assert.deepEqual(removeFromList(l, "IRFC"), ["SUZLON"]);
  var full = [];
  for(var i = 0; i < CUSTOM_MAX; i++) full = addToList(full, "X" + i);
  assert.equal(full.length, CUSTOM_MAX);
  assert.equal(addToList(full, "ONE"), full, "full list stays as is");
  var many = []; for(var j = 0; j < 40; j++) many.push("Y" + j);
  assert.equal(parseSymbols(many.join(",")).length, CUSTOM_MAX);
});

test("server scans custom symbols with the same rows as the main scan", function(){
  var api = read("api/scanner-data.js");
  assert.ok(api.indexOf("searchParams.get(\"symbols\")") > 0);
  assert.ok(api.indexOf("var mv = mover(list[i], data[i], true);") > 0 && api.indexOf("missing.push(list[i])") > 0);
  assert.ok(api.indexOf("import { parseSymbols } from \"../src/utils/scanSymbols.js\";") > 0);
});

test("Scanner: Pro lock for free users, add-any-stock, My Custom Scan, 2 tags, no header disclaimer box", function(){
  var sc = read("src/screens/Scanner.jsx");
  var parts = read("src/screens/scanner/ScannerParts.jsx");
  assert.ok(sc.indexOf("if(!props.isPrem) return <ScannerProLock") > 0);
  assert.ok(parts.indexOf("Pro Feature &mdash; Subscribe to Unlock Live Scanner &amp; Custom Stock Scans") > 0);
  assert.ok(parts.indexOf("props.setTab(\"sub\")") > 0);
  assert.ok(parts.indexOf("useStockSearch") > 0 && parts.indexOf("Add Any Stock") > 0);
  assert.ok(sc.indexOf("My Custom Scan (") > 0 && sc.indexOf("useCustomScan(true)") > 0);
  assert.ok(sc.indexOf("topGainers(matched, TOP_N)") > 0);
  assert.ok(sc.indexOf("var MAX_TAGS = 2;") > 0 && sc.indexOf("r.signals.slice(0, MAX_TAGS)") > 0);
  assert.ok(sc.indexOf("Education Only") < 0 && sc.indexOf("scanner-edu-note") < 0);
  assert.ok(sc.indexOf("more more") < 0 && sc.indexOf("+\" + rest") < 0, "no +N more tag toggle");
  assert.ok(sc.indexOf("scanner-free-limit") < 0, "the old free 5-row view is gone");
  assert.ok(read("src/state/customScan.js").indexOf("/api/scanner-data?symbols=") > 0);
});

test("new scanner files follow the repo rules", function(){
  ["src/screens/Scanner.jsx", "src/screens/scanner/ScannerParts.jsx", "src/state/customScan.js", "src/utils/scanSymbols.js", "src/screens/scannerModel.js"].forEach(function(f){
    var s = read(f);
    assert.ok(!/[^\x00-\x7F]/.test(s), f + " non-ascii");
    assert.ok(s.indexOf("`") < 0, f + " backtick");
    assert.ok(!/[!=]==/.test(s), f + " triple equals");
    assert.ok(s.length <= 14500, f + " is " + s.length + " bytes");
  });
});
