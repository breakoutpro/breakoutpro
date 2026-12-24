import ProHomeTerminal from "./ProHomeTerminal";

// BreakoutPro - EquityHomeTablet.jsx
// Thin wrapper: Tablet uses the shared Market Intelligence Home (same theme, same
// features as Laptop/Desktop/Tablet). All logic lives in ProHomeTerminal.jsx.
// Rules: no backtick, no triple-equals, ASCII.

export default function EquityHomeTablet(props){
  return <ProHomeTerminal variant="tablet" news={props.news} setTab={props.setTab} onScalp={props.onScalp} onStock={props.onStock} onOptions={props.onOptions} user={props.user} onLogin={props.onLogin} isPrem={props.isPrem} isAdmin={props.isAdmin} onMenu={props.onMenu}/>;
}
