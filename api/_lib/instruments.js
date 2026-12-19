// BreakoutPro - api/_lib/instruments.js
// Full NSE equity list (every listed stock, not just NIFTY 50) from Dhan's public
// instrument master. Server only. One download per warm function instance (12 h cache),
// and the /api/market?action=instruments response is CDN cached, so phones get it fast.
//
// Sources, in order:
//   1. Dhan compact scrip master CSV (public, no login). Gives NSE equities and stock
//      futures (to mark F&O stocks).
//   2. Dhan segment-wise list for NSE_EQ (public endpoint, smaller). Equities only.
// Columns are read by header name, so both the compact (SEM_*) and the detailed /
// segment-wise column names work. Nothing is invented: if both fail, the action says so.
// Rules: no backtick, no triple-equals, ASCII only.

var COMPACT_URL = "https://images.dhan.co/api-data/api-scrip-master.csv";
var SEGMENT_URL = "https://api.dhan.co/v2/instrument/NSE_EQ";
var TTL_MS = 12 * 60 * 60 * 1000;
var TIMEOUT_MS = 25000;
var EQ_SERIES = { EQ:1, BE:1, BZ:1, SM:1, ST:1 };

var CACHE = { at:0, body:null, pending:null };

// Column aliases: compact CSV name first, then detailed / segment-wise names.
var COLS = {
  exch:   ["SEM_EXM_EXCH_ID", "EXCH_ID"],
  seg:    ["SEM_SEGMENT", "SEGMENT"],
  id:     ["SEM_SMST_SECURITY_ID", "SECURITY_ID"],
  inst:   ["SEM_INSTRUMENT_NAME", "INSTRUMENT"],
  sym:    ["SEM_TRADING_SYMBOL", "UNDERLYING_SYMBOL", "TRADING_SYMBOL", "SYMBOL"],
  series: ["SEM_SERIES", "SERIES"],
  name:   ["SM_SYMBOL_NAME", "SYMBOL_NAME", "DISPLAY_NAME", "SEM_CUSTOM_SYMBOL"],
  under:  ["UNDERLYING_SYMBOL"]
};

