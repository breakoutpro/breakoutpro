// BreakoutPro - screens/news/newsImpact.js
// Sector Impact for the Market News side panel (Dec 23 audit): how many of today's headlines
// mention each NSE sector, next to that sector index's % change. Plain keyword match on the
// headline text, so it counts mentions, it does not judge the news.
// Rules: no backtick, no triple-equals, ASCII only.

export var SECTOR_WORDS = {
  BANK:["bank", "banks", "banking", "rbi", "nbfc", "lender", "lenders", "hdfc", "icici", "sbi", "kotak", "axis"],
  IT:["it", "infosys", "tcs", "wipro", "hcltech", "hcl", "tech mahindra", "software", "ltimindtree"],
  AUTO:["auto", "autos", "car", "cars", "vehicle", "vehicles", "maruti", "tata motors", "mahindra", "two-wheeler", "ev", "bajaj auto", "hero motocorp"],
  PHARMA:["pharma", "drug", "drugs", "usfda", "sun pharma", "cipla", "lupin", "dr reddy", "healthcare"],
  ENERGY:["oil", "gas", "energy", "power", "crude", "reliance", "ongc", "ntpc", "coal", "refiner"],
  METAL:["metal", "metals", "steel", "aluminium", "copper", "zinc", "tata steel", "hindalco", "jsw", "vedanta"],
  FMCG:["fmcg", "consumer", "hul", "hindustan unilever", "itc", "nestle", "dabur", "britannia"]
};

function esc(w){ return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

export function sectorMentions(news){
  var out = {};
  Object.keys(SECTOR_WORDS).forEach(function(k){
    var re = new RegExp("(^|[^a-z0-9])(" + SECTOR_WORDS[k].map(esc).join("|") + ")([^a-z0-9]|$)", k == "IT" ? "" : "i");
    out[k] = (news || []).filter(function(n){
      var title = (n && n.title) || "";
      // "IT" only as the capital word (not the pronoun "it").
      return k == "IT" ? /(^|[^A-Za-z])IT([^A-Za-z]|$)/.test(title) || re.test(title.toLowerCase().replace(/\bit\b/g, "")) : re.test(title);
    }).length;
  });
  return out;
}
