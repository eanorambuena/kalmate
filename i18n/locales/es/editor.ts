export default {
  "nodeBtn": "Nodo",
  "wireFrom": "{text} (de {node})",
  "wireCalm": "{output}, en calma",
  "wireRaw": "{output}, con todo su ruido",
  "nothing": "Nada todavía",
  "receivesList": "Qué recibe este paso",
  "receives": "{port}: viene de",
  "untitled": "Mi pipeline",
  "asCanvas": "Ver como diagrama",
  "asList": "Ver como lista",
  "more": "Más opciones",
  "autoOff": "Se ejecuta cuando tú quieras",
  "autoOn": "Se ejecuta solo al cambiar algo",
  "connect": "Conectar",
  "connectTitle": "Conectar dos nodos",
  "connectFrom": "Desde la salida",
  "connectTo": "A la entrada",
  "connectDone": "Conectado.",
  "connectInvalid": "Estos puertos no se pueden conectar. Elige una salida y una entrada de tipo compatible en nodos distintos.",
  "nodeAria": "Nodo {name}. Enter lo selecciona; luego las flechas lo mueven y Retroceso lo elimina.",
  "runFailed": "No se pudo ejecutar el pipeline. Revisa tu conexión y presiona Ejecutar para reintentar.",
  "emptyTitle": "Arma tu primer pipeline",
  "emptyIntro": "Elige un ejemplo que ya funciona y cámbialo a tu gusto, o describe el tuyo y la IA lo arma.",
  "running": "Ejecutando…",
  "generate": "Generar con IA",
  "connectHint": "Al filtro entra el precio con todo su ruido y sale la tendencia en calma. Arrastra desde una salida a una entrada para conectar; Ctrl+Z deshace.",
  "hasNodes": "Ya tienes un pipeline abierto",
  "replaceHint": "Reemplaza el pipeline actual (puedes deshacerlo) o agrega el nuevo al lado.",
  "addNext": "Agregar al lado",
  "replaced": "Pipeline reemplazado.",
  "inputs": "Entradas",
  "outputs": "Salidas",
  "replace": "Reemplazar",
  "undo": "Deshacer",
  "search": "Buscar nodos",
  "eraser": "Borrador: toca un nodo o una conexión para eliminarlos",
  "tutorial": "Ver tutorial",
  "zoomIn": "Acercar",
  "zoomOut": "Alejar",
  "fitView": "Ajustar a la vista",
  "lockCanvas": "Bloquear lienzo",
  "unlockCanvas": "Desbloquear lienzo",
  "run": "Ejecutar",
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
  "nodesBtn": "Nodos disponibles",
  "clearAll": "Borrar todo",
  "pro": "Pro",
  "proNotice": "Este pipeline usa nodos Pro: {nodes}.",
  "autorunRetrying": "Servidor ocupado. Reintentando en {seconds} s",
  "autorunPaused": "Autoejecución pausada por demasiadas ejecuciones. Pulsa Ejecutar para volver a intentarlo.",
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
