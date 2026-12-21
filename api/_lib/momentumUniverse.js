// BreakoutPro - api/_lib/momentumUniverse.js
// Stock lists and headline keywords for "Today's Momentum Stocks"
// (GET /api/scanner-data?universe=momentum, Dec 21, his ask).
//   large - the NIFTY 50 list scanned by api/scanner-data.js (passed in there)
//   mid   - well-known NIFTY Midcap 150 names
//   small - well-known, liquid NIFTY Smallcap 250 names
// Lists are NSE index members as of late 2025; re-check after each
// semi-annual rebalance. A symbol Yahoo does not answer is skipped, and the
// response says how many really returned candles.
// NEWS_KEYS: words that name the company in a headline (lower case). A
// symbol with no entry here is matched by its NSE symbol only (3+ letters).
// Rules: no backtick, no triple-equals, ASCII only.

export var MOMENTUM_MID = [
  "PERSISTENT","COFORGE","MPHASIS","LUPIN","AUROPHARMA","ASHOKLEY","FEDERALBNK",
  "IDFCFIRSTB","AUBANK","GODREJPROP","PRESTIGE","MARICO","COLPAL","POLYCAB",
  "DIXON","VOLTAS","CUMMINSIND","BHARATFORG","SUZLON","YESBANK","TATACOMM",
  "SUPREMEIND","ASTRAL","PIIND","OBEROIRLTY","PHOENIXLTD","MRF","BALKRISIND",
  "ALKEM","IPCALAB","GLENMARK","BIOCON","KPITTECH","TATAELXSI","PAGEIND",
  "JUBLFOOD","CONCOR","PETRONET","SAIL","NMDC"
];

export var MOMENTUM_SMALL = [
  "CDSL","ANGELONE","IEX","CAMS","RADICO","AMBER","CYIENT","BIRLASOFT",
  "SONATSOFTW","ZENSARTECH","RBLBANK","CREDITACC","MANAPPURAM","IIFL",
  "NATCOPHARM","GRANULES","CESC","NCC","HFCL","RAILTEL","IRCON","NBCC",
  "HINDCOPPER","GSPL","ZEEL","PVRINOX","CHAMBLFERT","RCF","AARTIIND",
  "TRIDENT","KARURVYSYA","JBCHEPHARM"
];

