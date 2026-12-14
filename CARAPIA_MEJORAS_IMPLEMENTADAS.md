# Mejoras de Carapia

## Resumen ejecutivo

El panel operativo local reúne indicadores de avance físico y financiero, resultados filtrables y descargas CSV. Estas funciones usan el backend de Docker; no están conectadas al demo estático de GitHub Pages.

## Estado de las mejoras

| Mejora solicitada | Estado | Evidencia y alcance actual |
|---|---|---|
| Dashboards con avance físico y financiero | Implementada en el panel operativo local | `reportes.html` presenta avances, presupuesto asignado, suma de costos registrados, saldo calculado y presupuesto por región. Actualiza al abrir o recargar; no usa streaming en tiempo real. |
| Mapas interactivos por ubicación | Implementada parcialmente | El mapa público muestra obras georreferenciadas y permite abrir información de cada marcador. El sistema tiene datos de región, responsable, fechas, presupuesto y fuente, pero no todas están presentadas juntas en una ficha única ni con un flujo uniforme en la versión estática. |
| Reportes PDF y Excel | Parcialmente implementada | El panel permite imprimir/guardar la vista como PDF desde el navegador y descargar CSV que puede abrirse con Excel. No genera PDF/XLSX directamente desde el servidor. |

## 1. Dashboard físico y financiero

### Ya implementado

El endpoint [`get_public_resumen`](backend/routes/public.py) entrega:

- Obras activas, completadas y retrasadas.
- Inversión total.
- Avance físico promedio.
- Comunidades impactadas.
- Presupuesto por región.
- Obras recientes.
- Duración promedio.
- Principales constructoras.
- Avance financiero promedio.
- Presupuesto asignado, suma de costos registrados y saldo calculado.

El módulo de supervisor permite registrar y visualizar el avance físico y financiero por informe. Los datos se encuentran en las rutas de supervisor y en las vistas analíticas del warehouse.

### Límite actual

- Actualización automática o refresco periódico sin recargar.
- Tendencias históricas mensuales con gráficas.

### Panel disponible

El panel disponible está en [`reportes.html`](reportes.html). Se enlaza desde la portada local y consume las rutas de resumen y análisis sin reemplazar los paneles existentes.

## 2. Mapa interactivo de obras

### Ya implementado

El sitio incluye el mapa ciudadano en [`docs/mapa/`](docs/mapa/) y el enlace público desde [`docs/index.html`](docs/index.html). Los datos del mapa incluyen posiciones geográficas resueltas y obras sintéticas con comunidad, barrio y estado.

Las vistas y tablas permiten recuperar:

- Responsable/supervisor.
- Fechas de inicio y final.
- Presupuesto.
- Costo acumulado.
- Fuente de financiamiento.
- Región y constructora.

### Falta completar

- Centralizar toda esta información en una sola ficha de marcador.
- Mostrar novedades o últimos informes al seleccionar una obra.
- Exponer el enlace directo a detalle de obra en la versión estática.

## 3. Reportes PDF y Excel

### Implementado parcialmente

El panel tiene botones de exportación CSV para presupuesto, retrasos y anomalías. El botón de impresión permite guardar una copia PDF desde el diálogo del navegador. La generación directa de PDF/XLSX desde servidor sigue pendiente.

### Descargas disponibles

La exportación usa `/api/analitica/<vista>/export.csv`, con lista blanca de vistas y límite de filas. Para generar PDF/XLSX de servidor se requiere acordar plantillas, filtros y añadir una biblioteca de documentos.

## Conclusión

El dashboard y las exportaciones CSV/impresión están integrados a la pila local. Para verlos, se sirve `reportes.html` desde el contenedor web reconstruido. El mapa conserva sus fichas actuales y requiere integración adicional para mostrar todos los campos en cada marcador.
