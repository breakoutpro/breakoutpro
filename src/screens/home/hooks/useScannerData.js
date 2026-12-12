import { useLiveScanner } from "../../../state/liveFeeds";

// BreakoutPro - home/hooks/useScannerData.js
// Home's scanner data now comes from the ONE shared live store
// (src/state/liveFeeds.js), so Home, the Scanner matrix, the breadth split
// view and AI Market Guardian never run separate fetches that could show
// different prices. Same return shape as before:
//   {state:"loading"|"ok"|"error", rows, levels, movers, breadth, sectors}
// plus scanned, generatedAt and refresh.
// Rules: no backtick, no triple-equals, ASCII only.

export function useScannerData(){
  return useLiveScanner();
}
