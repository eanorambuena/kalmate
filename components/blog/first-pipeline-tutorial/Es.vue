<template>
  <div class="doc">
    <p class="text-lg">
      El <NuxtLink to="/terminal/pipeline">Pipeline</NuxtLink> de Kalmate te permite crear flujos de datos visuales conectando nodos, sin escribir código. En este tutorial armarás un pipeline que carga el historial de precios de AAPL, lo suaviza con un Filtro de Kalman y muestra el resultado en un gráfico.
    </p>

    <div class="doc-box">
      <p class="mb-3 text-lg font-extrabold text-ink">Lo que vas a construir</p>
      <div class="flex flex-wrap items-center gap-2 text-base">
        <span class="rounded-xl bg-panel px-3.5 py-2 font-bold text-ink">Símbolo</span>
        <span class="text-mute">→</span>
        <span class="rounded-xl bg-panel px-3.5 py-2 font-bold text-ink">Fuente de precios</span>
        <span class="text-mute">→</span>
        <span class="rounded-xl bg-panel px-3.5 py-2 font-bold text-ink">Filtro de Kalman</span>
        <span class="text-mute">→</span>
        <span class="rounded-xl bg-panel px-3.5 py-2 font-bold text-ink">Gráfico</span>
      </div>
      <p class="mt-3 text-[0.9375rem] text-mute">Resultado: un gráfico de precios con el nivel suavizado dibujado sobre los cierres reales.</p>
    </div>

    <h2>Paso 1: Abre el editor de Pipeline</h2>
    <p>Ve a <NuxtLink to="/terminal/pipeline">/terminal/pipeline</NuxtLink>. Verás algunos ejemplos y la lista de nodos, agrupados en Entrada, Proceso y Salida. En el celular, la lista se abre con el botón Nodo.</p>

    <h2>Paso 2: Agrega un nodo Símbolo</h2>
    <ol>
      <li>Haz clic en <strong>Símbolo</strong>, en el grupo Entrada, para agregarlo.</li>
      <li>Haz clic en el nodo y define su <strong>Ticker</strong> como <code>AAPL</code>.</li>
    </ol>

    <h2>Paso 3: Agrega un nodo Fuente de precios</h2>
    <p>La Fuente de precios obtiene el último precio y hasta 5 años de historial diario del símbolo. Tiene tres salidas: Precio, Serie de precios y Serie de velas. Este tutorial usa la Serie de precios.</p>
    <ol>
      <li>Agrega <strong>Fuente de precios</strong>. Aparece a la derecha del anterior.</li>
      <li>Conecta la salida <strong>Símbolo</strong> del nodo Símbolo con la entrada <strong>Símbolo</strong> de la Fuente de precios.</li>
    </ol>

    <h2>Paso 4: Agrega un nodo Filtro de Kalman</h2>
    <p>El Filtro de Kalman estima el nivel subyacente de una serie de precios con ruido. Su salida de desviación muestra qué tan lejos está el precio de ese nivel.</p>
    <ol>
      <li>Agrega <strong>Filtro de Kalman</strong>. Aparece a la derecha del anterior.</li>
      <li>Conecta la salida <strong>Serie de precios</strong> de la Fuente de precios con la entrada del Filtro de Kalman.</li>
      <li>Deja <strong>Suavizado</strong> en <code>Equilibrado</code>. Reactivo sigue al precio más de cerca; Suave se retrasa más y elimina más ruido.</li>
    </ol>

    <h2>Paso 5: Agrega un Gráfico</h2>
    <ol>
      <li>Haz clic en <strong>Gráfico</strong>, en el grupo Salida, para agregarlo.</li>
      <li>Conecta la salida <strong>Serie de precios</strong> de la Fuente de precios con la entrada <strong>Serie principal</strong> del Gráfico.</li>
      <li>Conecta la salida <strong>Suavizado</strong> del Filtro de Kalman con <strong>Superposición A</strong>.</li>
    </ol>

    <h2>Paso 6: Mira el resultado</h2>
    <p>No hay que presionar nada: el pipeline se ejecuta solo cuando cambias algo. En unos segundos:</p>
    <ul>
      <li>La Fuente de precios carga el historial de AAPL.</li>
      <li>El Filtro de Kalman entrega el nivel suavizado y la desviación respecto de él.</li>
      <li>El Gráfico dibuja el precio con la línea suavizada encima.</li>
    </ul>

    <div class="doc-box">
      <h3 class="mb-3 text-lg font-extrabold text-ink">Consejo: prueba las opciones de suavizado</h3>
      <p class="text-base text-soft">Cambia <strong>Suavizado</strong> entre Reactivo, Equilibrado y Suave y observa cómo la superposición sigue al precio. El ajuste de Suavizado fija cuánto ruido espera el Filtro de Kalman, así que no hay otros parámetros de ruido que ajustar.</p>
    </div>

    <h2>¿Qué sigue?</h2>
    <ul>
      <li>Agrega un nodo <strong>Z-Score</strong> después de la Fuente de precios para ver qué tan lejos está el precio de su propio promedio reciente.</li>
      <li>Cambia <strong>Gráfico</strong> por <strong>Gráfico de velas</strong> para ver velas de apertura, máximo, mínimo y cierre.</li>
      <li>Agrega un nodo <strong>Chequeo de umbral</strong> para marcar cuándo un valor cruza un umbral. Muestra su estado en el editor.</li>
      <li>Lee <NuxtLink to="/blog/advanced-pipeline-mean-reversion">Pipeline avanzado: reversión a la media con Z-Score y RSI</NuxtLink>.</li>
      <li>Consulta <NuxtLink to="/blog/pipeline-nodes-reference">Los 21 nodos del Pipeline explicados</NuxtLink>.</li>
    </ul>
  </div>
</template>
