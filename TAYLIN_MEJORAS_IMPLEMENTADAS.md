# Mejoras de Taylin Jimenez

## Resumen ejecutivo

El sistema mantiene propuestas y votos y añade observaciones ligadas a una obra, con seguimiento y respuesta interna. El formulario está disponible en el módulo local de Presupuesto Participativo al iniciar sesión como poblador. La auditoría exhaustiva de cada consulta/login sigue pendiente.

## Estado de las mejoras

| Mejora solicitada | Estado | Evidencia y alcance actual |
|---|---|---|
| Formularios de opinión y seguimiento ciudadano | Implementada para el backend local | Pobladores autenticados pueden registrar observaciones ligadas a obras y consultar estado/respuesta; el personal autorizado actualiza seguimiento. Las bases existentes requieren la migración aditiva. |
| Accesos por roles y registro de actividad | Implementada parcialmente | Hay autenticación, roles internos y decoradores de autorización. Hay una tabla de hechos de auditoría y trazabilidad SCD 2. Falta un log completo de consultas, cambios, inicios de sesión y respuestas de cada usuario. |
| Optimización para velocidad y estabilidad | Base implementada; validacion continua pendiente | Hay índices, particiones, vistas y herramientas de medición de rendimiento. Falta ejecutar y verificar regularmente pruebas de carga y definir objetivos operativos confirmados. |

## 1. Opinión y seguimiento ciudadano

### Ya implementado

El módulo [`backend/routes/propuestas.py`](backend/routes/propuestas.py) permite:

- Registrar un poblador.
- Ver propuestas públicas.
- Buscar propuestas cercanas.
- Registrar una propuesta de obra.
- Votar hasta tres veces por cuatrimestre.
- Evitar votos duplicados en el mismo periodo.

El esquema también contiene `propuestas_obras` y `votos_propuestas`.

Las propuestas y votos se transforman en eventos del warehouse mediante disparadores de auditoría. `backend/routes/observaciones.py` añade registro ciudadano, consulta personal y actualización de respuesta por personal autorizado.

### Implementado

- Comentario relacionado con una obra, con categorías.
- Estado: recibido, en revisión, respondido o cerrado.
- Respuesta del personal, visible al poblador autenticado.
- Historial personal de observaciones.

No se agregó adjunto específico a las observaciones; se conservan los flujos existentes de evidencia fotográfica en informes.

Las rutas nuevas son `POST /api/observaciones`, `GET /api/observaciones/mis`, `GET /api/observaciones` (director, supervisor o secretario) y `PATCH /api/observaciones/<id>/seguimiento` (director, supervisor o secretario). El cliente local integra el formulario en el módulo de participación.

## 2. Acceso por roles y actividad

### Ya implementado

El backend usa `require_auth(*allowed_roles)` en rutas de director, supervisor, proyectista y secretaría. Cada endpoint puede comprobar:

- Usuario autenticado.
- Rol permitido.
- Bloqueo de cambios para cuentas `DEMO-*`.

La vista `v_trazabilidad_obra` reconstruye eventos asociados a una obra. El hecho `fact_eventos_auditoria` registra eventos, usuarios ejecutores, documentos y montos.

### Falta implementar

- Registro de login exitoso y fallido.
- Registro de consultas sensibles.
- Registro de todos los cambios sensibles con usuario, fecha e IP.
- Protección de datos sensibles en respuestas públicas.
- Auditoría central independiente de los disparadores actuales.
- Pantalla administrativa de revisión de actividad.

### Implementacion propuesta

Crear `warehouse.fact_actividad_usuario` o `public.bitacora_acceso` con:

- Usuario.
- Rol.
- Acción.
- Recurso.
- Fecha/hora.
- Resultado.
- Dirección IP o identificador de origen.
- Resultado de autorización.

Toda operación debe registrar los datos mínimos necesarios y evitar almacenar contraseñas o secretos.

## 3. Velocidad y estabilidad

### Ya implementado

El esquema contiene índices sobre claves de dimensiones y hechos, incluida la vista de obras con retraso y relaciones principales.

El warehouse particiona `fact_eventos_auditoria` por año.

La ruta `/api/public/obras` fue optimizada para evitar consultas repetidas y el repositorio incluye scripts de medición de rendimiento.

El script [`scripts/medir_rendimiento.py`](scripts/medir_rendimiento.py) mide:

- Latencia de rutas públicas y analíticas.
- Rendimiento sostenido.
- Consultas analíticas con `EXPLAIN ANALYZE`.
- Escrituras que disparan sincronización SCD 2.

### Falta cerrar

- Ejecutar la medición en cada release.
- Guardar resultados históricos.
- Configurar umbrales de aceptación.
- Probar carga concurrente realista.
- Verificar recuperación ante reinicios y caídas.
- Revisar consultas lentas periódicamente.
- Confirmar la estabilidad de la versión estática y de Docker Compose.

### Criterios recomendados

- Tiempo p95 de rutas públicas por debajo del objetivo definido.
- Consultas analíticas documentadas con p95 e infraestructura.
- Prueba con carga superior al uso esperado.
- Sin errores 5xx durante la prueba.
- Recuperación automática al reiniciar servicios.

## Conclusión

Las propuestas y votos siguen funcionando y se complementan con seguimiento ciudadano. Para una base existente se aplica la migración aditiva indicada en `MEJORAS_OPERATIVAS.md`; no se borran volúmenes. La auditoría completa de accesos/consultas no se añadió; se conservan roles, índices y herramienta de medición.
