# Entrega - Segundo parcial

## 1. Descripcion del sistema

El sistema es un almacén de datos geoespacial para el monitoreo de obras públicas municipales de Temascaltepec, Estado de México. Conserva el registro operacional en tablas `public.*` y organiza la información analítica en el esquema `warehouse.*`.

Sus componentes principales son:

- **PostgreSQL:** almacena el esquema operacional, las dimensiones, los hechos y las vistas analíticas.
- **Flask:** expone una API REST de consulta y operación.
- **Nginx:** sirve la interfaz web local y dirige las peticiones a la API.
- **Docker Compose:** levanta PostgreSQL, pgAdmin, la API y la interfaz.
- **Warehouse:** incluye dimensiones SCD 2 para obra, región, constructora, personal y presupuesto; hechos mensuales de obra y hechos de auditoría; y vistas analíticas.
- **Almacenamiento de objetos:** conserva evidencia fotográfica, sin convertirla en una fuente consultable del lakehouse.

El conjunto sintético montado contiene **1,247 obras**, **55 comunidades**, **29,928 filas** de `fact_obra_mensual`, **2,341 pobladores**, **2,156 propuestas** y **8,723 votos**. También se declaró un presupuesto sintético total de $127.4 millones de pesos mexicanos.

## 2. Incidencia del montaje y resolucion

### Incidencia

La instalación debía cargar desde una base limpia, sin depender de un volcado ya preparado ni de una carga manual posterior. Al revisar la estructura original aparecieron dos problemas:

1. Algunas claves foráneas podían apuntar a tablas aún no creadas porque el DDL no estaba organizado por dependencias.
2. Varias claves declaradas como `character` sin longitud se comportaban como `character(1)` en PostgreSQL. Por ejemplo, no podían almacenar identificadores como `OBRA-0001`.

El montaje automatizado está definido en `docker/compose.yml` y carga, en este orden:

```text
1. db/DDLBASEObPub.sql
2. db/arquitectura/ESQUEMA DEL DATA WAREHOUSE.sql
3. db/arquitectura/FUNCIONES Y TRIGGERS.sql
```

### Resolucion aplicada

- Se reordenaron las tablas operacionales conforme a sus dependencias. Por ejemplo, `acta_entrega` se crea después de `obra`.
- Las columnas usadas como identificadores textuales se declararon como `text` o `character varying`, nunca como `character` sin longitud.
- El servicio `db` inicializa el esquema automáticamente mediante el montaje de los archivos SQL en `/docker-entrypoint-initdb.d`.
- El perfil `tools` ejecuta por separado el poblado, mediante:

```powershell
docker compose -f docker/compose.yml up -d --build
docker compose -f docker/compose.yml --profile tools run --rm seed
```

Docker Desktop y PostgreSQL 16 estaban disponibles en el entorno. La instancia respondió con `/var/run/postgresql:5432 - accepting connections` y se comprobó que existían 1,247 filas en `public.obra`, 1,247 versiones base en `warehouse.dim_obra` y 29,928 filas en `warehouse.fact_obra_mensual`.

### Pasos pendientes o intentos fallidos

No quedó pendiente la carga de la base ni el cambio del DDL.

Una comprobación auxiliar del entorno Windows fue distinta del montaje Docker:

```powershell
python scripts/generate_synthetic_data.py --verificar
```

Falló antes de validar la población por una dependencia ausente en el Python local:

```text
ModuleNotFoundError: No module named 'faker'
```

Este fallo no impidió el montaje porque el servicio `seed` usa las dependencias de `backend/requirements.txt` dentro del contenedor. Tampoco se ejecutó RelaX durante esta entrega desde esta sesión: no está instalado ni compartido como servicio/browser en el entorno disponible. No obstante, los operadores y los datos usados permiten representar las consultas; las expresiones RelaX equivalentes se incluyen al final de cada consulta.

## 3. Consultas seleccionadas

Las tres consultas provienen de vistas y relaciones del backend/almacén:

