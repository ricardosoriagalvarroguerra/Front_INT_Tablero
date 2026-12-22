# Tableros PRY, ARG y BRA

Tres tableros independientes —Paraguay, Argentina y Brasil— que comparten código: coyuntura, series históricas, comparación regional y análisis
propio de cada país. Cada pestaña abre con su conclusión y debajo muestra los gráficos que la sostienen.

Comparte el diseño **«tinta sobre papel»** de los tableros URU, BOL e INT: una sola tinta, sin cajas,
y color sólo cuando significa algo (azul = favorable, naranja = desfavorable; en líneas, ocre, azul y
negro identifican a Paraguay, Argentina y Brasil).

## Arranque

```bash
npm install
npm run dev        # http://localhost:5190
npm run build      # revisa tipos y deja la versión estática en dist/
npm run verificar  # paneles, fuentes, y series que coinciden con sus indicadores
```

## Un despliegue por país

La variable `VITE_PAIS` decide qué tablero se compila. Cada uno sale con su nombre, sin selector de país y
con su propio enlace. Sin la variable se ven los tres juntos, que es el modo de trabajo.

```bash
VITE_PAIS=PRY npm run build   # Tablero PRY · también ARG o BRA; otro valor frena el build
```

En Railway, un proyecto por tablero, todos desde este repositorio con Root Directory `/tablero-sur`:

| Proyecto | Enlace | Variable |
|---|---|---|
| Tablero PRY | https://tablero-pry-production.up.railway.app | `VITE_PAIS=PRY` |
| Tablero ARG | https://tablero-arg-production.up.railway.app | `VITE_PAIS=ARG` |
| Tablero BRA | https://tablero-bra-production.up.railway.app | `VITE_PAIS=BRA` |

Sólo se vuelven a desplegar cuando cambia algo dentro de `tablero-sur/`.

La variable se lee al compilar: si se cambia, hay que volver a desplegar.

No necesita backend: los datos viajan en `src/datos/`. `dist/` usa rutas relativas y sirve desde
cualquier carpeta o alojamiento estático.

## Qué hay

| Pestaña | Contenido |
|---|---|
| **Resumen** | Conclusión, siete cifras, gráfico central, semáforo de ocho dimensiones, noticias y agenda |
| **Precios y tasas · Actividad · Fiscal y deuda · Externo** | Coyuntura e historia de cada tema; Fiscal incluye un simulador de deuda a diez años |
| **Propia de cada país** | Paraguay: *Ueno, agro y crédito*. Argentina: *Cambio y reservas*. Brasil: *Selic y deuda* |
| **Comparar** | Seis indicadores de tres países, ranking de nueve por año, semáforo y riesgo país |
| **Análisis** | Trayectoria crecimiento–inflación, pronósticos por fuente, desvíos frente a su historia, riesgos y escenarios |
| **Histórico** | Década por década, año por año, y nueve series largas desde 1980 |
| **Biblioteca** | Todos los gráficos con búsqueda, tabla, CSV, lectura y fuente |

Atajos: `1`–`8`, `H`, `0` pestañas · `/` buscar · `N` nota imprimible · `F` fuentes · `D` tema.
Enlace directo a una pestaña: `#fiscal`. En el modo de trabajo, `P` `A` `B` cambian de país y el enlace es `#arg-fiscal`.

## Datos: de dónde salen y qué límites tienen

- **Series anuales comparables**: FMI, World Economic Outlook de octubre de 2026 (1980–2031), por API.
- **Historia larga**: Banco Mundial (deflactor, reservas, exportaciones, pobreza, Gini, inversión directa), por API.
- **Brasil**: deuda, primario, intereses, Selic, empleo, actividad y reservas salen de la base del Banco Central (SGS), por API.
- **Tipo de cambio real** (BIS) y **precios internacionales** (FMI), vía FRED.
- **Tasas de política**: BIS para Argentina y Brasil; decisiones del BCP para Paraguay.
- **Coyuntura de Argentina y Paraguay**, y parte de la de Brasil: INDEC, BCRA, Ministerio de Economía;
  BCP, MEF, INE y Capeco; Secex e IFI. **Estas cifras se tomaron de resúmenes de búsqueda y prensa económica, sin poder
  abrir cada publicación.** El enlace de cada una lleva a la fuente: conviene abrirla antes de citarla.
- Los períodos sin dato confirmado quedan a la vista: un punteado tenue une los datos vecinos, sin inventar valores intermedios.
- `*` marca un período incompleto (por ejemplo, `’26*` = enero–noviembre) o una proyección.
- La deuda de Brasil aparece con dos definiciones: 83,3% del PIB (Banco Central) y 97% (FMI, más amplia).
- Las **probabilidades de los escenarios** y los cortes del **semáforo** son criterio del tablero, no una
  estimación estadística. Los cortes son iguales para los tres países y se leen en cada gráfico.
- Lo que no se pudo confirmar está listado por país en **Fuentes** (`F`).

`npm run datos` vuelve a descargar todo lo que viene de API (FMI, Banco Mundial, BCB, FRED). Después conviene
correr `npm run verificar`: avisa si un indicador cargado a mano quedó atrás de su serie.

## Estructura

```
src/datos/*.json     cifras con fuente, enlace, período y nota
src/paises/*.ts      pestañas, conclusiones, lecturas, riesgos y escenarios de cada país
src/catalogo.ts      un solo catálogo de gráficos alimenta pestañas, biblioteca y visor
src/propios.ts       gráficos que sólo tiene un país (banda cambiaria, Ueno, motores de la deuda…)
src/viz/             formas gráficas en SVG con d3
scripts/             actualización y verificación
```
