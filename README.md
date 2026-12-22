# Tablero INT · Economía internacional

Las señales macro del mundo en una pantalla: crecimiento, inflación y tasas, mercados, deuda,
comercio, América Latina, 42 países y geopolítica. Cada pestaña abre con su conclusión y debajo
muestra los gráficos que la sostienen.

Diseño **«tinta sobre papel»**, compartido con los tableros URU y BOL: una sola tinta, sin cajas,
y color sólo cuando significa algo (azul = favorable, naranja = desfavorable; en líneas, azul y
ocre identifican series). En escritorio cada pestaña entra completa en la ventana.

> **Regla de oro: cero datos inventados.** Cada cifra es trazable a su fuente y
> fecha de corte. Si una fuente falla, la UI lo muestra como `s/d` / "fuente
> caída" — nunca se rellena. Ver [`docs/SOURCES.md`](docs/SOURCES.md).

> **[`tablero-sur/`](tablero-sur/README.md)** — tres tableros independientes, sin backend, para Paraguay,
> Argentina y Brasil: coyuntura, historia desde 1980, comparación y análisis. Cada uno se despliega por separado.

## Stack y decisiones

| Capa | Elección | Por qué |
|---|---|---|
| Frontend | React 18 + Vite + TS + Tailwind | Igual que URU y BOL |
| Gráficos | **D3** (d3-scale/shape/geo/array) tematizado a los tokens | Un solo motor; cubre choropleth mundial, heatmap, curvas, dispersiones y mapas de calor |
| Backend | **Fastify 5 + `pg`** (Node/TS) | Idéntico patrón a ARG/BOL (`server/routes` + `repo.ts`) |
| BDR | PostgreSQL `internacional`, esquema **dimensional** | Multipaís: `dim_country` × `dim_indicator` × `fact_*` |
| Ingesta | Conectores Node idempotentes (upsert por clave natural) + `etl_run_log` | Provenance por fila, observabilidad |

## Arquitectura (full-stack)

```
React (src/) ──/api──> Fastify (server/) ──pg──> PostgreSQL (db/ · internacional · vistas v_*)
   D3 charts            conectores (ingesta) ──┘   dim_country · dim_indicator · dim_source
                                                   fact_timeseries · fact_market · fact_geo_events
```

## Arranque

Requiere **PostgreSQL local** corriendo (p. ej. Postgres.app en `:5432`).

```bash
# 0) Credenciales (opcionales) — copiar y editar
cp .env.example .env

# 1) PostgreSQL local → crear base → schema → seed dimensional → ingesta
createdb internacional
psql -d internacional -f db/schema.sql
psql -d internacional -f db/seed.sql           # dim_country, dim_indicator, dim_source
cd server && npm install && npm run ingest     # carga fact_* desde las fuentes vivas
                              # (idempotente; re-ejecutable. Registra en etl_run_log)

# 2) API
npm start                                       # Fastify :5176

# 3) Frontend
cd .. && npm install && npm run dev             # Vite :5182  (proxy /api → :5176)
```

Si el API no responde, el encabezado dice «datos guardados» y se usa la última foto real; nunca
hay datos inventados. El enlace del encabezado abre el estado de cada fuente.

## Pestañas

| Pestaña | Pregunta que responde |
|---|---|
| **Resumen** | ¿Cómo está el mundo hoy? Tesis, siete cifras, semáforo de 9 dimensiones, alertas y riesgos |
| **Crecimiento** | ¿Quién crece y quién frena? Agregados 2015–2031, regiones, mapa y ranking |
| **Inflación y tasas** | ¿La política monetaria es restrictiva? Tasa frente a inflación, tasa real, difusión de bancos centrales |
| **Mercados** | ¿Qué precio tiene el dinero? Curva de EE.UU., condiciones financieras, monedas, carry y materias primas |
| **Deuda y riesgo** | ¿La deuda es sostenible? Trayectoria a 2031, r − g frente a brecha fiscal, vulnerabilidad por factor |
| **Comercio** | ¿Quién financia a quién? Déficits gemelos, cuenta corriente, saldo comercial y destinos |
| **América Latina** | ¿Cómo se compara la región? Panorama por país, fiscal, inflación y brecha con el mundo |
| **Países** | Historia 2015–2031 de cada una de las 42 economías frente al promedio mundial |
| **Geopolítica** | Tono de la prensa (GDELT), balance de riesgos y canales en vivo |
| **Biblioteca** | Todos los gráficos, con buscador por tema, forma y palabra |

El catálogo único está en `src/charts/catalog.tsx`: un gráfico se define una vez y aparece en su
pestaña, en la biblioteca y ampliado. Las formas reutilizables están en `src/viz/`.

## Atajos de teclado

`1`–`9` pestañas · `0` o `B` biblioteca · `/` buscar · `D` claro u oscuro · `N` nota ejecutiva · `R` actualizar ·
`←` `→` gráfico anterior o siguiente · `Esc` cerrar

## Respaldo embebido

Si el API no responde, el tablero usa la última foto **real** de la ingesta
(`src/data/snapshot.json`, chunk aparte que sólo se descarga en ese caso) y el
encabezado avisa «datos guardados». Para regenerarla con el API local poblado:

```bash
npm run snapshot                                  # API en :5176
SNAPSHOT_API=https://mi-backend npm run snapshot  # otro backend
```

## Desarrollo

```bash
npm run dev        # http://localhost:5182
npm run build      # type-check + build de producción a dist/
npm run typecheck  # solo verificación de tipos
npm run snapshot   # regenera el respaldo embebido desde el API
```

Fuentes, esquemas verificados en vivo y licencias: [`docs/SOURCES.md`](docs/SOURCES.md).
Guardrails y diseño: [`docs/ANALISIS.md`](docs/ANALISIS.md).