| Consulta | Operación principal | Operadores incluidos |
|---|---|---|
| Obras con retraso | Selección | Selección, reuniones externas y proyección |
| Participación por región y año | Reunión/agrupación | Reunión externa izquierda, selección, proyección y agregación |
| Ejercicio presupuestario por fuente | Reunión/agrupación | Reuniones internas, selección implícita por período, proyección y agregación |

### Consulta 1: obras con retraso

**Pregunta:** ¿qué obras tienen el indicador de retraso activo en el último período registrado y qué datos permiten identificarlas y supervisarlas?

**Álgebra relacional:**

```text
π[
  obra_id, nombre_obra, codigo_expediente, etapa_nombre,
  estado_nombre, fecha_inicio, fecha_final, fecha_final_real,
  comunidad, barrio, constructora, supervisor,
  presupuesto_total, costo_acumulado, saldo_presupuesto,
  porcentaje_ejercido, dias_retraso,
  informes_registrados, imagenes_evidencia
](
  σ[
    tiene_retraso = true
    ∧ tiempo_key = max_tiempo(fact_obra_mensual)
  ](
    fact_obra_mensual
      ⟕ dim_obra
      ⟕ dim_region
      ⟕ dim_constructora
      ⟕ dim_personal
  )
)
```

**Operador principal:** selección por `tiene_retraso = true`, limitada al máximo `tiempo_key`.

**Árbol de operadores:**

```text
                         π (atributos de salida)
                                      |
             σ (tiene_retraso=true y último período)
                                      |
                    ⟕ dim_personal (supervisor)
                                      |
                    ⟕ dim_constructora
                                      |
                    ⟕ dim_region
                                      |
             fact_obra_mensual ⋈ dim_obra
```

**SQL equivalente sobre la base montada:**

```sql
SELECT *
FROM warehouse.v_obras_retraso
ORDER BY obra_id;
```

**Resultado obtenido:** la vista devolvió **564 obras con retraso**. Las primeras cinco con mayor atraso fueron:

| obra_id | nombre_obra | dias_retraso | comunidad |
|---|---|---:|---|
| OBRA-0051 | Construcción de escuela primaria #51 | 600 | El Tule |
| OBRA-0694 | Construcción de sistema de alcantarillado #694 | 589 | San Miguel |
| OBRA-0638 | Instalación de alumbrado público #638 | 585 | La Palmilla |
| OBRA-1083 | Construcción de cancha deportiva #1083 | 562 | Los Pinos |
| OBRA-0856 | Construcción de puente peatonal #856 | 556 | Santa Fe |

**Correspondencia algebraica:** `fact_obra_mensual` contiene el indicador y los valores mensuales; la selección conserva sólo las filas marcadas con retraso y del último período. Después, las reuniones externas añaden obra, región, constructora y supervisor sin descartar una obra si falta un atributo opcional. La proyección deja únicamente las columnas solicitadas.

**Ejecución PostgreSQL:** `EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)` devolvió 5 filas en 1.705 ms en la consulta limitada. El plan realizó un índice sobre el último período y reuniones por claves de dimensión.

**RelaX:** puede expresarse con la selección sobre `fact_obra_mensual` y reuniones por `obra_key`, `region_key`, `constructora_key` y `supervisor_key`. Se recomienda cargar pequeñas tablas exportadas de las dimensiones y usar `LEFT JOIN` si el simulador soporta la sintaxis de reunión externa.

### Consulta 2: participación ciudadana

**Pregunta:** ¿cuántas propuestas y votos existen para la región “El Aguacate” en el año de convocatoria 2025, cuántos votantes únicos participaron y cuál fue el promedio de votos por persona?

**Álgebra relacional:**

