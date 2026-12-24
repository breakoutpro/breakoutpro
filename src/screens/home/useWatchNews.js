import { useEffect, useState } from "react";
import { parseItems } from "../../hooks/newsParse";
import { findInstrument } from "../../market/instruments";

// BreakoutPro - home/useWatchNews.js
// Dec 24 (his ask: "Nee Watchlist News" first on Home): headlines about the first 3 stocks of the
// watchlist, from /api/news?sym=SYM&name=Company (publisher RSS + Google News search, kept only when
// the headline names the stock). One shared cache for the whole app, refreshed at most every
// 5 minutes per stock. A stock with no headline simply adds nothing.
// Rules: no backtick, no triple-equals, ASCII only.

var TTL = 5 * 60 * 1000;
var MAX_STOCKS = 3;
var cache = {};   // sym -> { at, items }

function load(sym){
  var hit = cache[sym];
  if(hit && Date.now() - hit.at < TTL) return Promise.resolve(hit.items);
  var ins = findInstrument(sym);
  var name = ins && ins.name && ins.name != sym ? ins.name : "";
  var url = "/api/news?sym=" + encodeURIComponent(sym) + (name ? "&name=" + encodeURIComponent(name) : "");
  return fetch(url).then(function(r){ return r.json(); }).then(function(j){
    var items = parseItems(j).map(function(n){ return Object.assign({}, n, { sym:n.sym || sym }); });
    cache[sym] = { at:Date.now(), items:items };
    return items;
  }).catch(function(){ return hit ? hit.items : []; });
}

export function useWatchNews(syms){
  var key = (syms || []).slice(0, MAX_STOCKS).join("|");
  var [items, setItems] = useState([]);
  useEffect(function(){
    var list = key ? key.split("|") : [];
    var stop = false;
    function run(){
      Promise.all(list.map(load)).then(function(all){
        if(stop) return;
        var out = [];
        all.forEach(function(a){ out = out.concat(a || []); });
        setItems(out);
      });
    }
    run();
    var id = setInterval(run, TTL);
    return function(){ stop = true; clearInterval(id); };
  }, [key]);
  return items;
}
