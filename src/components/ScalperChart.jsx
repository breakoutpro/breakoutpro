import { useState, useEffect } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { normalizeSymbol, loadScalperData, levelsFromCandles } from "../state/scalperLevels";
import { priorDayLines } from "../screens/stock/stockPulseModel.js";
import ProChart from "./ProChart";

// BreakoutPro - components/ScalperChart.jsx
// Dec 23 (his ask): the ONE candlestick chart of the app. Scalper Mode, Range Intelligence (the
// stock view), the Multi-TF station and every stock opened from Scanner or Markets draw this same
// component, so candles, levels and timeframes are identical everywhere:
//   - candles + live ticks: ProChart (market/chartDatafeed.js, Angel One / Dhan / backup feed)
//   - prior-day CPR (TC / P / BC / R1 / S1) and PDH / PDL: state/scalperLevels.js (/api/history
//     daily candles), or for an index option premium from the chart's own candles
//   - VWAP, EMA 20 / 50 and the one-tap level chips: ProChart quick row
//   - timeframe: ProChart's own saved timeframe (one key on this device), unless tf is given
// props: symbol, height | fill, compact, tf, legendExtra, left, overlays, onTf, onData (passed to
//        ProChart), onLevels(levels) - the prior-day levels
//        (ltp, chgPct, prevHigh, prevLow, prevClose, cpr ...) for the caller's own side panels.
// Rules: no backtick, no triple-equals, ASCII only.

export function useScalperLevels(symbol){
  var sel = normalizeSymbol(symbol);
  var [daily, setDaily] = useState({ key:null, state:"loading", d:null });
  useEffect(function(){
    var cancelled = false;
    if(sel.option){ setDaily({ key:sel.key, state:"ok", d:null }); return; }
    setDaily({ key:sel.key, state:"loading", d:null });
    loadScalperData(sel).then(function(res){ if(!cancelled) setDaily({ key:sel.key, state:res.daily ? "ok" : "error", d:res.daily }); })
      .catch(function(){ if(!cancelled) setDaily({ key:sel.key, state:"error", d:null }); });
    return function(){ cancelled = true; };
  }, [sel.key]);
  return { sel:sel, daily:daily.key == sel.key ? daily : { key:sel.key, state:"loading", d:null } };
}

export default function ScalperChart(props){
  var c = useTheme().c;
  var lv = useScalperLevels(props.symbol);
  var sel = lv.sel;
  var [optLevels, setOptLevels] = useState(null);
  useEffect(function(){ setOptLevels(null); }, [sel.key]);
  var levels = sel.option ? optLevels : lv.daily.d;
  var loading = !sel.option && lv.daily.state == "loading";
  var onLevels = props.onLevels;
  useEffect(function(){ if(onLevels) onLevels(levels, loading); }, [levels, loading]);
  var ch = levels ? levels.chgPct : null;
  var dayChg = ("legendExtra" in props) ? props.legendExtra : (ch == null ? null : (
    <span style={{ fontWeight:800, color:ch >= 0 ? c.up : c.down }}>{(ch >= 0 ? "+" : "") + ch.toFixed(2) + "%"}</span>
  ));
  return (
    <ProChart key={sel.key + (props.tf ? "|" + props.tf : "")} symbol={sel.key} tf={props.tf} fill={!!props.fill} height={props.fill ? undefined : (props.height || 360)}
      quick={true} compact={!!props.compact} legendExtra={dayChg}
      left={props.left} overlays={props.overlays} onTf={props.onTf}
      onData={sel.option || props.onData ? function(k){ if(sel.option) setOptLevels(levelsFromCandles(k)); if(props.onData) props.onData(k); } : null}
      levels={priorDayLines(levels, c)}/>
  );
}
