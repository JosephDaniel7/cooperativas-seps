# Cooperativas en cifras

Compara la situación financiera de las cooperativas de ahorro y crédito de Ecuador con la media de su segmento: morosidad, cobertura, liquidez, patrimonio y crecimiento, mes a mes. Usa los datos públicos de la Superintendencia de Economía Popular y Solidaria (SEPS).

**[Abrir la web](https://josephdaniel7.github.io/cooperativas-seps/)**

No es un sitio oficial de la SEPS y no califica a ninguna entidad.

<img src="web/public/portada.png" width="800" alt="Página de inicio: cuatro cooperativas de Loja comparadas con la media de su segmento en cinco indicadores.">

## Verla en tu equipo

Necesitas Node.js 26; también sirven las versiones 24.15 y 22.22.3 en adelante. Los datos ya calculados vienen en el repositorio.

```bash
cd web
npm ci
npm start
```

Queda en <http://localhost:4200>.

## Actualizar los datos

Necesitas Docker y una conexión desde Ecuador: el portal de datos de la SEPS no responde desde otros países, tampoco desde los servidores de GitHub.

```bash
docker compose run --rm --build carga
```

En unos dos minutos, según la conexión, arranca PostgreSQL, descarga los archivos de la SEPS (unos 130 MB), valida y carga 11 millones de filas, compara los indicadores con el boletín oficial y escribe los archivos que lee la web. Si algo no coincide, se detiene y la web queda como estaba.

Para publicar los datos nuevos, `./actualizar.sh` hace ese mismo paso, guarda los cambios en un commit y los sube. GitHub pasa las pruebas y, si van bien, publica la web.

La base queda disponible para consultarla:

```bash
docker compose exec base psql -U cooperativas
```

```sql
select nombre, round(morosidad * 100, 2) as morosidad, round(liquidez * 100, 2) as liquidez
from seps.indicadores join seps.entidad using (ruc)
where segmento = '1' and fecha = (select max(fecha) from seps.corte)
order by activo desc;
```

## Cómo funciona

```mermaid
flowchart LR
  seps["Archivos de la SEPS"] --> python["Validación en Python"]
  python --> base[("PostgreSQL")]
  base --> vistas["Indicadores en SQL"]
  vistas --> contraste{"¿Coinciden con<br>el boletín oficial?"}
  contraste -- "sí" --> web["Web estática en Angular"]
  contraste -- "no" --> alto["Se detiene"]
  %% Hueco para que los controles de GitHub no tapen la última casilla.
  web ~~~ hueco["espacio en blanco"]
  style hueco fill:none,stroke:none,color:transparent
```

| Carpeta | Contenido |
| --- | --- |
| `carga/` | Descarga, validación, contraste y exportación |
| `sql/` | Tablas, cuentas de cada indicador y vistas que los calculan |
| `web/` | Web en Angular, generada como páginas estáticas: no necesita servidor |
| `docs/contraste.md` | Comparación del último corte con el boletín oficial |
| `actualizar.sh` | Actualización de los datos, de la descarga a la publicación |
| `.github/workflows/` | Pruebas y publicación |

### Qué se valida

- Cada fila: siete columnas, fecha de fin de mes, segmento conocido, RUC de 13 dígitos, código de cuenta y saldo.
- Cada archivo: meses seguidos desde enero y ningún saldo repetido.
- Cada balance: el activo es igual al pasivo más el patrimonio y el resultado del año.
- El último corte: cuatro indicadores y tres saldos de cada entidad son iguales a los del boletín oficial, que no incluye el crecimiento. Un mes sin boletín no se publica.

Un archivo que falla no se carga a medias: o entra el año completo, o no cambia nada. Un saldo mayor que cien veces el activo de la entidad se avisa, pero no se corrige: así lo publica la fuente.

## Indicadores

| Indicador | Fórmula | De dónde sale |
| --- | --- | --- |
| Morosidad | Cartera improductiva / cartera bruta | Ficha 5, páginas 25 a 29 |
| Cobertura | Provisiones / cartera improductiva | Ficha 18, páginas 79 a 84 |
| Liquidez | Fondos disponibles / depósitos a corto plazo | Ficha 52, páginas 222 a 225 |
| Patrimonio sobre activos | (Patrimonio + resultados − ingresos extraordinarios) / activo | Ficha 55, páginas 237 a 241 |
| Crecimiento | Variación del activo en doce meses | [Actualidad y cifras](https://seps.gob.ec/wp-content/uploads/Actualidad-y-Cifras-EPS-reducido-ago2022.pdf), agosto de 2022 |

Las fichas son las de la [Ficha metodológica de indicadores financieros](https://estadisticas.seps.gob.ec/wp-content/uploads/2026/07/Fichas-Metodologicas-de-Indicadores-Financieros_V3.0.pdf) de la SEPS, versión 3.0. No definen el crecimiento.

La media de un segmento es su valor en conjunto: se suman los saldos de todas sus entidades y se aplica la misma fórmula, como en el total del boletín.

En el corte de noviembre de 2026 coinciden los 1.463 valores comparados. Los cierres de 2024 y de 2025 se comprobaron con el mismo resultado.

## Pruebas

Carga e indicadores, con [uv](https://docs.astral.sh/uv/):

```bash
docker compose up -d base
cd carga
uv run pytest
```

Web:

```bash
cd web
npm test
npx playwright install --with-deps chromium
npm run build
npm run e2e
```

Las pruebas en navegador recorren la web en escritorio y en móvil, en claro y en oscuro, y revisan la accesibilidad con axe.

## Fuente y licencia

Los datos son de los [estados financieros mensuales](https://estadisticas.seps.gob.ec/index.php/estadisticas-sfps/) de la SEPS. Incluyen los segmentos 1, 2 y 3 y las mutualistas; no los segmentos 4 y 5.

Código con [licencia MIT](LICENSE). La tipografía Inter mantiene su [propia licencia](web/public/fuentes/OFL.txt).
