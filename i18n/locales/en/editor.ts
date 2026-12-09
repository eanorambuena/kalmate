export default {
  "connect": "Connect",
  "connectTitle": "Connect two nodes with the keyboard",
  "connectFrom": "From output",
  "connectTo": "To input",
  "connectDone": "Connected.",
  "connectInvalid": "These ports cannot be connected. Pick an output and an input of a matching type on different nodes.",
  "nodeAria": "Node {name}. Enter selects it; then arrow keys move it and Backspace deletes it.",
  "runFailed": "The pipeline could not run. Check your connection and press Run to try again.",
  "emptyTitle": "Build your first pipeline",
  "emptyIntro": "Start from a working example: it runs by itself and you can change it afterwards.",
  "running": "Running…",
  "generate": "Generate with AI",
  "describe": "Describe a pipeline and generate it with AI",
  "orTemplate": "Or start from a template",
  "templateHint": "Load a working pipeline, then change its symbol or settings. Or add nodes from the sidebar.",
  "connectHint": "Drag from an output to an input to connect · Select a node or edge and press Backspace to delete · Ctrl+Z to undo",
  "hasNodes": "Your canvas already has nodes",
  "replaceHint": "Replace the current pipeline (you can undo this), or add the new one next to it.",
  "addNext": "Add next to it",
  "replaced": "Pipeline replaced.",
  "inputs": "Inputs",
  "outputs": "Outputs",
  "replace": "Replace",
  "undo": "Undo",
  "search": "Search nodes",
  "eraser": "Eraser mode: click nodes or edges to delete them",
  "tutorial": "Show tutorial",
  "zoomIn": "Zoom in",
  "zoomOut": "Zoom out",
  "fitView": "Fit view",
  "lockCanvas": "Lock canvas",
  "unlockCanvas": "Unlock canvas",
  "run": "Run",
  "generateTitle": "Generate pipeline with AI",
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
  "nodesBtn": "Nodes",
  "clearAll": "Clear All",
  "auto": "Auto",
  "pro": "Pro",
  "proNotice": "This pipeline uses Pro nodes: {nodes}.",
  "autorunRetrying": "Server busy. Retrying in {seconds} s",
  "autorunPaused": "Auto-run paused after too many runs. Press Run to try again.",
  "seo": {
    "title": "Data Pipeline & Visual Node Editor {'|'} Kalmate",
    "description": "Build visual financial data pipelines with Kalmate's node editor. Connect indicators like SMA, EMA, Kalman filters and Z-Score, rebase assets to compare them, and add fair value or forecasts in a drag-and-drop interface. No coding required.",
    "keywords": "kalmate pipeline, financial pipeline, visual node editor, data pipeline finance, drag and drop trading, technical indicators, SMA, EMA, Kalman filter, no-code finance",
    "ogDescription": "Build visual financial data pipelines with Kalmate's node editor. Connect indicators like SMA, EMA, Kalman filters and Z-Score, and compare assets in a drag-and-drop interface.",
    "twitterTitle": "Pipeline {'|'} Kalmate",
    "twitterDescription": "Build and run visual trading pipelines in Kalmate."
  },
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
