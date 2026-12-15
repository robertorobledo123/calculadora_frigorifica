# Metodología

Versión del motor: `2026.12-cold-rooms`.

Esta aplicación entrega cálculos preliminares. La selección final de equipos requiere software o datos certificados del fabricante.

## Convencional

### Conservación y proceso

En conservación de media temperatura y de congelados, la potencia frigorífica es la suma de las energías térmicas de 24 h dividida entre las horas efectivas de funcionamiento del compresor. Este balance diario sirve para comparar cámaras de conservación. Alcanzar una temperatura de centro en un plazo exige verificar el proceso por separado.

Los proyectos anteriores se recalculan al abrirlos. El esquema 4 conserva las entradas originales. En conservación se ignoran el margen y el plazo de enfriamiento anteriores y se interpretan las horas como efectivas. Si el horario guardado incluía paradas, actualiza ese campo. Los proyectos guardados sin método de deshielo mantienen su horario manual. Para comparar un cálculo anterior con el deshielo automático de Client360, selecciona «Eléctrico estimado» en Operación. En Proceso alimentario y Farmacéutica se conserva el método de ventana de enfriamiento, disponibilidad y margen.

En Sala de trabajo, Cuarto climatizado y Precámara se usa el balance diario. Si no se enfría producto, indica cero kg/día. En Precámara se necesita la temperatura efectiva de salida durante el tránsito. El programa no estima la temperatura de centro por geometría ni velocidad del aire.

Para Preenfriamiento y Blast freezer convencionales se calcula un lote diario. El periodo de cálculo es el tiempo objetivo del lote. Durante ese periodo se integran transmisión, respiración, resistencia de marco y ventiladores. Las aperturas, cargas manuales y masa de entrada corresponden a ese único ciclo. Los horarios de cargas activas deben caber en el ciclo. La potencia es la energía del lote dividida entre su duración, sin otro margen. El valor de energía diaria supone un ciclo por día y no incluye mantenimiento fuera del ciclo. Para otros ritmos de producción usa el módulo industrial.

### Transmisión

En conservación modular, salas, precámaras y ciclos convencionales se toman las dimensiones interiores y se estima el área a la mitad del espesor de cada panel. En metros, se suma el espesor del muro al largo y ancho, y la semisuma de espesores de techo y piso a la altura. Un espesor ausente se toma como cero para esta corrección geométrica. Para 8 × 5 × 3 m y espesores de 75, 75 y 100 mm se obtienen 81.20 m² brutos de muro y 40.98 m² de techo, como en la captura de referencia. La iluminación y el volumen siguen usando medidas interiores.

Para la captura libre se usa la U de la ficha del conjunto. Si se ingresa conductividad λ, se requiere el espesor y se estima la U de una sola capa homogénea como `λ / (espesor_mm / 1000)`. La descripción identifica el material. La aproximación omite películas superficiales, otras capas y puentes térmicos. La relación para la resistencia de la capa es `R = e / λ` (ISO 6946, resistencia térmica de capas homogéneas); la U del conjunto completo debe obtenerse de su ficha o de la resistencia total.

Formula:

`Q = U x A x DeltaT x horas / 1000`

Variables:

- `U`: transmitancia, `W/m2 K`.
- `A`: área, `m2`.
- `DeltaT`: diferencia de temperatura, `K`.
- Resultado: `kWh/dia`.

Supuestos:

- Muros y techo usan temperatura exterior más corrección solar.
- Piso usa temperatura de suelo independiente.
- El área de puertas se resta del área bruta de muros.
- Cada puerta puede tener su propio valor `U`.

Ejemplo:

`U=0.25 W/m2K`, `A=100 m2`, `DeltaT=40 K`:

`Q = 0.25 x 100 x 40 x 24 / 1000 = 24 kWh/dia`.

### Psicrometría

Presión de saturación Buck, `kPa`:

- Sobre agua, `T >= 0 C`:
  `pws = 0.61121 exp((18.678 - T/234.5)(T/(257.14 + T)))`
- Sobre hielo, `T < 0 C`:
  `pws = 0.61115 exp((23.036 - T/333.7)(T/(279.82 + T)))`

Relación de humedad:

`W = 0.62198 pv / (P - pv)`

Entalpía de aire húmedo:

