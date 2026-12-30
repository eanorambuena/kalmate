<template>
  <div class="doc">
    <p class="text-lg">
      En este tutorial avanzado armarás una verificación de reversión a la media para un activo. El Z-Score mide qué tan lejos está el precio de hoy de su propio promedio reciente, el RSI mide el momentum y un nodo Chequeo de umbral avisa cuando el Z-Score cae por debajo de tu umbral.
    </p>

    <div class="doc-box">
      <p class="mb-3 text-lg font-extrabold text-ink">Flujo del pipeline</p>
      <div class="flex flex-wrap items-center gap-2 text-base">
        <span class="rounded-xl bg-panel px-3.5 py-2 font-bold text-ink">Símbolo</span>
        <span class="text-mute">→</span>
        <span class="rounded-xl bg-panel px-3.5 py-2 font-bold text-ink">Fuente de precios</span>
        <span class="text-mute">→</span>
        <span class="rounded-xl bg-panel px-3.5 py-2 font-bold text-ink">Z-Score</span>
        <span class="text-mute">→</span>
        <span class="rounded-xl bg-panel px-3.5 py-2 font-bold text-ink">Chequeo de umbral</span>
      </div>
      <p class="mt-3 text-[0.9375rem] text-mute">Los nodos RSI y Gráfico van junto al Z-Score para mostrar el momentum y el historial de precios.</p>
    </div>

    <h2>¿Qué es la reversión a la media?</h2>
    <p>La reversión a la media supone que los precios tienden a volver hacia su promedio con el tiempo. Un Z-Score bajo -2 indica que el precio está inusualmente bajo frente a su propio historial reciente; sobre +2, inusualmente alto. Un RSI bajo 30 se interpreta como sobreventa y sobre 70 como sobrecompra. Ninguno es una garantía: el pipeline solo muestra dónde se encuentra el activo.</p>

    <h2>Paso 1: Agrega Símbolo y Fuente de precios</h2>
    <ol>
      <li>Abre <NuxtLink to="/terminal/pipeline">/terminal/pipeline</NuxtLink>.</li>
      <li>Agrega un nodo <strong>Símbolo</strong> y define su ticker como <code>AAPL</code>.</li>
      <li>Agrega un nodo <strong>Fuente de precios</strong> y conecta la salida de Símbolo a su entrada.</li>
    </ol>

    <h2>Paso 2: Agrega el Z-Score</h2>
    <p>El Z-Score compara el logaritmo del precio con su media móvil y su desviación estándar dentro de la ventana.</p>
    <ol>
      <li>Agrega un nodo <strong>Z-Score</strong>.</li>
      <li>Conecta la salida <strong>Serie de precios</strong> de la Fuente de precios con la entrada del Z-Score.</li>
      <li>Deja la <strong>Ventana (días)</strong> en <code>252</code> días (aproximadamente un año bursátil).</li>
    </ol>

    <div class="doc-box text-base">
      <div class="text-mute mb-2">// Z-Score (ventana N)</div>
      <div class="text-soft">z = (log del precio - media móvil del log del precio) / desviación estándar móvil</div>
    </div>

    <h2>Paso 3: Agrega el RSI y un Gráfico</h2>
    <ol>
      <li>Agrega un nodo <strong>RSI</strong> (nodo gratis) y conéctale la Serie de precios de la Fuente de precios.</li>
      <li>Deja el <strong>Período (días)</strong> en <code>14</code> (el estándar).</li>
      <li>Agrega un nodo <strong>Gráfico</strong>. Conecta la Serie de precios de la Fuente de precios a <strong>Serie principal</strong>.</li>
      <li>Conecta la salida <strong>Serie RSI</strong> del nodo RSI a una superposición. El gráfico la dibuja en un panel debajo del precio.</li>
    </ol>

    <h2>Paso 4: Agrega un Chequeo de umbral</h2>
    <ol>
      <li>Agrega un nodo <strong>Chequeo de umbral</strong>.</li>
      <li>Conecta la salida <strong>Z-Score</strong> del nodo Z-Score (el último valor) con la entrada <strong>Valor</strong> del Chequeo de umbral.</li>
      <li>Define <strong>Activar cuando</strong> en <code>Bajo el umbral</code> y <strong>Umbral</strong> en <code>-2</code>.</li>
    </ol>

    <h2>Paso 5: Ejecuta y lee el resultado</h2>
    <ol>
      <li>Haz clic en <strong class="text-accent">▶ Ejecutar</strong>.</li>
      <li>El nodo Z-Score muestra el último valor. El Chequeo de umbral muestra <strong>Activada</strong> cuando el valor está bajo -2 y <strong>En vigilancia</strong> en cualquier otro caso.</li>
      <li>El Chequeo de umbral solo informa su estado dentro del editor. No envía notificaciones, así que revisa el pipeline cuando quieras una actualización.</li>
    </ol>

    <div class="doc-box">
      <h3 class="mb-3 text-lg font-extrabold text-ink">Consejo: revisa el pronóstico antes de sacar conclusiones de una desviación</h3>
      <p class="text-base text-soft">Agrega un nodo <strong>Pronóstico</strong> a la Serie de precios y conecta su salida Pronóstico al gráfico. La salida Habilidad vs. sin cambio muestra cómo le fue al modelo elegido frente al pronóstico de "sin cambio" en el propio pasado de este activo. Si la habilidad es cercana a cero, el modelo no aporta ventaja aquí.</p>
    </div>

    <h2>Ajusta tu estrategia</h2>
    <ul>
      <li><strong>Acorta la ventana del Z-Score</strong> (por ejemplo, 60) para reaccionar a oscilaciones más cortas, a costa de más ruido.</li>
      <li><strong>Combina indicadores</strong> con un nodo Promedio ponderado: conecta el RSI y el Z-Score a sus entradas y muestra el resultado. El RSI va de 0 a 100 y el Z-Score suele moverse entre -3 y +3, así que llévalos primero a una escala común (por ejemplo (RSI - 50) / 10 con nodos Math) o el RSI dominará el promedio.</li>
      <li><strong>Compara con una referencia</strong> usando Comparar con referencia, por ejemplo contra un valor razonable o un precio objetivo, para etiquetar el precio como Subvaluado o Sobrevaluado dentro de una banda de tolerancia.</li>
    </ul>

    <div class="doc-box text-base">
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
      Consulta la <NuxtLink to="/blog/pipeline-nodes-reference">Referencia de nodos del Pipeline</NuxtLink> con los 21 tipos de nodo.
    </p>
  </div>
</template>
