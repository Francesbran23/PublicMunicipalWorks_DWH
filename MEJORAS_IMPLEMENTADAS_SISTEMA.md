# Mejoras implementadas en el sistema

Este documento resume las mejoras desarrolladas por Carapia, Yerai y Taylin, y explica dónde se pueden visualizar en la versión local ejecutada con Docker.

## Cómo iniciar el sistema

Desde la raíz del proyecto:

```powershell
docker compose -f docker/compose.yml up -d --build
docker compose -f docker/compose.yml ps
```

Verificar que la API responde:

```powershell
Invoke-WebRequest -UseBasicParsing http://localhost:5000/api/health
```

Accesos principales:

- Portada: `http://localhost:8085/`
- Panel de seguimiento: `http://localhost:8085/reportes.html`
- Mapa ciudadano: `http://localhost:8085/mapa/`
- Propuestas: botón **Propuestas de la Comunidad** de la portada

No usar `down -v`, porque ese comando elimina los datos y volúmenes locales.

## Mejoras de Carapia

### Dashboard físico y financiero

**Estado:** implementada.

**Ubicación:** `http://localhost:8085/reportes.html`.

**Qué muestra:**

- Número de obras activas, completadas y retrasadas.
- Avance físico y financiero promedio.
- Presupuesto asignado.
- Monto ejercido y saldo pendiente.
- Presupuesto agrupado por región.
- Estado general de las obras.

**Cómo verla:** abrir la portada, pulsar **Panel de seguimiento** y consultar la sección **Resumen de avance**.

### Reportes PDF y archivos CSV

**Estado:** implementada parcialmente.

**Ubicación:** sección superior y de filtros del panel de seguimiento.

**Qué permite:**

- Descargar presupuesto en CSV.
- Descargar obras retrasadas en CSV.
- Descargar anomalías en CSV.
- Pulsar **Imprimir / Guardar PDF** y elegir Guardar como PDF en el navegador.

**Límite:** la generación directa de PDF y XLSX desde el servidor todavía no está implementada.

### Mejoras del mapa ciudadano

**Estado:** implementada parcialmente.

**Ubicación:** botón **Mapa Ciudadano** de la portada o `http://localhost:8085/mapa/`.

**Qué permite:** mostrar obras georreferenciadas, abrir fichas de los marcadores, cambiar tema e idioma y seleccionar proveedores del mapa base.

**Límite:** no toda la información de presupuesto, responsable e informes se presenta todavía en una ficha completamente unificada.

## Mejoras de Yerai

### Seguimiento de presupuesto aprobado contra gasto real

**Estado:** implementada.

**Ubicación:** panel de seguimiento, en los indicadores financieros y la tabla de obras.

**Qué muestra:** presupuesto asignado, monto ejercido, saldo pendiente y porcentaje o avance financiero disponible.

**Cómo verla:** abrir el panel y revisar los indicadores superiores y las columnas de presupuesto y avance financiero del listado de obras.

### Filtros de obras

**Estado:** implementada en el panel y en la API.

**Ubicación:** sección **Buscar y filtrar obras** dentro del panel.

**Filtros disponibles:**

- Texto.
- Comunidad o región.
- Estado.
- Etapa.
- Fuente o programa.
- Fecha desde.
- Fecha hasta.

**Cómo verla:** seleccionar valores y pulsar **Aplicar filtros**. Los filtros pueden limpiarse con **Limpiar**.

**Límite:** los filtros actualizan la lista y las consultas del panel, pero todavía no modifican los marcadores del mapa.

### Alertas de retraso y desviación

**Estado:** implementada como detección y presentación.

**Ubicación:** sección **Alertas de retraso y desviación detectadas** del panel.

**Reglas disponibles:**

- C1: desviación de costo superior a tres desviaciones estándar.
- C2: más de 120 días de retraso.
- C3: avance físico menor al 30 % cuando el avance financiero supera el 80 %.

**Cómo verla:** abrir el panel y desplazarse a la sección final de alertas. También se puede descargar el reporte mediante **Anomalías CSV**.

