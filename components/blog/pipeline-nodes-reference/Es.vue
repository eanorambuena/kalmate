<template>
  <div class="doc">
    <p class="text-lg">
      El Pipeline de Kalmate tiene <strong>21 tipos de nodo</strong> en 3 categorías: <strong class="text-accent">Entrada</strong> (4), <strong class="text-accent">Proceso</strong> (13) y <strong class="text-accent">Salida</strong> (4). Esta guía explica cada nodo: qué hace, sus entradas, salidas y parámetros.
    </p>

    <h2>Gratis vs Pro</h2>
    <p>Los nodos <strong class="text-accent">Gratis</strong> (20 tipos) cubren lo básico: símbolos, precios, SMA, EMA, RSI, filtro de Kalman, z-score, rebase, fundamentales, valor razonable, gráficos y visualización.</p>
    <p><strong class="text-accent">Pro</strong> agrega el nodo Pronóstico, una proyección del precio con banda de incertidumbre, y la plantilla de pronóstico. USD 9,99 al mes, con 14 días de prueba gratis para cuentas nuevas.</p>

    <div class="doc-box">
      <h3 class="mb-3 text-lg font-extrabold text-ink">Nodos de entrada</h3>
      <div class="space-y-4">
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">1. Moneda <span class="text-accent font-normal">(Gratis)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Elige dos monedas (por ejemplo, USD a CLP). Conéctalo a la Fuente de precios para obtener el historial del tipo de cambio.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Entradas:</span> ninguna. <span class="text-ink">Salidas:</span> Símbolo. <span class="text-ink">Parámetros:</span> monedas De y A (por defecto USD a CLP).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">2. Número <span class="text-accent font-normal">(Gratis)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Un número constante, como un peso, un umbral o un coeficiente, para usar en los cálculos.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Entradas:</span> ninguna. <span class="text-ink">Salidas:</span> Número. <span class="text-ink">Parámetros:</span> Valor (por defecto 1).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">3. Símbolo <span class="text-accent font-normal">(Gratis)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">El ticker que quieres analizar, como AAPL o GOOGL. Empieza aquí para cualquier pipeline de acciones.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Entradas:</span> ninguna. <span class="text-ink">Salidas:</span> Símbolo. <span class="text-ink">Parámetros:</span> Ticker (por defecto AAPL).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">4. Fuente de precios <span class="text-accent font-normal">(Gratis)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Obtiene el último precio y hasta 5 años de historial diario de un símbolo. Es la fuente de todos los datos de precios.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Entradas:</span> Símbolo. <span class="text-ink">Salidas:</span> Precio, Serie de precios, Serie de velas. <span class="text-ink">Parámetros:</span> ninguno.</p>
        </div>
      </div>
    </div>

    <div class="doc-box">
      <h3 class="mb-3 text-lg font-extrabold text-ink">Nodos de proceso</h3>
      <div class="space-y-4">
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">5. SMA <span class="text-accent font-normal">(Gratis)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Media móvil simple: el promedio de los últimos N cierres. Muestra la dirección general de la tendencia. Los primeros N-1 días no tienen valor y se omiten.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Entradas:</span> Serie de precios. <span class="text-ink">Salidas:</span> SMA (serie). <span class="text-ink">Parámetros:</span> Período (días) (de 2 a 400, por defecto 20).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">6. EMA <span class="text-accent font-normal">(Gratis)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Media móvil exponencial: como la SMA, pero da más peso a los precios recientes, así que reacciona más rápido a los cambios de tendencia. Los primeros N-1 días se omiten.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Entradas:</span> Serie de precios. <span class="text-ink">Salidas:</span> EMA (serie). <span class="text-ink">Parámetros:</span> Período (días) (de 2 a 400, por defecto 20).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">7. RSI <span class="text-accent font-normal">(Gratis)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Índice de fuerza relativa (Wilder): momentum en una escala de 0 a 100. Sobre 70 suele leerse como sobrecompra y bajo 30 como sobreventa.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Entradas:</span> Serie de precios. <span class="text-ink">Salidas:</span> RSI (último valor), Serie RSI. <span class="text-ink">Parámetros:</span> Período (días) (de 2 a 100, por defecto 14).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">8. Pronóstico <span class="text-accent font-normal">(Pro)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Proyecta el precio hacia adelante con el modelo elegido y una banda de 95%. También informa cómo le fue a ese modelo frente al pronóstico de &quot;sin cambio&quot; en el propio pasado de este activo. Es una estimación, no una señal de trading ni una promesa de retornos.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Entradas:</span> Serie de precios. <span class="text-ink">Salidas:</span> Pronóstico (serie con banda), Retorno mediano pronosticado, Habilidad vs. sin cambio. <span class="text-ink">Parámetros:</span> Modelo (Automático (mejor mezcla), Tendencia (drift), Autorregresivo (AR), Reversión a la media (Kalman); por defecto Automático (mejor mezcla)) y Horizonte (días) (de 5 a 252, por defecto 30).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">9. Filtro de Kalman <span class="text-accent font-normal">(Gratis)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Suaviza el precio con un filtro de Kalman de tendencia local para estimar su nivel subyacente. La desviación indica qué tan lejos está el precio de ese nivel; la posición es +1 cuando el precio está bajo el nivel y -1 cuando está sobre él (una descripción, no una señal de trading).</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Entradas:</span> Serie de precios. <span class="text-ink">Salidas:</span> Suavizado (serie), Desviación % (serie), Posición vs tendencia. <span class="text-ink">Parámetros:</span> Suavizado (Reactivo, Equilibrado por defecto, Suave).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">10. Z-Score <span class="text-accent font-normal">(Gratis)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Cuántas desviaciones estándar está el logaritmo del precio respecto de su propia media móvil. Bajo -2 está inusualmente bajo frente a su propio historial; sobre +2, inusualmente alto. Describe la ventana pasada y no dice que el precio vaya a revertir.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Entradas:</span> Serie de precios. <span class="text-ink">Salidas:</span> Serie Z-Score, Z-Score (último valor). <span class="text-ink">Parámetros:</span> Ventana (días) (de 20 a 1260, por defecto 252).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">11. Rebasar a 100 <span class="text-accent font-normal">(Gratis)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Lleva el precio a base 100 al inicio de la ventana elegida, para comparar en un mismo gráfico activos con precios distintos. También informa la variación en esa ventana.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Entradas:</span> Serie de precios. <span class="text-ink">Salidas:</span> Serie rebasada, Variación %. <span class="text-ink">Parámetros:</span> Ventana: 1M, 3M, 6M, 1A (por defecto), 2A o TODO.</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">12. Fundamentales <span class="text-accent font-normal">(Gratis)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Fundamentales de la empresa (BPA, valor libro y flujo de caja libre por acción, utilidad neta, cobertura) tal como se conocían públicamente en una fecha dada. Solo tickers listados en EE. UU.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Entradas:</span> Símbolo. <span class="text-ink">Salidas:</span> BPA (12M), Valor libro / acción, FCL / acción, Utilidad neta (12M), Flujo de caja libre, Acciones en circulación, Cobertura. <span class="text-ink">Parámetros:</span> A la fecha (opcional). Vacío significa la más reciente.</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">13. Valor razonable <span class="text-accent font-normal">(Gratis)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Una referencia de valoración: aplica los múltiplos históricos de P/U y P/VL de la propia empresa a las utilidades y al valor libro de hoy. El potencial compara esa estimación con el precio actual. No es un pronóstico. Solo tickers listados en EE. UU.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Entradas:</span> Símbolo, Serie de precios. <span class="text-ink">Salidas:</span> Valor razonable, Potencial %, P/U (12M), P/VL, Serie de valor razonable. <span class="text-ink">Parámetros:</span> ninguno.</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">14. Comparar con referencia <span class="text-accent font-normal">(Gratis)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Etiqueta el precio como Subvaluado o Sobrevaluado frente a una referencia (valor razonable, un objetivo u otro precio) dentro de una banda de tolerancia, con la brecha porcentual. Es solo descriptivo, no una recomendación de compra ni de venta.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Entradas:</span> Serie de precios, Valor de referencia. <span class="text-ink">Salidas:</span> Subvaluado (señal), Sobrevaluado (señal), Diferencia %, Posición. <span class="text-ink">Parámetros:</span> Tolerancia (%) (de 0 a 50, por defecto 2).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">15. Matemática <span class="text-accent font-normal">(Gratis)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Combina dos valores con +, -, × o ÷. Funciona con números, arreglos y series de tiempo (las series se alinean por fecha).</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Entradas:</span> A, B (cualquiera). <span class="text-ink">Salidas:</span> Resultado. <span class="text-ink">Parámetros:</span> Operación (+, -, ×, ÷).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">16. Promedio ponderado <span class="text-accent font-normal">(Gratis)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Promedio ponderado de varias entradas, por ejemplo lecturas de distintos indicadores. Lleva antes las entradas a una escala común: el RSI (0 a 100) aplastaría a un Z-Score (entre -3 y +3 aprox.). Empieza con dos entradas y agrega más según lo necesites.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Entradas:</span> Entrada 1, Entrada 2, ... (cualquiera). <span class="text-ink">Salidas:</span> Promedio ponderado. <span class="text-ink">Parámetros:</span> Peso por entrada (por defecto 1).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">17. Noticias <span class="text-accent font-normal">(Gratis)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Obtiene los últimos titulares del símbolo y puntúa su tono; los valores más altos se leen como más positivos. Sirve como contexto junto al precio, no como señal por sí solo.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Entradas:</span> Símbolo. <span class="text-ink">Salidas:</span> Sentimiento, Artículos. <span class="text-ink">Parámetros:</span> ninguno.</p>
        </div>
      </div>
    </div>

    <div class="doc-box">
      <h3 class="mb-3 text-lg font-extrabold text-ink">Nodos de salida</h3>
      <div class="space-y-4">
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">18. Gráfico <span class="text-accent font-normal">(Gratis)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Dibuja las series conectadas en un gráfico de líneas con eje de fechas. Conecta el precio como serie principal; los indicadores, pronósticos y el valor razonable van en las superposiciones. Las series con escala secundaria, como el RSI y el Z-Score, se dibujan en un panel inferior.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Entradas:</span> Serie principal, Superposición A, Superposición B, Superposición C. <span class="text-ink">Salidas:</span> ninguna. <span class="text-ink">Parámetros:</span> ninguno.</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">19. Gráfico de velas <span class="text-accent font-normal">(Gratis)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Gráfico de velas japonesas con apertura, máximo, mínimo y cierre. Las superposiciones se dibujan sobre las velas, alineadas por fecha.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Entradas:</span> Serie de velas, Superposición A, Superposición B, Superposición C. <span class="text-ink">Salidas:</span> ninguna. <span class="text-ink">Parámetros:</span> ninguno.</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">20. Visor <span class="text-accent font-normal">(Gratis)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Muestra un único valor: un número con el formato de su unidad, o texto. Conecta la salida de un indicador, un cálculo o una entrada.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Entradas:</span> Valor (cualquiera). <span class="text-ink">Salidas:</span> ninguna. <span class="text-ink">Parámetros:</span> ninguno.</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">21. Chequeo de umbral <span class="text-accent font-normal">(Gratis)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Compara un valor con un umbral e informa si la alerta está Activada o En vigilancia. Solo muestra el resultado en el editor; no envía notificaciones.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Entradas:</span> Valor (cualquiera). <span class="text-ink">Salidas:</span> ninguna. <span class="text-ink">Parámetros:</span> Activar cuando (Sobre el umbral o Bajo el umbral; por defecto Sobre el umbral) y Umbral (por defecto 0).</p>
        </div>
      </div>
    </div>

    <h2>Guía rápida de decisión</h2>
    <div class="doc-box">
      <div class="space-y-3 text-base [&>p]:flex [&>p]:gap-2">
        <p><span class="text-accent font-bold min-w-[24px]">→</span><strong class="text-ink min-w-[110px]">Mirar un precio:</strong><span class="text-soft">Símbolo → Fuente de precios → Gráfico</span></p>
        <p><span class="text-accent font-bold min-w-[24px]">→</span><strong class="text-ink min-w-[110px]">Suavizar datos con ruido:</strong><span class="text-soft">Símbolo → Fuente de precios → Filtro de Kalman (Suavizado) → superposición del Gráfico</span></p>
        <p><span class="text-accent font-bold min-w-[24px]">→</span><strong class="text-ink min-w-[110px]">Seguir la tendencia:</strong><span class="text-soft">Símbolo → Fuente de precios → SMA o EMA → Gráfico</span></p>
        <p><span class="text-accent font-bold min-w-[24px]">→</span><strong class="text-ink min-w-[110px]">Detectar precios extremos:</strong><span class="text-soft">Símbolo → Fuente de precios → Z-Score → Chequeo de umbral (activar bajo -2)</span></p>
        <p><span class="text-accent font-bold min-w-[24px]">→</span><strong class="text-ink min-w-[110px]">Comparar dos activos:</strong><span class="text-soft">Símbolo → Fuente de precios → Rebasar a 100, para cada activo, hacia un mismo Gráfico</span></p>
        <p><span class="text-accent font-bold min-w-[24px]">→</span><strong class="text-ink min-w-[110px]">Revisar la valoración:</strong><span class="text-soft">Símbolo y Fuente de precios → Valor razonable → Visor (Potencial %)</span></p>
        <p><span class="text-accent font-bold min-w-[24px]">→</span><strong class="text-ink min-w-[110px]">Proyectar el precio:</strong><span class="text-soft">Fuente de precios → Pronóstico → superposición del Gráfico, y Retorno mediano pronosticado → Visor</span></p>
        <p><span class="text-accent font-bold min-w-[24px]">→</span><strong class="text-ink min-w-[110px]">Combinar indicadores:</strong><span class="text-soft">RSI y Z-Score → Promedio ponderado → Visor</span></p>
      </div>
    </div>

    <p class="mt-8">
      ¿Listo para construir? <NuxtLink to="/terminal/pipeline">Abre el editor de Pipeline</NuxtLink>. Si aún no lo has hecho, empieza con el <NuxtLink to="/blog/first-pipeline-tutorial">tutorial para principiantes</NuxtLink>.
    </p>
  </div>
</template>