export var NEWS_KEYS = {
  RELIANCE:["reliance industries","ril"], HDFCBANK:["hdfc bank"], BHARTIARTL:["bharti airtel","airtel"],
  TCS:["tcs","tata consultancy"], ICICIBANK:["icici bank"], SBIN:["sbi","state bank of india"],
  INFY:["infosys"], BAJFINANCE:["bajaj finance"], HINDUNILVR:["hindustan unilever","hul"],
  LT:["larsen","l&t"], ITC:["itc"], MARUTI:["maruti"], "M&M":["mahindra & mahindra","m&m"],
  HCLTECH:["hcltech","hcl tech","hcl technologies"], SUNPHARMA:["sun pharma"], KOTAKBANK:["kotak mahindra bank","kotak bank"],
  AXISBANK:["axis bank"], ULTRACEMCO:["ultratech"], TITAN:["titan"], NTPC:["ntpc"],
  BAJAJFINSV:["bajaj finserv"], ADANIPORTS:["adani ports"], ETERNAL:["eternal","zomato"], ONGC:["ongc"],
  BEL:["bharat electronics"], ADANIENT:["adani enterprises"], POWERGRID:["power grid"], JSWSTEEL:["jsw steel"],
  WIPRO:["wipro"], TATASTEEL:["tata steel"], "BAJAJ-AUTO":["bajaj auto"], COALINDIA:["coal india"],
  NESTLEIND:["nestle india"], ASIANPAINT:["asian paints"], JIOFIN:["jio financial"], TRENT:["trent"],
  SBILIFE:["sbi life"], HINDALCO:["hindalco"], GRASIM:["grasim"], EICHERMOT:["eicher motors","royal enfield"],
  HDFCLIFE:["hdfc life"], TECHM:["tech mahindra"], SHRIRAMFIN:["shriram finance"], CIPLA:["cipla"],
  TATACONSUM:["tata consumer"], APOLLOHOSP:["apollo hospitals"], DRREDDY:["dr reddy","dr reddys"], INDIGO:["indigo","interglobe"],
  MAXHEALTH:["max healthcare"], TMPV:["tata motors"],
  PERSISTENT:["persistent systems"], COFORGE:["coforge"], MPHASIS:["mphasis"], LUPIN:["lupin"],
  AUROPHARMA:["aurobindo"], ASHOKLEY:["ashok leyland"], FEDERALBNK:["federal bank"], IDFCFIRSTB:["idfc first"],
  AUBANK:["au small finance","au bank"], GODREJPROP:["godrej properties"], PRESTIGE:["prestige estates"], MARICO:["marico"],
  COLPAL:["colgate"], POLYCAB:["polycab"], DIXON:["dixon"], VOLTAS:["voltas"],
  CUMMINSIND:["cummins india"], BHARATFORG:["bharat forge"], SUZLON:["suzlon"], YESBANK:["yes bank"],
  TATACOMM:["tata communications"], SUPREMEIND:["supreme industries"], ASTRAL:["astral"], PIIND:["pi industries"],
  OBEROIRLTY:["oberoi realty"], PHOENIXLTD:["phoenix mills"], MRF:["mrf"], BALKRISIND:["balkrishna industries","bkt"],
  ALKEM:["alkem"], IPCALAB:["ipca"], GLENMARK:["glenmark"], BIOCON:["biocon"],
  KPITTECH:["kpit"], TATAELXSI:["tata elxsi"], PAGEIND:["page industries"], JUBLFOOD:["jubilant foodworks"],
  CONCOR:["concor","container corporation"], PETRONET:["petronet"], SAIL:["sail","steel authority"], NMDC:["nmdc"],
  CDSL:["cdsl"], ANGELONE:["angel one"], IEX:["iex","indian energy exchange"], CAMS:["cams","computer age management"],
  RADICO:["radico"], AMBER:["amber enterprises"], CYIENT:["cyient"], BIRLASOFT:["birlasoft"],
  SONATSOFTW:["sonata software"], ZENSARTECH:["zensar"], RBLBANK:["rbl bank"], CREDITACC:["creditaccess"],
  MANAPPURAM:["manappuram"], IIFL:["iifl finance"], NATCOPHARM:["natco"], GRANULES:["granules"],
  CESC:["cesc"], NCC:["ncc ltd","ncc limited"], HFCL:["hfcl"], RAILTEL:["railtel"],
  IRCON:["ircon"], NBCC:["nbcc"], HINDCOPPER:["hindustan copper"], GSPL:["gujarat state petronet","gspl"],
  ZEEL:["zee entertainment","zeel"], PVRINOX:["pvr inox","pvr"], CHAMBLFERT:["chambal fertilisers","chambal fertilizers"], RCF:["rashtriya chemicals","rcf"],
  AARTIIND:["aarti industries"], TRIDENT:["trident ltd","trident limited"], KARURVYSYA:["karur vysya"], JBCHEPHARM:["jb chemicals"]
};

// Lower-case keywords for one symbol (its own entry, or the symbol itself).
export function newsKeysFor(sym){
  var k = NEWS_KEYS[sym];
  if(k && k.length) return k;
  var s = String(sym || "").toLowerCase();
  return s.length >= 3 ? [s] : [];
}

// Whole-word match of any keyword in a headline.
export function headlineNames(title, keys){
  if(typeof title != "string" || !keys || !keys.length) return false;
  var t = " " + title.toLowerCase().replace(/[^a-z0-9&. ]/g, " ").replace(/\s+/g, " ") + " ";
  t = t.replace(/\. /g, " ");
  for(var i = 0; i < keys.length; i++){
    if(t.indexOf(" " + keys[i] + " ") >= 0) return true;
  }
  return false;
}
