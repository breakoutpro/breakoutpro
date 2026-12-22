// BreakoutPro - api/_lib/sectorMembers.js
// Main constituents of the NSE sector indices the app tracks (NSE lists as of late 2025; re-check
// after each semi-annual rebalance). One list for the whole app: the Sector view
// (api/scanner-data.js ?sector=) and the Range Intelligence sector badge (api/_lib/stockProfile.js).
// A stock that is not in any list gets no index badge; the screen then shows the sector Yahoo
// Finance reports, or "Data unavailable". Rules: no backtick, no triple-equals, ASCII only.

export var SECTOR_STOCKS = {
  "BANK": ["HDFCBANK","ICICIBANK","SBIN","KOTAKBANK","AXISBANK","INDUSINDBK","BANKBARODA","FEDERALBNK","IDFCFIRSTB","PNB","AUBANK","CANBK"],
  "IT": ["TCS","INFY","HCLTECH","WIPRO","TECHM","LTIM","PERSISTENT","COFORGE","MPHASIS","OFSS"],
  "AUTO": ["M&M","MARUTI","BAJAJ-AUTO","EICHERMOT","TMPV","TVSMOTOR","HEROMOTOCO","ASHOKLEY","BHARATFORG","BOSCHLTD","MOTHERSON","TIINDIA","BALKRISIND","MRF","EXIDEIND"],
  "PHARMA": ["SUNPHARMA","CIPLA","DRREDDY","DIVISLAB","LUPIN","AUROPHARMA","ZYDUSLIFE","TORNTPHARM","ALKEM","MANKIND","GLENMARK","BIOCON","LAURUSLABS","IPCALAB"],
  "FMCG": ["HINDUNILVR","ITC","NESTLEIND","BRITANNIA","TATACONSUM","GODREJCP","DABUR","MARICO","COLPAL","VBL","UNITDSPR","RADICOKHAITAN","PATANJALI","EMAMILTD"],
  "METAL": ["TATASTEEL","JSWSTEEL","HINDALCO","VEDL","JINDALSTEL","SAIL","NMDC","HINDZINC","NATIONALUM","APLAPOLLO","JSL","ADANIENT","HINDCOPPER","LLOYDSME"],
  "REALTY": ["DLF","GODREJPROP","LODHA","OBEROIRLTY","PHOENIXLTD","PRESTIGE","BRIGADE","SOBHA","ANANTRAJ"],
  "ENERGY": ["RELIANCE","NTPC","ONGC","POWERGRID","COALINDIA","TATAPOWER","BPCL","IOC","GAIL","ADANIGREEN","ADANIPOWER","NHPC","JSWENERGY","OIL"],
  "PSU BANK": ["SBIN","BANKBARODA","PNB","CANBK","UNIONBANK","INDIANB","BANKINDIA","IOB","CENTRALBK","UCOBANK","MAHABANK","PSB"]
};

export var SECTOR_INDEX_NAME = {
  "BANK":"Nifty Bank", "IT":"Nifty IT", "AUTO":"Nifty Auto", "PHARMA":"Nifty Pharma", "FMCG":"Nifty FMCG",
  "METAL":"Nifty Metal", "REALTY":"Nifty Realty", "ENERGY":"Nifty Energy", "PSU BANK":"Nifty PSU Bank"
};

// Names of the sector indices a stock belongs to, e.g. sectorIndexesOf("SBIN") -> ["Nifty Bank", "Nifty PSU Bank"].
export function sectorIndexesOf(sym){
  var s = String(sym || "").toUpperCase();
  var out = [];
  Object.keys(SECTOR_STOCKS).forEach(function(k){ if(SECTOR_STOCKS[k].indexOf(s) >= 0) out.push(SECTOR_INDEX_NAME[k]); });
  return out;
}
