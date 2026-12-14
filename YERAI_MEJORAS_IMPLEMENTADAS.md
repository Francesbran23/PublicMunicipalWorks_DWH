# Mejoras de Yerai

## Resumen ejecutivo

El panel operativo local compara presupuesto y gasto, filtra obras por comunidad/región, texto, etapa, estado, programa y fechas, y muestra anomalías detectadas. No envía alertas automáticamente.

## Estado de las mejoras

| Mejora solicitada | Estado | Evidencia y alcance actual |
|---|---|---|
| Seguimiento presupuesto vs. gasto real | Implementada en backend, warehouse y panel | `fact_obra_mensual`, `v_ejercicio_presupuestario` y el resumen del panel exponen asignación, gasto, saldo y porcentaje. |
| Filtros de obras por región y periodo | Implementada en el panel y API local | `GET /api/public/obras` acepta los filtros opcionales `region`, `q`, `estado`, `etapa`, `fuente`, `desde` y `hasta`; si no se envían, se conserva la lista completa anterior. |
| Filtros aplicados a los marcadores del mapa | Pendiente | El bundle cartográfico está compilado y no se modificó; los filtros del panel actualizan la lista, no los marcadores existentes. |
| Alertas de retraso o desviación | Detección y presentación implementadas; notificación pendiente | El panel consulta y presenta los retrasos y reglas C1-C3 del warehouse. No hay envío automático por correo, SMS ni notificación push. |

## 1. Presupuesto aprobado contra gasto real

### Ya implementado

La vista [`v_ejercicio_presupuestario`](db/arquitectura/FUNCIONES%20Y%20TRIGGERS.sql) calcula:

- Obras financiadas.
- Presupuesto asignado.
- Monto ejercido.
- Saldo pendiente.
- Porcentaje de ejercicio.

La dimensión/hecho mensual contiene campos equivalentes por obra:

- `presupuesto_total`.
- `costo_acumulado`.
- `saldo_presupuesto`.
- `porcentaje_ejercido`.

Esto permite comparar presupuesto aprobado y gasto real, además de desglosar el ejercicio por fuente presupuestaria y período.

### Siguiente mejora

Desglosar el costo por rubro. El modelo actual contiene costos por categoría en `public.costos`, pero una vista que los resuma por obra, periodo y categoría permitiría detectar ahorros y sobrecostos con mayor precisión.

Consulta base sugerida:

```sql
SELECT
    po.id_obra,
    c.categoria,
    SUM(c.costo) AS gasto_por_rubro
FROM public.presupuesto_obra po
JOIN public.costos c
  ON c.id_presupuesto = po.id_presupuesto
GROUP BY po.id_obra, c.categoria
ORDER BY po.id_obra, c.categoria;
```

## 2. Mapa con filtros

### Ya implementado

El mapa [`docs/mapa/`](docs/mapa/) puede localizar obras por comunidad y mostrar el estado geográfico. Las interfaces de director y supervisor incluyen filtros por texto, fechas y obra.

### Pendiente

El mapa debe ofrecer controles explícitos para:

- Región o comunidad.
- Tipo/nombre de obra.
- Etapa de avance.
- Periodo.
- Fuente de financiamiento.

La operación debe aplicarse al conjunto de marcadores y actualizar el panel lateral sin recargar toda la página.

## 3. Alertas de retraso y desviación

### Ya implementado

La vista [`v_obras_retraso`](db/arquitectura/FUNCIONES%20Y%20TRIGGERS.sql) identifica obras cuyo indicador `tiene_retraso` es verdadero en el período máximo.

La vista [`v_anomalias_deteccion`](db/arquitectura/FUNCIONES%20Y%20TRIGGERS.sql) implementa tres reglas:

- C1: desviación de costo superior a tres desviaciones estándar.
- C2: más de 120 días de retraso.
- C3: avance físico menor al 30 % con avance presupuestario mayor al 80 %.

El backend expone ambas mediante `/api/analitica/obras-retraso` y `/api/analitica/anomalias`.

### No implementado

No se encontró:

- Servicio programado que revise periódicamente las vistas.
- Cola de mensajes o tarea de cron.
- Tabla persistente de alertas enviadas.
- Correo, SMS o notificación interna.
- Registro de confirmación o atención de una alerta.

### Implementación recomendada

Crear `warehouse.alertas_obra` con estado, severidad, obra, regla y fecha. Añadir un proceso periódico que consulte las vistas C1-C3 y genere alertas sólo cuando cambien. Exponer `/api/alertas` y mostrar una campana de notificaciones con filtros por estado.

## Conclusión

El seguimiento financiero y los filtros del panel/API local están implementados. Los filtros no cambian los marcadores del mapa. Las alertas se muestran al abrir el panel, pero no se envían automáticamente.