// Splits one CSV line, honouring double quotes.
export function splitCsvLine(line){
  var out = [], cur = "", q = false;
  for(var i = 0; i < line.length; i++){
    var ch = line.charAt(i);
    if(q){
      if(ch == "\"" && line.charAt(i + 1) == "\""){ cur += "\""; i++; }
      else if(ch == "\"") q = false;
      else cur += ch;
    } else if(ch == "\"") q = true;
    else if(ch == ","){ out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

function indexMap(header){
  var cols = header.map(function(h){ return String(h || "").trim().toUpperCase().replace(/^\uFEFF/, ""); });
  var map = {};
  Object.keys(COLS).forEach(function(k){
    map[k] = -1;
    for(var i = 0; i < COLS[k].length; i++){
      var at = cols.indexOf(COLS[k][i]);
      if(at >= 0){ map[k] = at; break; }
    }
  });
  return map;
}

function titleCase(s){
  s = String(s || "").trim();
  if(!s) return "";
  if(s != s.toUpperCase()) return s;
  return s.toLowerCase().replace(/(^|[\s(&.-])([a-z])/g, function(m, a, b){ return a + b.toUpperCase(); })
    .replace(/\bLtd\b/g, "Ltd").replace(/\bIndia\b/g, "India");
}

// A collector that keeps only what the app needs: NSE equities and the set of
// underlyings that have stock futures (F&O stocks).
export function createCollector(){
  var map = null, eq = {}, fno = {};
  return {
    header: function(cells){ map = indexMap(cells); return map.id >= 0 && map.sym >= 0; },
    row: function(cells){
      if(!map) return;
      function get(k){ var i = map[k]; return i >= 0 && i < cells.length ? String(cells[i]).trim() : ""; }
      var exch = get("exch").toUpperCase();
      if(exch && exch != "NSE") return;
      var seg = get("seg").toUpperCase();
      var inst = get("inst").toUpperCase();
      if(inst == "FUTSTK"){
        var u = get("under") || get("sym").replace(/-[A-Za-z]{3}\d{2,4}-FUT$/, "").replace(/-FUT$/, "");
        if(u) fno[u.toUpperCase()] = 1;
        return;
      }
      if(seg && seg != "E" && seg != "NSE_EQ") return;
      if(inst && inst != "EQUITY") return;
      var series = get("series").toUpperCase();
      if(series && !EQ_SERIES[series]) return;
      var sym = get("sym").toUpperCase();
      var id = get("id");
      if(!sym || !/^\d+$/.test(id) || !/^[A-Z0-9&_-]{1,25}$/.test(sym)) return;
      if(/NSETEST$/.test(sym)) return;                 // exchange test symbols, not real stocks
      var prev = eq[sym];
      // Prefer the main EQ series row when a symbol appears in more than one series.
      if(prev && prev.series == "EQ") return;
      eq[sym] = { s:sym, n:titleCase(get("name")) || sym, id:id, series:series || "EQ" };
    },
    result: function(source){
      var items = Object.keys(eq).sort().map(function(k){
        var x = eq[k];
        return [x.s, x.n, x.id, fno[k] ? 1 : 0, x.series == "EQ" ? "" : x.series];
      });
      return { ok:items.length > 0, source:source, count:items.length, fno:items.filter(function(x){ return x[3]; }).length, fetchedAt:Date.now(), items:items };
    }
  };
}

// Streams the CSV so the big compact file never sits in memory as one string.
async function streamCsv(url, collector){
  var controller = new AbortController();
  var timer = setTimeout(function(){ controller.abort(); }, TIMEOUT_MS);
  try{
    var r = await fetch(url, { headers:{ "User-Agent":"Mozilla/5.0 BreakoutPro", "Accept":"text/csv,*/*" }, signal:controller.signal });
    if(!r.ok || !r.body) return { ok:false, reason:"http_" + r.status };
    var reader = r.body.getReader();
    var dec = new TextDecoder("utf-8");
    var buf = "", first = true, good = true;
    while(true){
      var step = await reader.read();
      if(step.done) break;
      buf += dec.decode(step.value, { stream:true });
      var nl;
      while((nl = buf.indexOf("\n")) >= 0){
        var line = buf.slice(0, nl).replace(/\r$/, "");
        buf = buf.slice(nl + 1);
        if(!line) continue;
        if(first){ first = false; good = collector.header(splitCsvLine(line)); if(!good){ try{ reader.cancel(); }catch(e){} return { ok:false, reason:"bad_header" }; } continue; }
        collector.row(splitCsvLine(line));
      }
    }
    if(buf.trim() && !first) collector.row(splitCsvLine(buf.replace(/\r$/, "")));
    return { ok:true };
  }catch(e){
    return { ok:false, reason:e && e.name == "AbortError" ? "timeout" : "network" };
  }finally{
    clearTimeout(timer);
  }
}

async function download(){
  var c1 = createCollector();
  var r1 = await streamCsv(COMPACT_URL, c1);
  var out1 = r1.ok ? c1.result("dhan_scrip_master") : null;
  if(out1 && out1.count > 500) return out1;
  var c2 = createCollector();
  var r2 = await streamCsv(SEGMENT_URL, c2);
  var out2 = r2.ok ? c2.result("dhan_nse_eq_list") : null;
  if(out2 && out2.count > 500) return out2;
  return { ok:false, reason:"instrument_list_unavailable", detail:[r1.reason || "few_rows", r2.reason || "few_rows"] };
}

export async function getInstruments(){
  if(CACHE.body && Date.now() - CACHE.at < TTL_MS) return CACHE.body;
  if(CACHE.pending) return CACHE.pending;
  CACHE.pending = download().then(function(body){
    if(body.ok){ CACHE.body = body; CACHE.at = Date.now(); }
    CACHE.pending = null;
    return body.ok ? body : (CACHE.body || body);
  }, function(){
    CACHE.pending = null;
    return CACHE.body || { ok:false, reason:"instrument_list_unavailable" };
  });
  return CACHE.pending;
}

// Symbol -> Dhan security id (NSE_EQ). Null when the symbol is not listed.
export async function securityIdFor(sym){
  var list = await getInstruments();
  if(!list || !list.ok) return null;
  var s = String(sym || "").toUpperCase();
  var lo = 0, hi = list.items.length - 1;
  while(lo <= hi){
    var mid = (lo + hi) >> 1;
    var k = list.items[mid][0];
    if(k == s) return list.items[mid][2];
    if(k < s) lo = mid + 1; else hi = mid - 1;
  }
  return null;
}

// Same lookup, but only from a list already in memory (never starts a download). Used by the quote
// path so a cold instance does not wait for the instrument file. Null when not loaded or not listed.
export function securityIdForCached(sym){
  var list = CACHE.body;
  if(!list || !list.ok) return null;
  var s = String(sym || "").toUpperCase();
  var lo = 0, hi = list.items.length - 1;
  while(lo <= hi){
    var mid = (lo + hi) >> 1;
    var k = list.items[mid][0];
    if(k == s) return list.items[mid][2];
    if(k < s) lo = mid + 1; else hi = mid - 1;
  }
  return null;
}
