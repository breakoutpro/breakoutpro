// BreakoutPro - src/utils/stockLogos.js
// Dec 23 (his ask, Investing.com-style news cards): the company website of each NSE stock the
// news tagger knows (api/_lib/momentumUniverse.js NEWS_KEYS). The logo itself is served by
// GET /api/news?logo=SYM, which reads that site's icon on the server and CDN-caches it.
// A symbol with no site here, or a site with no usable icon, shows the clean initials badge.
// Shared by the server (api/news.js) and the app. Rules: no backtick, no triple-equals, ASCII only.

export var LOGO_DOMAINS = {
  RELIANCE:"ril.com", HDFCBANK:"hdfcbank.com", BHARTIARTL:"airtel.in", TCS:"tcs.com", ICICIBANK:"icicibank.com",
  SBIN:"sbi.co.in", INFY:"infosys.com", BAJFINANCE:"bajajfinserv.in", HINDUNILVR:"hul.co.in", LT:"larsentoubro.com",
  ITC:"itcportal.com", MARUTI:"marutisuzuki.com", "M&M":"mahindra.com", HCLTECH:"hcltech.com", SUNPHARMA:"sunpharma.com",
  KOTAKBANK:"kotak.com", AXISBANK:"axisbank.com", ULTRACEMCO:"ultratechcement.com", TITAN:"titancompany.in", NTPC:"ntpc.co.in",
  BAJAJFINSV:"bajajfinserv.in", ADANIPORTS:"adaniports.com", ETERNAL:"eternal.com", ONGC:"ongcindia.com", BEL:"bel-india.in",
  ADANIENT:"adanienterprises.com", POWERGRID:"powergrid.in", JSWSTEEL:"jsw.in", WIPRO:"wipro.com", TATASTEEL:"tatasteel.com",
  "BAJAJ-AUTO":"bajajauto.com", COALINDIA:"coalindia.in", NESTLEIND:"nestle.in", ASIANPAINT:"asianpaints.com", JIOFIN:"jfs.in",
  TRENT:"trentlimited.com", SBILIFE:"sbilife.co.in", HINDALCO:"hindalco.com", GRASIM:"grasim.com", EICHERMOT:"eicher.in",
  HDFCLIFE:"hdfclife.com", TECHM:"techmahindra.com", SHRIRAMFIN:"shriramfinance.in", CIPLA:"cipla.com", TATACONSUM:"tataconsumer.com",
  APOLLOHOSP:"apollohospitals.com", DRREDDY:"drreddys.com", INDIGO:"goindigo.in", MAXHEALTH:"maxhealthcare.in", TMPV:"tatamotors.com",
  PERSISTENT:"persistent.com", COFORGE:"coforge.com", MPHASIS:"mphasis.com", LUPIN:"lupin.com", AUROPHARMA:"aurobindo.com",
  ASHOKLEY:"ashokleyland.com", FEDERALBNK:"federalbank.co.in", IDFCFIRSTB:"idfcfirstbank.com", AUBANK:"aubank.in", GODREJPROP:"godrejproperties.com",
  PRESTIGE:"prestigeconstructions.com", MARICO:"marico.com", COLPAL:"colgatepalmolive.co.in", POLYCAB:"polycab.com", DIXON:"dixoninfo.com",
  VOLTAS:"voltas.com", CUMMINSIND:"cumminsindia.com", BHARATFORG:"bharatforge.com", SUZLON:"suzlon.com", YESBANK:"yesbank.in",
  TATACOMM:"tatacommunications.com", SUPREMEIND:"supreme.co.in", ASTRAL:"astralltd.com", PIIND:"piindustries.com", OBEROIRLTY:"oberoirealty.com",
  PHOENIXLTD:"thephoenixmills.com", MRF:"mrftyres.com", BALKRISIND:"bkt-tires.com", ALKEM:"alkemlabs.com", IPCALAB:"ipca.com",
  GLENMARK:"glenmarkpharma.com", BIOCON:"biocon.com", KPITTECH:"kpit.com", TATAELXSI:"tataelxsi.com", PAGEIND:"pageind.com",
  JUBLFOOD:"jubilantfoodworks.com", CONCOR:"concorindia.co.in", PETRONET:"petronetlng.in", SAIL:"sail.co.in", NMDC:"nmdc.co.in",
  CDSL:"cdslindia.com", ANGELONE:"angelone.in", IEX:"iexindia.com", CAMS:"camsonline.com", RADICO:"radicokhaitan.com",
  AMBER:"ambergroupindia.com", CYIENT:"cyient.com", BIRLASOFT:"birlasoft.com", SONATSOFTW:"sonata-software.com", ZENSARTECH:"zensar.com",
  RBLBANK:"rblbank.com", CREDITACC:"creditaccessgrameen.in", MANAPPURAM:"manappuram.com", IIFL:"iifl.com", NATCOPHARM:"natcopharma.co.in",
  GRANULES:"granulesindia.com", CESC:"cesc.co.in", NCC:"ncclimited.com", HFCL:"hfcl.com", RAILTEL:"railtel.in",
  IRCON:"ircon.org", NBCC:"nbccindia.in", HINDCOPPER:"hindustancopper.com", EIDPARRY:"eidparry.com", ZEEL:"zee.com",
  PVRINOX:"pvrcinemas.com", CHAMBLFERT:"chambalfertilisers.com", RCF:"rcfltd.com", AARTIIND:"aarti-industries.com", TRIDENT:"tridentindia.com",
  KARURVYSYA:"kvb.co.in", KEC:"kecrpg.com"
};

export function logoDomain(sym){
  var s = String(sym || "").trim().toUpperCase();
  return Object.prototype.hasOwnProperty.call(LOGO_DOMAINS, s) ? LOGO_DOMAINS[s] : "";
}

// App side: the logo address, or "" when there is no known site (initials badge then).
export function logoUrl(sym){
  return logoDomain(sym) ? "/api/news?logo=" + encodeURIComponent(String(sym).trim().toUpperCase()) : "";
}

// Up to 3 letters for the initials badge: "TCS", "HDF" for HDFCBANK, "MM" for M&M.
export function logoInitials(sym){
  var s = String(sym || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return s.slice(0, s.length <= 4 ? 4 : 3) || "?";
}

// Width of a PNG from its header (bytes 16-19), or null when the bytes are not a PNG.
export function pngWidth(bytes){
  if(!bytes || bytes.length < 24) return null;
  if(bytes[0] != 137 || bytes[1] != 80 || bytes[2] != 78 || bytes[3] != 71) return null;
  return ((bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19]) >>> 0;
}