```text
γ[
  region, anio_convocatoria;
  COUNT(DISTINCT propuesta_id) → total_propuestas,
  COUNT(DISTINCT poblador_key) → votantes_unicos,
  COUNT(evento_key) → total_votos,
  ROUND(COUNT(evento_key)/COUNT(DISTINCT poblador_key),2)
    → promedio_votos_por_persona
](
  σ[
    region = "El Aguacate"
    ∧ anio_convocatoria = 2025
  ](
    dim_propuesta
      ⟕ σ[codigo_evento = "VOTO_EMITIDO"](
          fact_eventos_auditoria ⋈ dim_tipo_evento
      )
  )
)
```

**Operador principal:** reunión externa izquierda seguida de agrupación y agregación.

**Árbol de operadores:**

```text
             γ (region, anio; COUNT, ROUND)
                            |
              σ (El Aguacate, 2025)
                            |
dim_propuesta  ⟕  σ(codigo_evento='VOTO_EMITIDO')
                            |
                 fact_eventos_auditoria
                        ⋈ dim_tipo_evento
```

**SQL equivalente sobre la base montada:**

```sql
SELECT
    dp.region,
    dp.anio_convocatoria,
    COUNT(DISTINCT dp.propuesta_id) AS total_propuestas,
    COUNT(DISTINCT v.poblador_key) AS votantes_unicos,
    COUNT(v.evento_key) AS total_votos,
    ROUND(
        COUNT(v.evento_key)::NUMERIC
        / NULLIF(COUNT(DISTINCT v.poblador_key), 0),
        2
    ) AS promedio_votos_por_persona
FROM warehouse.dim_propuesta dp
LEFT JOIN warehouse.fact_eventos_auditoria v
       ON dp.propuesta_key = v.propuesta_key
      AND v.tipo_evento_key = (
          SELECT tipo_evento_key
          FROM warehouse.dim_tipo_evento
          WHERE codigo_evento = 'VOTO_EMITIDO'
      )
WHERE dp.region = 'El Aguacate'
  AND dp.anio_convocatoria = 2025
GROUP BY dp.region, dp.anio_convocatoria;
```

**Resultado obtenido:**

| region | anio_convocatoria | total_propuestas | votantes_unicos | total_votos | promedio_votos_por_persona |
|---|---:|---:|---:|---:|---:|
| El Aguacate | 2025 | 12 | 40 | 86 | 2.15 |

**Correspondencia algebraica:** la selección sobre `dim_tipo_evento` identifica únicamente los votos emitidos. La reunión externa conserva las propuestas aunque no tengan voto. La selección por región y año reduce las filas antes de aplicar `γ`; las operaciones `COUNT(DISTINCT ...)` representan las agregaciones mostradas en el SQL.

**RelaX:** esta consulta requiere reunión externa y agregación por `region` y `anio_convocatoria`. Si RelaX no soporta el cálculo con votos emitidos, puede resolverse primero con una selección sobre `fact_eventos_auditoria`, después una reunión con `dim_propuesta` y finalmente el agrupamiento.

### Consulta 3: ejercicio presupuestario por fuente

**Pregunta:** ¿cuántas obras financia la fuente FORTAMUN-2024, cuál fue su presupuesto asignado, cuánto se ejerció y qué saldo quedó pendiente en el último período?

**Álgebra relacional:**

```text
γ[
  fuente_id, grado_nivel, programa;
  COUNT(DISTINCT obra_key) → obras_financiadas,
  SUM(presupuesto_total) → presupuesto_asignado,
  SUM(costo_acumulado) → monto_ejercido,
  SUM(saldo_presupuesto) → saldo_pendiente,
  SUM(costo_acumulado)/SUM(presupuesto_total)*100
    → porcentaje_ejercicio
](
  σ[fuente_id = "FORTAMUN-2024"](
    dim_fuente
      ⋈ publica_financia
      ⋈ dim_obra
      ⋈ σ[tiempo_key = max_tiempo(fact_obra_mensual)](
          fact_obra_mensual
      )
  )
)
```

**Operador principal:** reunión entre dimensiones y hecho mensual, seguida de agrupación y agregación.