**Límite:** no existe una tarea automática de correo, SMS, mensajería o notificaciones internas.

## Mejoras de Taylin

### Registro de pobladores y propuestas

**Estado:** implementada.

**Ubicación:** botón **Propuestas de la Comunidad** de la portada.

**Flujo:**

1. Pulsar **Propuestas de la Comunidad**.
2. Pulsar **Iniciar sesión / Registrarse**.
3. Crear una cuenta de poblador o iniciar sesión.
4. Pulsar **Registrar nueva propuesta**.
5. Completar título, región, descripción, beneficiados y ventajas.
6. Publicar la propuesta.

La propuesta aparece en:

- **Todas las propuestas**.
- **Trending del cuatrimestre**, según su cantidad de votos.
- **Cercanas a ti**, después de permitir la geolocalización.

### Votos ciudadanos

**Estado:** implementada.

**Ubicación:** cualquier tarjeta de propuesta dentro del módulo de presupuesto participativo.

**Flujo:**

1. Iniciar sesión como poblador.
2. Abrir una propuesta.
3. Pulsar **Votar por esta propuesta**.
4. Cada poblador dispone de hasta tres votos por cuatrimestre.

### Observaciones ciudadanas

**Estado:** implementada en el backend y en la interfaz local de propuestas.

**Flujo del poblador:**

1. Entrar a **Propuestas de la Comunidad**.
2. Iniciar sesión como poblador.
3. Abrir el apartado de observaciones.
4. Seleccionar una obra, categoría y comentario.
5. Enviar la observación.
6. Consultar estado y respuesta municipal en el historial personal.

**Estados disponibles:** recibido, en revisión, respondido y cerrado.

**Flujo del personal autorizado:**

1. Iniciar sesión con rol `director`, `supervisor` o `secretario`.
2. Abrir el panel de seguimiento.
3. Consultar **Seguimiento de observaciones ciudadanas**.
4. Cambiar el estado y escribir una respuesta.
5. Guardar el seguimiento.

Los datos se conservan en PostgreSQL. No se añadieron adjuntos ni un historial detallado de cada transición de estado.

### Accesos por rol

**Estado:** implementada parcialmente.

**Ubicación:** botones de Director, Supervisor, Proyectista y Secretaría de la portada.

El backend comprueba usuario, rol permitido y cuentas `DEMO-*` de sólo lectura. Falta una bitácora completa de login exitoso o fallido, consultas sensibles y cambios sensibles.

### Velocidad y estabilidad

**Estado:** base implementada; validación continua pendiente.

El sistema incluye índices, particiones de hechos de auditoría, vistas analíticas y herramientas de medición. Sin embargo, todavía debe ejecutarse periódicamente la carga concurrente, guardar históricos de medición y definir umbrales de aceptación.

## Mejoras completas

- Dashboard físico y financiero.
- Presupuesto asignado, ejercicio y saldo.
- Presupuesto por región.
- Filtros de obras en el panel y API.
- Descargas CSV.
- Impresión/guardado PDF mediante el navegador.
- Detección y presentación de retrasos y anomalías.
- Mapa ciudadano local con marcadores.
- Registro de pobladores.
- Registro, consulta y votación de propuestas.
- Geolocalización para propuestas cercanas.
- Observaciones relacionadas con obras.
- Respuesta y seguimiento municipal de observaciones.
- Roles internos y protección de cuentas demostrativas.

## Mejoras parciales o pendientes

- Ficha única completa de obra en el mapa.
- Filtros del panel aplicados a los marcadores del mapa.
- Generación directa de PDF/XLSX desde el servidor.
- Alertas automáticas por correo, SMS o notificación.
- Tabla persistente de alertas enviadas y confirmadas.
- Bitácora exhaustiva de accesos y consultas.
- Pantalla administrativa de actividad y auditoría.
- Adjuntos en observaciones.
- Historial de cada transición de estado.
- Pruebas periódicas de carga y recuperación documentadas.
