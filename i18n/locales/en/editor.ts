export default {
  "nodeBtn": "Node",
  "wireFrom": "{text} (from {node})",
  "wireCalm": "{output}, calm",
  "wireRaw": "{output}, noise and all",
  "nothing": "Nothing yet",
  "receivesList": "What this step receives",
  "receives": "{port}: comes from",
  "untitled": "My pipeline",
  "asCanvas": "Show as a diagram",
  "asList": "Show as a list",
  "more": "More options",
  "autoOff": "Runs when you say so",
  "autoOn": "Runs by itself when something changes",
  "connect": "Connect",
  "connectTitle": "Connect two nodes",
  "connectFrom": "From output",
  "connectTo": "To input",
  "connectDone": "Connected.",
  "connectInvalid": "These ports cannot be connected. Pick an output and an input of a matching type on different nodes.",
  "nodeAria": "Node {name}. Enter selects it; then arrow keys move it and Backspace deletes it.",
  "runFailed": "The pipeline could not run. Check your connection and press Run to try again.",
  "emptyTitle": "Build your first pipeline",
  "emptyIntro": "Pick an example that already works and make it yours, or describe your own and AI builds it.",
  "running": "Running…",
  "generate": "Generate with AI",
  "connectHint": "The price enters the filter with all its noise and leaves as a calm trend. Drag from an output to an input to connect; Ctrl+Z undoes.",
  "hasNodes": "You already have a pipeline open",
  "replaceHint": "Replace the current pipeline (you can undo this), or add the new one next to it.",
  "addNext": "Add next to it",
  "replaced": "Pipeline replaced.",
  "inputs": "Inputs",
  "outputs": "Outputs",
  "replace": "Replace",
  "undo": "Undo",
  "search": "Search nodes",
  "eraser": "Eraser: tap a node or a connection to delete it",
  "tutorial": "Show tutorial",
  "zoomIn": "Zoom in",
  "zoomOut": "Zoom out",
  "fitView": "Fit view",
  "lockCanvas": "Lock canvas",
  "unlockCanvas": "Unlock canvas",
  "run": "Run",
  "saveLoad": "Save/Load pipelines",
  "dismiss": "Dismiss",
  "clearConfirm": "Delete all nodes and connections?",
  "groups": {
    "input": "Input",
    "process": "Process",
    "output": "Output",
    "pro": "Pro"
  },
  "portTypes": {
    "any": "any",
    "symbol": "symbol",
    "price": "price",
    "series": "series",
    "signal": "position",
    "scalar": "number"
  },
  "noMatch": "No nodes match \"{query}\".",
  "updated": "Updated {time}",
  "errors": "{n} error | {n} errors",
  "nodesBtn": "Available nodes",
  "clearAll": "Clear All",
  "pro": "Pro",
  "proNotice": "This pipeline uses Pro nodes: {nodes}.",
  "autorunRetrying": "Server busy. Retrying in {seconds} s",
  "autorunPaused": "Auto-run paused after too many runs. Press Run to try again.",
  "templates": {
    "price-and-trend": {
      "name": "Price and trend",
      "description": "The price of a stock with its smoothed trend line from a Kalman filter."
    },
    "forecast": {
      "name": "Forecast",
      "description": "The price with a 30-day forecast band and the median estimated return over that horizon (a statistical estimate with uncertainty, not a promise)."
    },
    "valuation": {
      "name": "Valuation",
      "description": "The price against a valuation reference built from the company’s own historical P/E and P/B. A reference point, not a forecast. US-listed tickers only."
    },
    "compare-two-assets": {
      "name": "Compare two assets",
      "description": "Two stocks rebased to 100 at the start of the year, so their moves can be compared on one chart."
    }
  }
}
