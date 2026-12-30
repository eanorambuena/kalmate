<template>
  <div class="prose prose-invert max-w-none text-soft leading-relaxed space-y-4">
    <p class="text-lg">
      En este tutorial avanzado armarás una verificación de reversión a la media para un activo. El Z-Score mide qué tan lejos está el precio de hoy de su propio promedio reciente, el RSI mide el momentum y un nodo Chequeo de umbral avisa cuando el Z-Score cae por debajo de tu umbral.
    </p>

    <div class="bg-panel border border-line rounded-xl p-6 my-8">
      <p class="text-accent text-sm font-mono tracking-widest mb-3">FLUJO DEL PIPELINE</p>
      <div class="flex items-center gap-2 text-sm text-soft flex-wrap">
        <span class="bg-accent/20 border border-accent/30 px-3 py-1 rounded">Símbolo</span>
        <span class="text-mute">→</span>
        <span class="bg-accent/20 border border-accent/30 px-3 py-1 rounded">Fuente de precios</span>
        <span class="text-mute">→</span>
        <span class="bg-accent/20 border border-accent/30 px-3 py-1 rounded">Z-Score</span>
        <span class="text-mute">→</span>
        <span class="bg-accent/20 border border-accent/30 px-3 py-1 rounded">Chequeo de umbral</span>
      </div>
      <p class="text-mute text-xs mt-3">Los nodos RSI y Gráfico van junto al Z-Score para mostrar el momentum y el historial de precios.</p>
    </div>

    <h2 class="text-2xl font-bold text-ink mt-8 mb-4">¿Qué es la reversión a la media?</h2>
    <p>La reversión a la media supone que los precios tienden a volver hacia su promedio con el tiempo. Un Z-Score bajo -2 indica que el precio está inusualmente bajo frente a su propio historial reciente; sobre +2, inusualmente alto. Un RSI bajo 30 se interpreta como sobreventa y sobre 70 como sobrecompra. Ninguno es una garantía: el pipeline solo muestra dónde se encuentra el activo.</p>

    <h2 class="text-2xl font-bold text-ink mt-8 mb-4">Paso 1: Agrega Símbolo y Fuente de precios</h2>
    <ol class="list-decimal pl-6 space-y-2">
      <li>Abre <NuxtLink to="/terminal/pipeline" class="text-accent hover:underline">/terminal/pipeline</NuxtLink>.</li>
      <li>Arrastra un nodo <strong class="text-ink">Símbolo</strong> al lienzo y define su ticker como <code class="bg-sky px-1.5 py-0.5 rounded text-accent font-mono">AAPL</code>.</li>
      <li>Arrastra un nodo <strong class="text-ink">Fuente de precios</strong> y conecta la salida de Símbolo a su entrada.</li>
    </ol>

    <h2 class="text-2xl font-bold text-ink mt-8 mb-4">Paso 2: Agrega el Z-Score</h2>
    <p>El Z-Score compara el logaritmo del precio con su media móvil y su desviación estándar dentro de la ventana.</p>
    <ol class="list-decimal pl-6 space-y-2">
      <li>Arrastra un nodo <strong class="text-ink">Z-Score</strong> al lienzo.</li>
      <li>Conecta la salida <strong>Serie de precios</strong> de la Fuente de precios con la entrada del Z-Score.</li>
      <li>Deja la <strong>Ventana (días)</strong> en <code class="bg-sky px-1.5 py-0.5 rounded text-accent font-mono">252</code> días (aproximadamente un año bursátil).</li>
    </ol>

    <div class="bg-sky border border-line rounded-xl p-4 my-6 font-mono text-xs">
      <div class="text-mute mb-2">// Z-Score (ventana N)</div>
      <div class="text-soft">z = (log del precio - media móvil del log del precio) / desviación estándar móvil</div>
    </div>

    <h2 class="text-2xl font-bold text-ink mt-8 mb-4">Paso 3: Agrega el RSI y un Gráfico</h2>
    <ol class="list-decimal pl-6 space-y-2">
      <li>Arrastra un nodo <strong class="text-ink">RSI</strong> (nodo gratis) al lienzo y conéctale la Serie de precios de la Fuente de precios.</li>
      <li>Deja el <strong>Período (días)</strong> en <code class="bg-sky px-1.5 py-0.5 rounded text-accent font-mono">14</code> (el estándar).</li>
      <li>Arrastra un nodo <strong class="text-ink">Gráfico</strong>. Conecta la Serie de precios de la Fuente de precios a <strong>Serie principal</strong>.</li>
      <li>Conecta la salida <strong>Serie RSI</strong> del nodo RSI a una superposición. El gráfico la dibuja en un panel debajo del precio.</li>
    </ol>

    <h2 class="text-2xl font-bold text-ink mt-8 mb-4">Paso 4: Agrega un Chequeo de umbral</h2>
    <ol class="list-decimal pl-6 space-y-2">
      <li>Arrastra un nodo <strong class="text-ink">Chequeo de umbral</strong> al lienzo.</li>
      <li>Conecta la salida <strong>Z-Score</strong> del nodo Z-Score (el último valor) con la entrada <strong>Valor</strong> del Chequeo de umbral.</li>
      <li>Define <strong>Activar cuando</strong> en <code class="bg-sky px-1.5 py-0.5 rounded text-accent font-mono">Bajo el umbral</code> y <strong>Umbral</strong> en <code class="bg-sky px-1.5 py-0.5 rounded text-accent font-mono">-2</code>.</li>
    </ol>

    <h2 class="text-2xl font-bold text-ink mt-8 mb-4">Paso 5: Ejecuta y lee el resultado</h2>
    <ol class="list-decimal pl-6 space-y-2">
      <li>Haz clic en <strong class="text-accent">▶ Ejecutar</strong>.</li>
      <li>El nodo Z-Score muestra el último valor. El Chequeo de umbral muestra <strong>Activada</strong> cuando el valor está bajo -2 y <strong>En vigilancia</strong> en cualquier otro caso.</li>
      <li>El Chequeo de umbral solo informa su estado dentro del editor. No envía notificaciones, así que revisa el pipeline cuando quieras una actualización.</li>
    </ol>

    <div class="bg-panel border border-line rounded-xl p-6 my-8">
      <h3 class="text-accent text-sm font-mono tracking-widest mb-3">CONSEJO: revisa el pronóstico antes de sacar conclusiones de una desviación</h3>
      <p class="text-soft text-sm">Agrega un nodo <strong class="text-ink">Pronóstico</strong> a la Serie de precios y conecta su salida Pronóstico al gráfico. La salida Habilidad vs. sin cambio muestra cómo le fue al modelo elegido frente al pronóstico de "sin cambio" en el propio pasado de este activo. Si la habilidad es cercana a cero, el modelo no aporta ventaja aquí.</p>
    </div>

    <h2 class="text-2xl font-bold text-ink mt-8 mb-4">Ajusta tu estrategia</h2>
    <ul class="list-disc pl-6 space-y-2">
      <li><strong class="text-ink">Acorta la ventana del Z-Score</strong> (por ejemplo, 60) para reaccionar a oscilaciones más cortas, a costa de más ruido.</li>
      <li><strong class="text-ink">Combina indicadores</strong> con un nodo Promedio ponderado: conecta el RSI y el Z-Score a sus entradas y muestra el resultado. El RSI va de 0 a 100 y el Z-Score suele moverse entre -3 y +3, así que llévalos primero a una escala común (por ejemplo (RSI - 50) / 10 con nodos Math) o el RSI dominará el promedio.</li>
      <li><strong class="text-ink">Compara con una referencia</strong> usando Comparar con referencia, por ejemplo contra un valor razonable o un precio objetivo, para etiquetar el precio como Subvaluado o Sobrevaluado dentro de una banda de tolerancia.</li>
    </ul>

    <div class="bg-sky border border-line rounded-xl p-4 my-6 font-mono text-xs">
      <div class="text-mute mb-2">// Nodos del pipeline usados en este tutorial</div>
      <div class="text-soft">[</div>
      <div class="text-soft ml-4">{ "type": "symbolInput", "data": { "symbol": "AAPL" } },</div>
      <div class="text-soft ml-4">{ "type": "priceFeed", "data": {} },</div>
      <div class="text-soft ml-4">{ "type": "zScore", "data": { "window": 252 } },</div>
      <div class="text-soft ml-4">{ "type": "rsiIndicator", "data": { "period": 14 } },</div>
      <div class="text-soft ml-4">{ "type": "chartOutput", "data": {} },</div>
      <div class="text-soft ml-4">{ "type": "alertOutput", "data": { "condition": "below", "threshold": -2 } }</div>
      <div class="text-soft">]</div>
    </div>

    <p class="mt-8">
      Consulta la <NuxtLink to="/blog/pipeline-nodes-reference" class="text-accent hover:underline">Referencia de nodos del Pipeline</NuxtLink> con los 21 tipos de nodo.
    </p>
  </div>
</template>
