<template>
  <div class="prose prose-invert max-w-none text-soft leading-relaxed space-y-4">
    <p class="text-lg">
      Una terminal financiera reúne datos de mercado en tiempo real, análisis y herramientas en una sola interfaz. Las terminales profesionales como Bloomberg Terminal cuestan <strong class="text-ink">más de US$24.000 al año</strong> por usuario.
    </p>

    <p>
      Kalmate ofrece las mismas capacidades básicas — cotizaciones en vivo, gráficos, seguimiento de portafolio, screener y alertas — directamente en tu navegador, a <strong class="text-ink">costo cero</strong> y sin registrarte.
    </p>

    <div class="bg-panel border border-line rounded-xl p-6 my-8">
      <p class="text-accent text-sm font-mono tracking-widest mb-3">COMPARACIÓN DE COSTOS</p>
      <div class="grid grid-cols-2 gap-4 text-sm">
        <div class="bg-sky rounded-lg p-4 border border-line">
          <div class="text-mute mb-1">Bloomberg Terminal</div>
          <div class="text-ink text-2xl font-bold">$24,000</div>
          <div class="text-mute text-xs">al año, por usuario</div>
        </div>
        <div class="bg-sky rounded-lg p-4 border border-accent/30">
          <div class="text-mute mb-1">Kalmate</div>
          <div class="text-accent text-2xl font-bold">$0</div>
          <div class="text-mute text-xs">para siempre, usuarios ilimitados</div>
        </div>
      </div>
    </div>

    <h2 class="text-2xl font-bold text-ink mt-8 mb-4">¿Qué datos cubre Kalmate?</h2>
    <p>
      Kalmate sigue <strong class="text-ink">29 símbolos clave</strong> en <strong class="text-ink">6 clases de activos</strong> desde el primer momento, con búsqueda completa de miles más a través de Yahoo Finance:
    </p>

    <div class="bg-panel border border-line rounded-xl p-6 my-6">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <div>
          <h3 class="text-accent font-bold mb-2">Acciones</h3>
          <div class="text-soft space-y-1">
            <div>SPY, QQQ, AAPL, MSFT, GOOGL, AMZN, NVDA, META, TSLA</div>
          </div>
        </div>
        <div>
          <h3 class="text-accent font-bold mb-2">Índices</h3>
          <div class="text-soft space-y-1">
            <div>S&P 500 (^GSPC), NASDAQ (^IXIC), DOW (^DJI), NIKKEI 225 (^N225)</div>
          </div>
        </div>
        <div>
          <h3 class="text-accent font-bold mb-2">Divisas y bonos</h3>
          <div class="text-soft space-y-1">
            <div>USD/EUR, USD/CLP, USD/BRL, US 10Y (^TNX), US 30Y (^TYX), US 5Y (^FVX)</div>
          </div>
        </div>
        <div>
          <h3 class="text-accent font-bold mb-2">Materias primas y cripto</h3>
          <div class="text-soft space-y-1">
            <div>Oro (GC=F), Plata (SI=F), Petróleo crudo (CL=F), Bitcoin (BTC-USD), Ethereum (ETH-USD)</div>
          </div>
        </div>
      </div>
    </div>

    <h2 class="text-2xl font-bold text-ink mt-8 mb-4">Pruébalo ahora: mira moverse a AAPL en tiempo real</h2>
    <p>
      Abre ahora mismo la <NuxtLink to="/terminal/stock/AAPL" class="text-accent hover:underline">página de AAPL en Kalmate</NuxtLink>. Verás el precio actual, la variación diaria y un gráfico de velas con 6 rangos de tiempo (de 1d a 1a). El precio se actualiza cada <strong class="text-ink">30 segundos</strong>. Vuelve en unos minutos y míralo cambiar.
    </p>

    <div class="bg-sky border border-line rounded-xl p-4 my-6 font-mono text-xs">
      <div class="text-mute mb-2">// Flujo de datos en vivo</div>
      <div class="text-soft">Kalmate → Yahoo Finance → Cotización en tiempo real → Tu navegador</div>
      <div class="text-mute mt-2">// Ciclo de actualización de la caché</div>
      <div class="text-soft">Cotizaciones: 30s | Historial: 5min | Noticias: 5min | Búsqueda: 10min</div>
    </div>

    <h2 class="text-2xl font-bold text-ink mt-8 mb-4">Funciones principales, sin muro de pago</h2>
    <ul class="list-disc pl-6 space-y-2">
      <li><strong class="text-ink">Panel de mercado</strong> — 6 categorías de activos en una sola vista con precios en tiempo real, variación % y movimientos con código de colores</li>
      <li><strong class="text-ink">Gráficos profesionales</strong> — Gráficos de velas con volumen y 6 rangos de tiempo (1d/5d/1m/3m/6m/1a)</li>
      <li><strong class="text-ink">Screener de acciones</strong> — Busca y filtra miles de instrumentos con 5 filtros predefinidos: Mayores alzas, Mayores bajas, Acciones tecnológicas, Dividendos, Crecimiento</li>
      <li><strong class="text-ink">Seguimiento de portafolio</strong> — Agrega posiciones y sigue tu P&amp;L en tiempo real, guardado localmente en tu navegador</li>
      <li><strong class="text-ink">Alertas de precio</strong> — Define umbrales por encima o por debajo, con consulta cada 30 segundos y notificaciones del navegador</li>
      <li><strong class="text-ink">Pipeline de datos</strong> — Editor visual de nodos con 21 tipos en 3 categorías: entrada, proceso y salida</li>
    </ul>

    <h2 class="text-2xl font-bold text-ink mt-8 mb-4">El Pipeline: el superpoder de Kalmate</h2>
    <p>
      A diferencia de las terminales tradicionales, Kalmate incluye un <NuxtLink to="/terminal/pipeline" class="text-accent hover:underline">pipeline de datos visual</NuxtLink> donde conectas nodos para armar análisis a tu medida. Arrastra un <strong class="text-ink">Símbolo</strong>, conéctalo a un nodo <strong class="text-ink">Fuente de precios</strong>, luego a un <strong class="text-ink">Filtro de Kalman</strong> y a un <strong class="text-ink">Gráfico</strong>, sin programar.
    </p>
    <p>
      20 tipos de nodo son gratuitos, incluidos SMA, EMA y RSI, y el nodo Pro Pronóstico agrega proyecciones del precio con banda de incertidumbre.
    </p>

    <div class="bg-panel border border-line rounded-xl p-6 my-6">
      <h3 class="text-accent text-sm font-mono tracking-widest mb-3">NODOS DEL PIPELINE</h3>
      <div class="grid grid-cols-3 gap-3 text-xs">
        <div class="bg-sky rounded-lg p-3 border border-accent/30">
          <div class="text-accent font-bold">Entrada</div>
          <div class="text-soft mt-1">Símbolo, Fuente de precios, Número, Moneda</div>
        </div>
        <div class="bg-sky rounded-lg p-3 border border-accent/30">
          <div class="text-accent font-bold">Proceso</div>
          <div class="text-soft mt-1">Filtro de Kalman, Z-Score, Rebasar a 100, Fundamentales, Valor razonable, Comparar con referencia, SMA, EMA, RSI, Pronóstico, Matemática, Promedio ponderado, Noticias</div>
        </div>
        <div class="bg-sky rounded-lg p-3 border border-accent/30">
          <div class="text-accent font-bold">Salida</div>
          <div class="text-soft mt-1">Gráfico, Gráfico de velas, Visor, Chequeo de umbral</div>
        </div>
      </div>
    </div>

    <h2 class="text-2xl font-bold text-ink mt-8 mb-4">Código abierto, gratis para siempre</h2>
    <p>
      Kalmate es <a href="https://github.com/eanorambuena/kalmate" target="_blank" rel="noopener noreferrer" class="text-accent hover:underline">de código abierto en GitHub</a>. Está hecho con Nuxt 4, Vue 3 y Tailwind CSS, y desplegado en Cloudflare Pages. Sin cuentas, sin claves de API, sin costos ocultos.
    </p>
    <p>
      ¿Listo para explorar? <NuxtLink to="/terminal" class="text-accent hover:underline">Abre la terminal</NuxtLink> y empieza a seguir los mercados hoy mismo.
    </p>
  </div>
</template>
