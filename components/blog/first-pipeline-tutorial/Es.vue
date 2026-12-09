<template>
  <div class="prose prose-invert max-w-none text-[#ccc] leading-relaxed space-y-4">
    <p class="text-lg">
      El <NuxtLink to="/terminal/pipeline" class="text-[#00c853] hover:underline">Pipeline</NuxtLink> de Kalmate te permite crear flujos de datos visuales conectando nodos, sin escribir código. En este tutorial armarás un pipeline que carga el historial de precios de AAPL, lo suaviza con un Filtro de Kalman y muestra el resultado en un gráfico.
    </p>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-8">
      <h3 class="text-[#00c853] text-sm font-mono tracking-widest mb-3">LO QUE VAS A CONSTRUIR</h3>
      <div class="flex items-center gap-2 text-sm text-[#ccc] flex-wrap">
        <span class="bg-[#2979ff]/20 border border-[#2979ff]/30 px-3 py-1 rounded">Símbolo</span>
        <span class="text-[#555]">→</span>
        <span class="bg-[#2979ff]/20 border border-[#2979ff]/30 px-3 py-1 rounded">Fuente de precios</span>
        <span class="text-[#555]">→</span>
        <span class="bg-[#00c853]/20 border border-[#00c853]/30 px-3 py-1 rounded">Filtro de Kalman</span>
        <span class="text-[#555]">→</span>
        <span class="bg-[#ff69b4]/20 border border-[#ff69b4]/30 px-3 py-1 rounded">Gráfico</span>
      </div>
      <p class="text-[#888] text-xs mt-3">Resultado: un gráfico de precios con el nivel suavizado dibujado sobre los cierres reales.</p>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Paso 1: Abre el editor de Pipeline</h2>
    <p>Ve a <NuxtLink to="/terminal/pipeline" class="text-[#00c853] hover:underline">/terminal/pipeline</NuxtLink>. Verás un lienzo en blanco y una paleta de nodos agrupados en Entrada, Proceso y Salida.</p>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Paso 2: Agrega un nodo Símbolo</h2>
    <ol class="list-decimal pl-6 space-y-2">
      <li>Arrastra <strong class="text-white">Símbolo</strong> desde el grupo Entrada hasta el lienzo.</li>
      <li>Haz clic en el nodo y define su <strong>Ticker</strong> como <code class="bg-[#0a0a0a] px-1.5 py-0.5 rounded text-[#00c853] font-mono">AAPL</code>.</li>
    </ol>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Paso 3: Agrega un nodo Fuente de precios</h2>
    <p>La Fuente de precios obtiene el último precio y hasta 5 años de historial diario del símbolo. Tiene tres salidas: Precio, Serie de precios y Serie de velas. Este tutorial usa la Serie de precios.</p>
    <ol class="list-decimal pl-6 space-y-2">
      <li>Arrastra <strong class="text-white">Fuente de precios</strong> al lienzo, a la derecha de Símbolo.</li>
      <li>Conecta la salida <strong>Símbolo</strong> del nodo Símbolo con la entrada <strong>Símbolo</strong> de la Fuente de precios.</li>
    </ol>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Paso 4: Agrega un nodo Filtro de Kalman</h2>
    <p>El Filtro de Kalman estima el nivel subyacente de una serie de precios con ruido. Su salida de desviación muestra qué tan lejos está el precio de ese nivel.</p>
    <ol class="list-decimal pl-6 space-y-2">
      <li>Arrastra <strong class="text-white">Filtro de Kalman</strong> al lienzo, a la derecha de la Fuente de precios.</li>
      <li>Conecta la salida <strong>Serie de precios</strong> de la Fuente de precios con la entrada del Filtro de Kalman.</li>
      <li>Deja <strong>Suavizado</strong> en <code class="bg-[#0a0a0a] px-1.5 py-0.5 rounded text-[#00c853] font-mono">Equilibrado</code>. Reactivo sigue al precio más de cerca; Suave se retrasa más y elimina más ruido.</li>
    </ol>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Paso 5: Agrega un Gráfico</h2>
    <ol class="list-decimal pl-6 space-y-2">
      <li>Arrastra <strong class="text-white">Gráfico</strong> desde el grupo Salida hasta el lienzo.</li>
      <li>Conecta la salida <strong>Serie de precios</strong> de la Fuente de precios con la entrada <strong>Serie principal</strong> del Gráfico.</li>
      <li>Conecta la salida <strong>Suavizado</strong> del Filtro de Kalman con <strong>Superposición A</strong>.</li>
    </ol>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Paso 6: Ejecuta el pipeline</h2>
    <p>Haz clic en el botón <strong class="text-[#00c853]">▶ Ejecutar</strong> de la barra de herramientas. En unos segundos:</p>
    <ul class="list-disc pl-6 space-y-2">
      <li>La Fuente de precios carga el historial de AAPL.</li>
      <li>El Filtro de Kalman entrega el nivel suavizado y la desviación respecto de él.</li>
      <li>El Gráfico dibuja el precio con la línea suavizada encima.</li>
    </ul>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-8">
      <h3 class="text-[#00c853] text-sm font-mono tracking-widest mb-3">CONSEJO: prueba las opciones de suavizado</h3>
      <p class="text-[#ccc] text-sm">Cambia <strong class="text-white">Suavizado</strong> entre Reactivo, Equilibrado y Suave y observa cómo la superposición sigue al precio. El ajuste de Suavizado fija cuánto ruido espera el Filtro de Kalman, así que no hay otros parámetros de ruido que ajustar.</p>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">¿Qué sigue?</h2>
    <ul class="list-disc pl-6 space-y-2">
      <li>Agrega un nodo <strong class="text-white">Z-Score</strong> después de la Fuente de precios para ver qué tan lejos está el precio de su propio promedio reciente.</li>
      <li>Cambia <strong class="text-white">Gráfico</strong> por <strong class="text-white">Gráfico de velas</strong> para ver velas de apertura, máximo, mínimo y cierre.</li>
      <li>Agrega un nodo <strong class="text-white">Alerta</strong> para marcar cuándo un valor cruza un umbral. La alerta muestra su estado en el editor.</li>
      <li>Lee <NuxtLink to="/blog/advanced-pipeline-mean-reversion" class="text-[#00c853] hover:underline">Pipeline avanzado: reversión a la media con Z-Score y RSI</NuxtLink>.</li>
      <li>Consulta <NuxtLink to="/blog/pipeline-nodes-reference" class="text-[#00c853] hover:underline">Los 21 nodos del Pipeline explicados</NuxtLink>.</li>
    </ul>
  </div>
</template>
