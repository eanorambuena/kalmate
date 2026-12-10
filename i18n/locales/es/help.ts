// Pistas en lenguaje simple "qué es / cómo leerlo" (components/help/HelpHint.vue).
// Solo descriptivo: nunca decir al lector que compre, venda o invierta.
export default {
  "readPost": "Aprende más en la guía →",
  "notAdvice": "Información educativa, no es asesoría de inversión. El comportamiento pasado no predice resultados futuros.",
  "kalman": {
    "summary": "Cómo leer este panel",
    "body": "La línea gris es el precio real. La línea verde es una \"tendencia\" suavizada que filtra el ruido diario. El área sombreada muestra dónde podría quedar el precio en los próximos días si el comportamiento reciente continúa: ancha significa incierto, angosta significa más calma. El texto bajo el gráfico muestra qué tan bien funcionaron pronósticos pasados de este tipo para esta acción, para que juzgues cuánto confiar en él.",
    "terms": [
      { "term": "Vs. tendencia", "def": "Si el precio de hoy está por encima o por debajo de la tendencia suavizada. Describe el presente; no es una predicción." },
      { "term": "Pronóstico", "def": "La estimación central del modelo para el precio en unos días. El precio real suele terminar en otro punto dentro (o fuera) de la banda." },
      { "term": "Banda 95%", "def": "El rango dentro del cual el modelo espera que el precio se mantenga unas 95 de cada 100 veces, según la volatilidad pasada." },
      { "term": "Superar \"sin cambio\"", "def": "Compara el modelo con simplemente suponer que el precio de mañana será igual al de hoy. Si no lo supera, toma el pronóstico con más cautela." }
    ]
  },
  "fundamentals": {
    "summary": "¿Qué significan estos números?",
    "body": "Estas cifras vienen de los informes oficiales de la empresa ante la SEC (el regulador del mercado de EE. UU.). Describen el negocio, no el precio de la acción.",
    "terms": [
      { "term": "EPS (UPA)", "def": "Utilidad por acción: la ganancia de la empresa dividida por el número de acciones. Negativo significa pérdida." },
      { "term": "Valor libro / acción", "def": "Lo que la empresa tiene menos lo que debe, por acción." },
      { "term": "Flujo de caja libre (FCF)", "def": "Caja que queda tras pagar operaciones e inversiones. Muestra cuánto efectivo genera el negocio." },
      { "term": "Patrimonio", "def": "Activos totales menos pasivos totales." },
      { "term": "Acciones en circulación", "def": "Cuántas acciones existen. Si aumenta con el tiempo, cada acción representa una porción menor de la empresa." }
    ]
  },
  "quote": {
    "summary": "¿Qué significan estos términos?",
    "body": "Una guía rápida de los números en la parte superior de esta página.",
    "terms": [
      { "term": "Cierre anterior", "def": "El precio al final del día hábil anterior. El cambio de hoy se mide desde ahí." },
      { "term": "Volumen", "def": "Cuántas acciones se transaron hoy. Un volumen inusualmente alto indica más actividad de lo normal." },
      { "term": "Cap. de mercado", "def": "Capitalización: precio por número de acciones, es decir, lo que el mercado valora a toda la empresa (B = mil millones, T = billón)." },
      { "term": "Máx. / Mín. 52S", "def": "El precio más alto y más bajo de las últimas 52 semanas (un año)." }
    ]
  },
  "portfolio": {
    "summary": "¿Para qué sirve esta página?",
    "body": "Sigue en un solo lugar las acciones que ya tienes. Agrega cada posición con la cantidad de acciones y el precio que pagaste, y Kalmate muestra su valor actual y tu ganancia o pérdida. Aquí no se compra ni se vende nada: es solo un registro y tu corredora no está conectada.",
    "terms": [
      { "term": "PROM. $", "def": "El precio promedio que pagaste por acción. Si compraste a distintos precios, ingresa el promedio." },
      { "term": "G/P", "def": "Ganancia o pérdida: valor actual menos lo que pagaste. Es \"no realizada\" hasta que efectivamente vendas." }
    ]
  },
  "alerts": {
    "summary": "¿Cómo funcionan las alertas?",
    "body": "Elige una acción y un nivel de precio, y Kalmate te avisa cuando el precio lo cruza mientras esta pestaña está abierta. Ejemplo: una alerta en AAPL \"sobre 250\" se activa cuando Apple cotiza sobre 250. Las alertas son recordatorios para revisar, no señales para operar."
  }
}
