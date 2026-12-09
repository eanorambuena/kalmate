export default {
  "connect": "Conectar",
  "connectTitle": "Conectar dos nodos con el teclado",
  "connectFrom": "Desde la salida",
  "connectTo": "A la entrada",
  "connectDone": "Conectado.",
  "connectInvalid": "Estos puertos no se pueden conectar. Elige una salida y una entrada de tipo compatible en nodos distintos.",
  "nodeAria": "Nodo {name}. Enter lo selecciona; luego las flechas lo mueven y Retroceso lo elimina.",
  "runFailed": "No se pudo ejecutar el pipeline. Revisa tu conexión y presiona Ejecutar para reintentar.",
  "emptyTitle": "Arma tu primer pipeline",
  "emptyIntro": "Parte de un ejemplo que funciona: se ejecuta solo y luego puedes cambiarlo.",
  "running": "Ejecutando…",
  "generate": "Generar con IA",
  "describe": "Describe un pipeline y genéralo con IA",
  "orTemplate": "O empieza desde una plantilla",
  "templateHint": "Carga un pipeline que funcione y luego cambia su símbolo o ajustes. O agrega nodos desde la barra lateral.",
  "connectHint": "Arrastra desde una salida a una entrada para conectar · Selecciona un nodo o conexión y presiona Retroceso para eliminar · Ctrl+Z para deshacer",
  "hasNodes": "Tu lienzo ya tiene nodos",
  "replaceHint": "Reemplaza el pipeline actual (puedes deshacerlo) o agrega el nuevo al lado.",
  "addNext": "Agregar al lado",
  "replaced": "Pipeline reemplazado.",
  "inputs": "Entradas",
  "outputs": "Salidas",
  "replace": "Reemplazar",
  "undo": "Deshacer",
  "search": "Buscar nodos",
  "eraser": "Modo borrador: haz clic en nodos o conexiones para eliminarlos",
  "tutorial": "Ver tutorial",
  "zoomIn": "Acercar",
  "zoomOut": "Alejar",
  "fitView": "Ajustar a la vista",
  "lockCanvas": "Bloquear lienzo",
  "unlockCanvas": "Desbloquear lienzo",
  "run": "Ejecutar",
  "generateTitle": "Generar pipeline con IA",
  "saveLoad": "Guardar/cargar pipelines",
  "dismiss": "Cerrar",
  "clearConfirm": "¿Eliminar todos los nodos y conexiones?",
  "groups": {
    "input": "Entrada",
    "process": "Proceso",
    "output": "Salida",
    "pro": "Pro"
  },
  "portTypes": {
    "any": "cualquiera",
    "symbol": "símbolo",
    "price": "precio",
    "series": "serie",
    "signal": "posición",
    "scalar": "número"
  },
  "noMatch": "Ningún nodo coincide con \"{query}\".",
  "updated": "Actualizado {time}",
  "errors": "{n} error | {n} errores",
  "nodesBtn": "Nodos",
  "clearAll": "Borrar todo",
  "auto": "Automático",
  "pro": "Pro",
  "proNotice": "Este pipeline usa nodos Pro: {nodes}.",
  "autorunRetrying": "Servidor ocupado. Reintentando en {seconds} s",
  "autorunPaused": "Autoejecución pausada por demasiadas ejecuciones. Pulsa Ejecutar para volver a intentarlo.",
  "seo": {
    "title": "Pipeline de datos y editor visual de nodos {'|'} Kalmate",
    "description": "Crea pipelines visuales de datos financieros con el editor de nodos de Kalmate. Conecta indicadores como SMA, EMA, filtros de Kalman y Z-Score, rebasa activos para compararlos y agrega valor razonable o pronósticos arrastrando y soltando. Sin programar.",
    "keywords": "pipeline kalmate, pipeline financiero, editor visual de nodos, pipeline de datos finanzas, arrastrar y soltar, indicadores técnicos, SMA, EMA, filtro de Kalman, finanzas sin código",
    "ogDescription": "Crea pipelines visuales de datos financieros con el editor de nodos de Kalmate. Conecta indicadores como SMA, EMA, filtros de Kalman y Z-Score, y compara activos arrastrando y soltando.",
    "twitterTitle": "Pipeline {'|'} Kalmate",
    "twitterDescription": "Crea y ejecuta pipelines visuales de análisis en Kalmate."
  },
  "templates": {
    "price-and-trend": {
      "name": "Precio y tendencia",
      "description": "El precio de una acción con su línea de tendencia suavizada por un filtro de Kalman."
    },
    "forecast": {
      "name": "Pronóstico",
      "description": "El precio con una banda de pronóstico a 30 días y el retorno mediano estimado en ese horizonte (una estimación estadística con incertidumbre, no una promesa)."
    },
    "valuation": {
      "name": "Valoración",
      "description": "El precio frente a una referencia de valoración construida con los P/U y P/VL históricos de la propia empresa. Es un punto de referencia, no un pronóstico. Solo tickers que cotizan en EE. UU."
    },
    "compare-two-assets": {
      "name": "Comparar dos activos",
      "description": "Dos acciones rebasadas a 100 al inicio del año, para comparar sus movimientos en un solo gráfico."
    }
  }
}
