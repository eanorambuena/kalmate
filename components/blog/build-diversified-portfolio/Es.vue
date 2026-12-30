<template>
  <div class="doc">
    <p class="text-lg">
      Diversificar es repartir las inversiones entre activos que se comportan de forma distinta. Los bonos soberanos de buena calidad a menudo se han sostenido cuando caen las acciones, aunque no siempre (en 2022 cayeron ambos), y el oro ha tendido a subir cuando el dólar se debilita. El objetivo: retornos que varíen menos en el tiempo, no retornos más altos.
    </p>

    <div class="doc-box">
      <p class="mb-3 text-lg font-extrabold text-ink">PORTAFOLIO DIVERSIFICADO DE EJEMPLO</p>
      <p class="mb-4 text-[0.9375rem] text-mute">Una asignación ilustrativa para explicar la idea, no una recomendación. Sigue posiciones en el <NuxtLink to="/terminal/portfolio">Portafolio de Kalmate</NuxtLink></p>
      <div class="overflow-x-auto">
        <table class="w-full text-[0.9375rem] tabular-nums">
          <thead>
            <tr class="text-mute border-b border-line">
              <th class="text-left py-2 pr-4">Activo</th>
              <th class="text-left py-2 pr-4">Símbolo</th>
              <th class="text-right py-2 pr-4">Asignación</th>
              <th class="text-right py-2 pr-4">Acciones</th>
              <th class="text-left py-2 pl-4">Rol</th>
            </tr>
          </thead>
          <tbody class="text-soft">
            <tr class="border-b border-line">
              <td class="py-2 pr-4 font-bold text-ink">ETF del S&P 500</td>
              <td class="py-2 pr-4 text-accent">SPY</td>
              <td class="text-right py-2 pr-4">40%</td>
              <td class="text-right py-2 pr-4">10</td>
              <td class="text-left py-2 pl-4">Núcleo de acciones de EE. UU.</td>
            </tr>
            <tr class="border-b border-line">
              <td class="py-2 pr-4 font-bold text-ink">ETF del Nasdaq</td>
              <td class="py-2 pr-4 text-accent">QQQ</td>
              <td class="text-right py-2 pr-4">15%</td>
              <td class="text-right py-2 pr-4">5</td>
              <td class="text-left py-2 pl-4">Exposición a tecnología y crecimiento</td>
            </tr>
            <tr class="border-b border-line">
              <td class="py-2 pr-4 font-bold text-ink">Bonos del Tesoro de EE. UU. (referencia: tasa a 10 años)</td>
              <td class="py-2 pr-4 text-accent">^TNX</td>
              <td class="text-right py-2 pr-4">20%</td>
              <td class="text-right py-2 pr-4">—</td>
              <td class="text-left py-2 pl-4">Cobertura de renta fija</td>
            </tr>
            <tr class="border-b border-line">
              <td class="py-2 pr-4 font-bold text-ink">Oro</td>
              <td class="py-2 pr-4 text-accent">GC=F</td>
              <td class="text-right py-2 pr-4">10%</td>
              <td class="text-right py-2 pr-4">—</td>
              <td class="text-left py-2 pl-4">Cobertura contra la inflación</td>
            </tr>
            <tr class="border-b border-line">
              <td class="py-2 pr-4 font-bold text-ink">Petróleo crudo</td>
              <td class="py-2 pr-4 text-accent">CL=F</td>
              <td class="text-right py-2 pr-4">5%</td>
              <td class="text-right py-2 pr-4">—</td>
              <td class="text-left py-2 pl-4">Diversificación en materias primas</td>
            </tr>
            <tr class="border-b border-line">
              <td class="py-2 pr-4 font-bold text-ink">Bitcoin</td>
              <td class="py-2 pr-4 text-accent">BTC-USD</td>
              <td class="text-right py-2 pr-4">5%</td>
              <td class="text-right py-2 pr-4">—</td>
              <td class="text-left py-2 pl-4">Activo alternativo</td>
            </tr>
            <tr>
              <td class="py-2 pr-4 font-bold text-ink">Ethereum</td>
              <td class="py-2 pr-4 text-accent">ETH-USD</td>
              <td class="text-right py-2 pr-4">5%</td>
              <td class="text-right py-2 pr-4">—</td>
              <td class="text-left py-2 pl-4">Activo alternativo</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="border-t border-line mt-4 pt-4 text-xs text-mute">
        <span class="text-ink">Asignación total:</span> 100% | Todos los símbolos se pueden seguir en el Panel de mercado de Kalmate
      </div>
    </div>

    <h2>Paso 1: Acciones núcleo (40%)</h2>
    <p>
      Empieza con un ETF amplio de mercado. <NuxtLink to="/terminal/stock/SPY">SPY</NuxtLink> replica el S&P 500 y te da exposición a 500 de las mayores empresas de EE. UU. de todos los sectores. En Kalmate puedes ver al instante el precio actual de SPY, su máximo y mínimo de 52 semanas, el volumen y la capitalización de mercado.
    </p>

    <h2>Paso 2: Exposición a crecimiento (15%)</h2>
    <p>
      <NuxtLink to="/terminal/stock/QQQ">QQQ</NuxtLink> replica el Nasdaq-100, con mucho peso en tecnología: Apple, Microsoft, Nvidia, Meta, Google, Amazon, Tesla. Esa concentración hace que QQQ se superponga mucho con SPY. Usa el <NuxtLink to="/terminal/screener">Screener</NuxtLink> de Kalmate con el filtro "Acciones tecnológicas" para descubrir más.
    </p>

    <h2>Paso 3: Bonos para dar estabilidad (20%)</h2>
    <p>
      Los bonos soberanos a menudo, pero no siempre, han amortiguado las caídas de las acciones. Ojo: ^TNX es una tasa, no un precio que se pueda comprar; el precio de un bono se mueve en sentido contrario a su tasa, y la exposición se obtiene con un fondo de bonos o con los bonos mismos. El <NuxtLink to="/terminal/stock/%5ETNX">rendimiento del bono del Tesoro de EE. UU. a 10 años (^TNX)</NuxtLink> es la referencia. Síguelo junto al de 5 años (^FVX) y al de 30 años (^TYX) en la sección de bonos de Kalmate. Cuánto amortigua una asignación a bonos depende de su duración y de si la inflación es la que mueve las tasas; en 2022 acciones y bonos cayeron juntos.
    </p>

    <div class="doc-box">
      <h3 class="mb-3 text-lg font-extrabold text-ink">Correlaciones típicas (cambian con el tiempo)</h3>
      <div class="grid grid-cols-2 gap-4 text-base">
        <div class="rounded-xl bg-panel p-4">
          <div class="mb-1 text-[0.9375rem] font-semibold text-accent">Pares con baja correlación</div>
          <div class="text-soft">Acciones ↔ Bonos</div>
          <div class="text-soft">Acciones ↔ Oro</div>
          <div class="text-soft">Bonos ↔ Materias primas</div>
        </div>
        <div class="rounded-xl bg-panel p-4">
          <div class="mb-1 text-[0.9375rem] text-mute">Pares con alta correlación</div>
          <div class="text-soft">SPY ↔ QQQ</div>
          <div class="text-soft">BTC ↔ ETH</div>
          <div class="text-soft">Oro ↔ Plata</div>
        </div>
      </div>
    </div>

    <h2>Paso 4: Materias primas (15%)</h2>
    <p>
      El oro (<NuxtLink to="/terminal/stock/GC%3DF">GC=F</NuxtLink>) funciona como cobertura contra la inflación y reserva de valor. La plata (<NuxtLink to="/terminal/stock/SI%3DF">SI=F</NuxtLink>) además tiene demanda industrial. El petróleo crudo (<NuxtLink to="/terminal/stock/CL%3DF">CL=F</NuxtLink>) se mueve con la actividad económica. GC=F y CL=F son precios de futuros; su correlación con las acciones suele ser baja, pero varía según el periodo. Sigue en tiempo real los cinco símbolos de materias primas de Kalmate.
    </p>

    <h2>Paso 5: Cripto (10%)</h2>
    <p>
      Bitcoin (<NuxtLink to="/terminal/stock/BTC-USD">BTC-USD</NuxtLink>) y Ethereum (<NuxtLink to="/terminal/stock/ETH-USD">ETH-USD</NuxtLink>) ya son activos alternativos consolidados. Su volatilidad es varias veces la de los índices bursátiles amplios, por eso este ejemplo les da una proporción pequeña; puedes monitorear ambas junto con Solana (<NuxtLink to="/terminal/stock/SOL-USD">SOL-USD</NuxtLink>) en la sección de cripto de Kalmate.
    </p>

    <div class="doc-box text-base">
      <div class="text-mute mb-2">// Cómo configurarlo en Kalmate</div>
      <div class="text-soft">1. Abre el <span class="text-accent">Panel de mercado</span> → revisa las 6 categorías de activos</div>
      <div class="text-soft">2. Abre el <span class="text-accent">Portafolio</span> → agrega posiciones con símbolo, acciones y precio promedio</div>
      <div class="text-soft">3. Abre las <span class="text-accent">Alertas</span> → define alertas de precio para tus umbrales de rebalanceo</div>
      <div class="text-mute mt-2">// Los datos se actualizan cada 30s. Todo se guarda localmente en tu navegador.</div>
    </div>

    <h2>Síguelo todo en Kalmate</h2>
    <p>
      Kalmate cubre todas las clases de activos mencionadas: 9 acciones, 4 índices, 3 pares de divisas, 4 bonos, 5 materias primas y 4 símbolos de cripto — todo en un solo panel. Además, el screener puede encontrar miles más.
    </p>
    <p>
      Agrega posiciones, sigue tu P&amp;L en tiempo real, define alertas para precios objetivo y usa el Pipeline para armar análisis a tu medida. Sin registro, sin costo.
    </p>
    <p class="mt-6">
      <NuxtLink to="/terminal/portfolio" class="inline-flex items-center gap-2 bg-primary text-onprimary font-bold px-6 py-3 rounded-lg hover:opacity-90 transition-colors text-sm">
        EMPEZAR A SEGUIR →
      </NuxtLink>
    </p>
  </div>
</template>
