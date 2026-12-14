# Mejoras operativas y compatibilidad

Las mejoras se agregaron como extensiones: las respuestas previas de la API se conservan cuando no se envían filtros, y no se reemplazaron los flujos existentes de autenticación, propuestas, informes ni mapa.

## Panel de seguimiento

En el montaje local de Docker, la portada enlaza a `http://localhost:8085/reportes.html`. El panel consulta el backend para mostrar:

- Promedios de avance físico y financiero.
- Presupuesto asignado, suma de costos registrados y saldo calculado.
- Resumen por estado y presupuesto por comunidad.
- Lista filtrable de obras.
- Hallazgos de retraso y anomalía.
- Exportaciones CSV de presupuesto, retrasos y anomalías.

El botón **Imprimir / Guardar PDF** abre la impresión del navegador; desde ahí se puede elegir “Guardar como PDF”. Los CSV se abren con Excel, pero no son archivos XLSX. Las páginas estáticas de GitHub Pages son una demostración aislada y no reciben estos endpoints locales.

### Filtros de la API pública

`GET /api/public/obras` sigue devolviendo la lista completa si no recibe parámetros. Se pueden añadir filtros opcionales:

```text
?region=R001
?q=pavimentación
?estado=retrasada
?etapa=3
?fuente=FISM
?desde=2025-01-01&hasta=2025-12-31
```

Los valores admitidos para `estado` son `completada`, `en_progreso` y `retrasada`. Las fechas usan formato ISO `AAAA-MM-DD`.

### Descarga CSV

```text
GET /api/analitica/presupuesto/export.csv
GET /api/analitica/obras-retraso/export.csv
GET /api/analitica/anomalias/export.csv
```

Las vistas disponibles se validan con una lista permitida y la descarga se limita a 5,000 filas por solicitud. Los valores de texto que podrían interpretarse como fórmulas en una hoja de cálculo se escapan al exportar.

## Observaciones ciudadanas

Los pobladores autenticados pueden enviar una observación ligada a una obra, elegir categoría y consultar la respuesta de seguimiento. El personal con rol `director`, `supervisor` o `secretario` puede revisar y responder.

```text
POST  /api/observaciones
GET   /api/observaciones/mis
GET   /api/observaciones?estado=RECIBIDO&limite=100
PATCH /api/observaciones/<id>/seguimiento
```

La interfaz está añadida al módulo local de Presupuesto Participativo. Mantiene el token de poblador existente; el personal usa los encabezados de rol/usuario que ya utiliza el sistema.

## Migración de base de datos

Las bases nuevas crean la tabla al inicializar PostgreSQL. Para una base existente, ejecutar la migración aditiva una sola vez desde PowerShell en la raíz del proyecto:

```powershell
Get-Content -Raw db/migrations/20261213_observaciones_obra.sql |
  docker compose -f docker/compose.yml exec -T db psql -v ON_ERROR_STOP=1 -U obras -d obras_publicas
```

La migración usa `IF NOT EXISTS` y no elimina ni modifica las tablas existentes. No es necesario borrar volúmenes ni volver a ejecutar el generador de datos.

## Reiniciar y abrir la versión local

Desde PowerShell, en la raíz del repositorio:

```powershell
docker compose -f docker/compose.yml up -d --build
docker compose -f docker/compose.yml ps
curl.exe --fail http://localhost:5000/api/health
```

La migración se monta como archivo de inicialización para bases nuevas, pero PostgreSQL no vuelve a ejecutar archivos de `/docker-entrypoint-initdb.d` en un volumen ya creado. Para bases existentes, primero ejecutar el comando de migración de arriba. Después del arranque, abrir `http://localhost:8085/` y usar **Panel de seguimiento** o **Propuestas de la Comunidad**. No usar `down -v`: eso borraría los datos locales.

## Límites deliberados

- Los filtros se aplican a la lista de obras del panel/API; no alteran los marcadores de la compilación original del mapa.
- Las anomalías se presentan cuando se consulta el panel, pero no existe un proceso de cron ni envío automático de correo/SMS/push.
- El panel se actualiza al cargar o recargar; no usa WebSocket ni actualización en streaming.
- La generación directa de PDF/XLSX desde el servidor no se añadió; se ofrece impresión a PDF desde el navegador y CSV compatible con Excel.
- Las observaciones ciudadanas no incluyen adjuntos y no guardan un historial de cada transición de estado; conservan la última respuesta y estado.
- El panel es parte del montaje operativo local. La demostración estática publicada no se conecta al backend ni a la base de datos.