`h = 1.006 T + W(2501 + 1.86 T)`, `kJ/kg aire seco`.

Presión:

- La presión introducida directamente en `kPa` tiene prioridad.
- Si no se introduce, se estima por altitud con atmósfera estándar.

### Infiltración

#### Estimación de renovaciones en conservación positiva

Para la aplicación de media temperatura con interior de 0 °C o más y ambiente más caliente, el modo de puerta usa una aproximación empírica de ventilación natural. Permite comparar contra [Client360, cámaras frigoríficas](https://client360.intarcon.com/room/coldroom). La ecuación es propia y los valores de contraste son observaciones de la interfaz del 15 de diciembre de 2026.

`V = C × ancho × alto × segundos_abierta × √(g × alto × (T_ext − T_int) / (273.15 + T_int))`

Las dimensiones se expresan en m, las temperaturas en °C y la gravedad en m/s². La razón térmica representa la flotación por diferencia de temperatura. El volumen diario en m³ se expresa a condiciones interiores. Las renovaciones diarias son V dividido por el volumen interior. La masa de aire seco es V por la densidad interior. Se usa la diferencia de entalpías en las condiciones locales. La ventilación de referencia no recoge un factor de cortina ni de tráfico.

El coeficiente adimensional C = 0.0613 es la media redondeada de dos valores obtenidos despejando C a partir de las renovaciones mostradas, con 30 aperturas de 30 segundos cada una.

| Volumen | Puerta | Interior / exterior | Renovaciones por día | C |
|---|---|---|---|---|
| 120 m³ | 1.2 × 2.2 m | 3 / 32 °C | 1.8 | 0.06039 |
| 12 m³ | 0.8 × 1.8 m | 0 / 35 °C | 10.1 | 0.06217 |

La validación de potencia cubre las dos cámaras, 15 a 60 aperturas diarias e interiores de 3 y 8 °C. Otras condiciones son extrapolaciones. El redondeo de las renovaciones, la temperatura del suelo, el área de la puerta y las propiedades del empaque afectan la comparación. Este modelo no sirve para extracción mecánica, viento o flujo cruzado. La diferencia del 5 % es un criterio de prueba de estos ejemplos, sin garantía para otras instalaciones.

#### Conservación negativa, ciclos y salas

Se aplica la misma relación de flotación para lotes convencionales y salas. Por debajo de 0 °C, el coeficiente adimensional de intercambio es 0.0676. Se despejó con la lectura de 14.3 renovaciones por día de Client360 del 15 de diciembre de 2026 para 12 m³, aire interior a −20 °C, exterior a 35 °C y puerta de 0.8 × 1.8 m con 30 aperturas de 30 s. El volumen se expresa a condiciones interiores. Al salto entálpico se suma la solidificación de la humedad retirada, usando 333.55 kJ/kg de agua por el exceso positivo de humedad específica. Se supone que toda esa agua forma hielo. Se ensayaron cámaras de −25 a −18 °C y puertas de hasta 2 × 2.5 m. Es una aproximación de ingeniería ajustada con observaciones de la interfaz. Extrapolar a otras temperaturas, presiones, cortinas o vientos requiere comprobación independiente.

En salas y precámaras, se usa el mayor volumen entre la apertura natural y el caudal continuo exterior por 24 h. Este criterio reproduce la comparación con caudales de 0 y 29.424 m³/h cuando las aperturas no dominan. Revisa por separado los casos con extracción forzada, flujos simultáneos independientes o presión diferencial. No introduzcas el caudal de recirculación del evaporador.

#### Otros métodos de infiltración

Fuera del caso anterior, para puertas con intercambio natural y apertura cíclica se usa Gosney–Olama, según ASHRAE Handbook—Refrigeration, capítulo 24, ecuaciones 14–17 (SI), y la formulación de cámaras de EnergyPlus:

- [ASHRAE, cargas de instalaciones frigoríficas](https://handbook.ashrae.org/Handbooks/R26/SI/r26_ch24/r26_ch24_si.aspx)
- [EnergyPlus, Engineering Reference, Refrigeration Equipment](https://energyplus.net/assets/nrel_custom/pdfs/pdfs_v25.1.0/EngineeringReference.pdf), sección de infiltración de walk-ins, ecuaciones 18.160–18.163.

`Fm = [2 / (1 + (rho_pesado / rho_ligero)^(1/3))]^1.5`

`m_dot = 0.221 A rho_pesado sqrt(1 - rho_ligero/rho_pesado) sqrt(g H) Fm`

`masa_diaria = m_dot segundos_abierta Df factor_paso factor_trafico_puerta factor_trafico_global`

- `A`: área de puerta en m²; `H`: altura en m; `g=9.81 m/s²`.
- `0.221`: coeficiente de intercambio de la ecuación SI citada, adimensional.
- `rho`: kg de aire seco/m³, consistentes con la entalpía en kJ/kg de aire seco y EnergyPlus; `m_dot`: kg de aire seco/s a flujo establecido.
- `Df=0.8` para aperturas cíclicas con diferencia de temperatura >=11 K; `Df=1.1` para diferencias menores. Fuente: ASHRAE, apartado de factor de flujo de puertas. No es un coeficiente de descarga de un orificio.
- Se ordenan las densidades para representar ambos sentidos del intercambio. La carga frigorífica neta se limita a diferencias de entalpía positivas.
- El factor de paso es la fracción restante `(1-E)`, no la eficacia `E`. Se conservan los valores de protección de los proyectos previos (por ejemplo 0.72 significa reducción de 28%); son supuestos configurados, no eficacias certificadas de cortinas.
- Cada puerta aporta su tiempo diario completo. El máximo de puertas simultáneas no reduce la suma de energía diaria; esa concurrencia requeriría otro análisis de potencia pico y flujo cruzado.
- El multiplicador global de tráfico se aplica una sola vez. Un multiplicador específico de puerta, si existe, se aplica adicionalmente.
- No representa viento, diferencias de presión mecánica ni flujo cruzado por varias aberturas. En esos casos se requiere volumen medido o un estudio específico.

Otros métodos conservados:

- Renovaciones: `V = volumen_recinto x renovaciones_dia x factor_trafico_global`.
- Volumen medido: `V = m3/dia introducidos x factor_trafico_global` (a condiciones exteriores).

`Q = masa_aire_seco x max(0, h_exterior - h_interior) / 3600`, en kWh/día.

En estos otros métodos se reportan volumen exterior, masa de aire seco, diferencia de entalpía, energía sensible, latente y total. Para el desglose sensible se usa `(1.006 + 1.86 W_interior) DeltaT`, limitado entre cero y la carga neta; latente es el resto. Así el desglose suma exactamente el total, incluso con enfriamiento o secado compensatorio. No incluye calor adicional por congelación del condensado.

Ejemplo de verificación: cámara de 3 × 3 × 2.44 m a 0 °C/85% HR, exterior a 40 °C/70% HR, altitud 1650 m; puerta 1.2 × 2.2 m, 30 aperturas de 1 min/día y factor de paso 0.72: **44.9649 kWh/día** de infiltración. Se valida además el ejemplo de ASHRAE con A=7.431 m², H=3.048 m, densidades 1.41 y 1.25 kg/m³ y diferencia de entalpía 38.2 kJ/kg: aproximadamente 158.1 kW a flujo establecido.

### Producto

Sobre congelación:

`Q = m Cp_superior (Tin - Tout) / 3600`

Cruzando congelación completa:

`Q = Q_sensible_superior + m L + Q_sensible_inferior`

Congelación parcial:

`Q_latente = m L (fraccion_final - fraccion_inicial)`

El modo parcial evita saltos al cruzar mínimamente el punto de congelación.

Si hay producto entrante que se está enfriando, su temperatura final no puede ser menor que la del aire del recinto. La igualdad se permite como límite de equilibrio para la energía, con aviso de que no garantiza alcanzar ese valor en tiempo finito.

### Empaque

`Q = masa_base × (porcentaje_empaque / 100) × Cp_empaque × DeltaT / 3600`

En proceso se usa la masa diaria entrante. En conservación se usa el inventario si hay rotación y la masa entrante si falta inventario. Sin entrada, Q de empaque vale cero. Es una convención de comparación. En Client360, con 8000 kg almacenados, 5 % de cartón y 20 K, la diferencia entre incluir y omitir el cartón fue 12000 kJ/día y permaneció fija al variar la rotación. Frigo Espacios conserva el Cp introducido por el usuario, 1.4 kJ/(kg·K) en el ejemplo, para un total de 11200 kJ/día de empaque.

### Respiración

`Q = tasa_W_t x inventario_t x 24 / 1000`

Usa inventario promedio almacenado, no masa entrante diaria.

### Cargas internas

- Personas: `personas x W/persona x h / 1000`
- Iluminación: `area_piso x W/m2 x h / 1000`
- Ventiladores: consumo eléctrico completo; fracción configurable como calor al recinto.
- Bombas: consumo eléctrico completo; fracción configurable como calor al lado frío.
- Deshielo: energía eléctrica completa al consumo; solo la fracción térmica entra a la carga.

### Marco y deshielo en la calculadora convencional

La energía de la resistencia del marco en kWh es la potencia lineal en W/m multiplicada por el perímetro de la puerta y las horas del periodo, dividida entre 1000. Se cuenta una vez como electricidad directa y una vez como aporte térmico.

En los balances diarios y por lote, el usuario puede declarar que no hay aporte, introducir un horario eléctrico o estimar el aporte térmico. En la estimación se aplica 7.5 % por debajo de 0 °C y 3.75 % para temperatura positiva o cero al subtotal térmico previo al deshielo. Son proporciones empíricas adimensionales observadas en la herramienta de referencia, no propiedades del equipo. Con −20 °C y 74353 kJ de subtotal, el ventilador aporta 6480 kJ y el deshielo 5576 kJ. En preenfriamiento a 3 °C, 178762 kJ de subtotal dan 6704 kJ adicionales. La prueba de congelación cubre −25 a −18 °C y la de preenfriamiento 3 °C. Usar horario y potencia reales cuando se conozcan. No se añade consumo directo estimado de resistencias en este modo.

### Capacidad y consumo

En conservación, introduce las horas efectivas. La energía de deshielo se mantiene y no se vuelven a descontar paradas ni se aplica un margen adicional.

En Proceso alimentario y Farmacéutica, ingresa las horas diarias disponibles antes del deshielo. El motor descuenta una sola vez los minutos de deshielo, goteo y retardo por evento, más las horas de paro adicional cuando correspondan. Por ejemplo, con 20 h disponibles y cuatro deshielos de 30 min quedan 18 h útiles. Si las paradas igualan o superan las horas disponibles, el horario es inviable y se bloquea la selección.

- Energía térmica diaria: suma de cargas, `kWh/dia`.
- Carga promedio: `energia / 24`, `kW`.
- Capacidad por energía diaria: `energia / horas_netas`.
- Capacidad de proceso: carga del producto en su ventana objetivo más el resto en horas netas.
- Capacidad de selección en conservación: capacidad por energía diaria.
- Capacidad de selección en Proceso alimentario y Farmacéutica: máximo de capacidad diaria, proceso y recuperación, con margen explícito.
- Consumo mensual: `(energia_termica_diaria / COP + electricos_directos) x 30`.

### Referencias de prueba

La batería de pruebas de la calculadora reproduce los valores de potencia de Client360 en W y exige una diferencia absoluta relativa inferior al 5 % en cada caso. La cámara de 120 m³ usa aire a 3 °C, 80 % HR, ambiente a 32 °C, 50 % HR, 1550 m de altitud y suelo supuesto a 22 °C. Entran 2000 kg diarios de cerveza de 25 a 5 °C. Las cargas internas suman 14.02 kWh/día incluyendo las dos horas adicionales de ventiladores. En la cámara de 12 m³ a 8 °C se supuso un suelo a 22.7 °C usando la máxima media mensual mostrada. La ventilación se ensayó con 40 aperturas de 30 segundos. Ambos balances usan 18 h/día. Consulta los casos completos en [las pruebas del motor](../test/calc-engine.test.js).

### Pruebas adicionales del 15 de diciembre de 2026

Se capturaron 18 referencias de potencia total de [Client360](https://client360.intarcon.com/room/coldroom). Las pruebas comparan el error absoluto relativo de cada caso con 5 %. Incluyen condiciones de calibración y variaciones de esas mismas cámaras. Son pruebas de regresión, sin garantía fuera del conjunto ensayado.

| Aplicación | Casos | Condiciones | Diferencia máxima |
|---|---:|---|---:|
| Conservación negativa | 7 | 12 y 120 m³, de −25 a −18 °C, 30 y 60 aperturas diarias | 1.03 % |
| Sala de trabajo | 1 | 12 °C, sin producto entrante | 2.19 % |
| Precámara | 2 | 10 °C, salida del producto a 21.8 °C, con y sin aire exterior continuo | 1.45 % |
| Preenfriamiento | 4 | 1200 kg de 25 a 3 °C en 4, 8, 12 o 18 h | 0.48 % |
| Ultracongelación | 4 | 1200 kg de 25 a −18 °C en los mismos periodos | 2.92 % |

Se supuso suelo a 22.7 °C a partir de la media mensual máxima de la localidad, humedad exterior de 24.18 % y aire a 35 °C. El producto genérico en ultracongelación se modeló con 80 % de agua congelable y calor latente efectivo de 266.84 kJ/kg. Se mantuvieron los Cp mostrados, redondeados. Los resultados de ensayo son balances energéticos y no garantizan el tiempo real para alcanzar el centro del producto.

La configuración de suministro no cambia la carga del recinto con entradas idénticas. En CO₂ transcrítico y dos etapas se solicita un COP de catálogo para estimar electricidad y costo en la calculadora convencional. Sin ese dato se mantiene visible la potencia térmica y se omiten consumo total y costo.

## Industrial

Los seis escenarios industriales tienen pruebas de balances y unidades independientes de las comparaciones de cámaras con Client360. El cálculo de infiltraciones industriales se muestra por separado. Si aplica, intégralo en pérdidas adicionales una sola vez. La pantalla distingue la potencia frigorífica, las potencias eléctricas, el COP adimensional y la energía por día. En glicol, la potencia requerida en origen suma la demanda útil, las ganancias de tanque y tuberías y el calor de la bomba. En amoníaco se suma el calor de bomba a la potencia simultánea de los evaporadores. Estas pruebas no sustituyen los datos certificados de catálogo.

### Blast freezer

Entradas principales: masa por lote, lotes diarios, tiempo de abatimiento, empaque, motores, pérdidas y deshielo.

Formula:

`capacidad_proceso = energia_lote / horas_abatimiento + cargas_proceso_kW`

La capacidad de selección toma el mayor valor entre energía diaria, proceso instantáneo y recuperación.

### IQF

`Q_producto = flujo_kg_h x energia_especifica_kWh_kg`

Incluye producto, empaque, agua de glaseado, ventiladores, banda, vibradores, auxiliares, pérdidas y deshielo.

### Glaseado

`Q = m_agua Cp_agua (Tin - 0) + m_agua L fraccion_congelada + m_agua Cp_hielo (0 - Tout) fraccion_congelada`

### Sistemas secundarios

`P_hidraulica = caudal_m3_s x DeltaP_Pa / 1000`

`P_electrica = P_hidraulica / (ef_bomba x ef_motor)`

`Q_bomba = P_electrica x fraccion_lado_frio`

Capacidad transportada:

`Q_fluido = flujo_masico x Cp x DeltaT`

### Amoníaco bombeado

`m_vapor = Q_evaporador / efecto_frigorifico`

`m_circulado = m_vapor x relacion_recirculacion`

`flujo_requerido = m_circulado / densidad`

El resultado es preliminar y no sustituye diseño de tuberías, recipientes ni seguridad.

### CO2 transcrítico

No usa temperatura de condensación ficticia. Métodos válidos:

- COP certificado.
- Capacidad nominal / potencia nominal.
- Efecto frigorífico / trabajo específico.
- Tabla de desempeño ingresada por usuario.

`P_compresor = capacidad_requerida / COP`

`Q_rechazo = capacidad_requerida + P_compresor`

### Dos etapas

No usa factores arbitrarios. Usa COP introducido, capacidad/potencia de catálogo o datos de etapas alta/baja.


## Resultados y proyectos guardados

Los datos existentes conservan su `schemaVersion`. La nueva versión del motor recalcula proyectos y escenarios a partir de sus entradas; no presenta resultados de versiones anteriores como vigentes. Los casos incompatibles se conservan y se marcan para revisión. Al editar datos se ocultan los resultados anteriores hasta recalcular. La comparación usa un escenario base fijo, seleccionable, independiente del último cálculo.