**Árbol de operadores:**

```text
                    γ (agrupación por fuente)
                               |
           σ (fuente_id='FORTAMUN-2024')
                               |
 dim_fuente ⋈ publica.financia ⋈ dim_obra ⋈ fact_obra_mensual
                                                |
                                     σ (último tiempo_key)
```

**SQL equivalente sobre la base montada:**

```sql
SELECT
    f.fuente_id,
    f.grado_nivel,
    f.programa,
    COUNT(DISTINCT o.obra_key) AS obras_financiadas,
    SUM(fom.presupuesto_total) AS presupuesto_asignado,
    SUM(fom.costo_acumulado) AS monto_ejercido,
    SUM(fom.saldo_presupuesto) AS saldo_pendiente,
    ROUND(
        SUM(fom.costo_acumulado)
        / NULLIF(SUM(fom.presupuesto_total), 0) * 100,
        2
    ) AS porcentaje_ejercicio
FROM warehouse.dim_fuente f
JOIN public.financia fin
  ON f.fuente_id = fin.id_fuente
JOIN warehouse.dim_obra o
  ON fin.id_obra = o.obra_id
 AND o.es_actual = true
JOIN warehouse.fact_obra_mensual fom
  ON o.obra_key = fom.obra_key
 AND fom.tiempo_key = (
     SELECT MAX(tiempo_key)
     FROM warehouse.fact_obra_mensual
 )
WHERE f.fuente_id = 'FORTAMUN-2024'
GROUP BY f.fuente_id, f.grado_nivel, f.programa;
```

**Resultado obtenido:**

| fuente_id | grado_nivel | programa | obras_financiadas | presupuesto_asignado | monto_ejercido | saldo_pendiente | porcentaje_ejercicio |
|---|---|---|---:|---:|---:|---:|---:|
| FORTAMUN-2024 | Federal | FORTAMUN | 387 | $40,997,131.36 | $40,460,629.88 | $536,501.48 | 98.69% |

**Correspondencia algebraica:** `public.financia` relaciona obras con fuentes, por lo que su reunión corresponde a una reunión por `fuente_id`/`id_fuente` y `obra_id`. `dim_obra` aporta el identificador estable y la versión actual. `fact_obra_mensual` aporta los montos del último mes. El agrupamiento por fuente suma presupuesto y costo y calcula el ejercicio porcentual.

**RelaX:** los operadores principales son el producto/reunión sobre las claves mencionadas, una selección del máximo período y una agrupación con suma y conteo. Los nombres y datos sintéticos son compatibles con las relaciones si se crean tablas equivalentes a las dimensiones y al hecho mensual.

## 4. Backend y documentación que se trabajo

Las vistas ejecutadas están registradas en `backend/routes/analitica.py`, que expone consultas de sólo lectura sobre `warehouse.*`. El backend acepta las claves:

- `obras-retraso`
- `alertas`
- `trazabilidad`
- `participacion`
- `presupuesto`
- `anomalias`

Las consultas demostradas aquí corresponden a:

- `warehouse.v_obras_retraso`
- `warehouse.v_participacion_ciudadana`
- `warehouse.v_ejercicio_presupuestario`

El nombre de la vista no se toma libremente de la petición: el backend utiliza una lista blanca. Además, el límite se proporciona como parámetro enlazado.

## 5. Comprobacion final

- PostgreSQL respondió como servicio saludable.
- Existieron 1,247 obras operacionales y 1,247 registros actuales de dimensión obra.
- Existieron 29,928 filas mensuales de obra.
- La consulta de obras con retraso devolvió 564 filas.
- La consulta de El Aguacate/2025 devolvió 12 propuestas, 40 votantes únicos y 86 votos.
- La fuente FORTAMUN-2024 mostró 387 obras, $40,997,131.36 de presupuesto asignado y 98.69% de ejercicio.
- Las expresiones SQL se comprobaron directamente sobre el contenedor `obras-publicas-db-1`.
