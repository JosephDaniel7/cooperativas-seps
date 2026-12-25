"""Escribe los archivos JSON que lee la web, con todo ya calculado."""

import json
from datetime import date
from decimal import Decimal
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

from . import nombres
from .contraste import RAZONES, Contraste

SEGMENTOS = {"1": "Segmento 1", "2": "Segmento 2", "3": "Segmento 3", "M": "Mutualistas"}

# Las cuatro con más activos entre las que tienen RUC de la provincia de Loja.
DESTACADAS = ["1190068389001", "1190015110001", "1190075539001", "1190036967001"]

# Nombre en el JSON y columna de la consulta.
INDICADORES = {
    "morosidad": "morosidad",
    "cobertura": "cobertura",
    "liquidez": "liquidez",
    "capital": "patrimonio_activo",
    "crecimiento": "crecimiento_activo",
}
# Nombre en el JSON, columna del saldo y columna de su variación anual.
BALANCE = {
    "activo": ("activo", "crecimiento_activo"),
    "cartera": ("cartera_bruta", "crecimiento_cartera"),
    "depositos": ("depositos", "crecimiento_depositos"),
    "patrimonio": ("patrimonio", "crecimiento_patrimonio"),
}

CONSULTA = """
select i.*, e.nombre,
  c.activo        as crecimiento_activo,
  c.cartera_bruta as crecimiento_cartera,
  c.depositos     as crecimiento_depositos,
  c.patrimonio    as crecimiento_patrimonio
from seps.indicadores i
left join seps.entidad e using (ruc)
left join seps.crecimiento c
  on c.fecha = i.fecha and c.segmento = i.segmento and c.ruc is not distinct from i.ruc
where i.fecha between %s and %s
order by i.fecha
"""

Fila = dict[str, object]


def dolares(valor: Decimal | None) -> int | None:
    return None if valor is None else round(valor)


def porcentaje(valor: Decimal | None) -> float | None:
    return None if valor is None else float(round(valor * 100, 2))


def exportar(conexion: psycopg.Connection, contraste: Contraste, destino: Path) -> dict:
    """Escribe el resumen, un archivo por entidad, uno por segmento y los datos del método."""
    # Un mes más reciente que el boletín todavía no está comprobado, así que no se publica.
    corte = contraste.fecha
    # El primer año cargado solo sirve para calcular el crecimiento del siguiente.
    (primer_anio,) = conexion.execute("select min(anio) from seps.carga").fetchone()
    filas = (
        conexion.cursor(row_factory=dict_row)
        .execute(CONSULTA, (date(primer_anio + 1, 1, 1), corte))
        .fetchall()
    )
    fechas = sorted({fila["fecha"] for fila in filas})

    # Una historia por entidad y otra, con el RUC vacío, por el total de cada segmento.
    historias: dict[str, dict[date, Fila]] = {}
    for fila in filas:
        clave = fila["ruc"] or f"segmento {fila['segmento']}"
        historias.setdefault(clave, {})[fila["fecha"]] = fila

    # Solo aparecen las entidades que reportaron en el último corte.
    actuales = [fila for fila in filas if fila["fecha"] == corte and fila["ruc"]]
    actuales.sort(key=lambda fila: fila["activo"], reverse=True)
    entidades = [_resumen(fila) for fila in actuales]
    repetidos = len(entidades) - len({entidad["id"] for entidad in entidades})
    if repetidos:
        raise ValueError(f"hay {repetidos} entidades con el mismo identificador")

    segmentos = []
    for segmento, nombre in SEGMENTOS.items():
        historia = historias[f"segmento {segmento}"]
        ficha = {
            "id": segmento,
            "nombre": nombre,
            "entidades": sum(entidad["segmento"] == segmento for entidad in entidades),
        }
        segmentos.append(ficha | _valores(historia[corte]))
        _escribir(
            destino / "segmentos" / f"{segmento.lower()}.json",
            ficha
            | {
                "meses": [fecha.strftime("%Y-%m") for fecha in fechas],
                "series": _series(historia, fechas),
            },
        )

    escritos = set()
    for entidad, fila in zip(entidades, actuales, strict=True):
        ruta = destino / "entidades" / f"{entidad['id']}.json"
        historia = historias[fila["ruc"]]
        _escribir(
            ruta,
            {
                "id": entidad["id"],
                "nombre": entidad["nombre"],
                "razonSocial": fila["nombre"],
                "ruc": fila["ruc"],
                "segmento": fila["segmento"],
                "cambios": _cambios(historia),
                "balance": {
                    campo: {"saldo": dolares(fila[saldo]), "variacion": porcentaje(fila[variacion])}
                    for campo, (saldo, variacion) in BALANCE.items()
                },
                "series": _series(historia, fechas),
            },
        )
        escritos.add(ruta)
    for sobrante in set((destino / "entidades").glob("*.json")) - escritos:
        sobrante.unlink()

    identificadores = {fila["ruc"]: e["id"] for e, fila in zip(entidades, actuales, strict=True)}
    _escribir(
        destino / "resumen.json",
        {
            "destacadas": [identificadores[r] for r in DESTACADAS if r in identificadores],
            "segmentos": segmentos,
            "entidades": entidades,
        },
    )
    _escribir(destino / "metodo.json", _metodo(conexion, contraste))
    _escribir(destino / "corte.json", {"corte": corte.isoformat()})
    return {"corte": corte, "entidades": len(entidades), "meses": len(fechas)}


def _resumen(fila: Fila) -> dict:
    nombre = nombres.legible(fila["nombre"])
    return {
        "id": nombres.identificador(nombre),
        "nombre": nombre,
        "segmento": fila["segmento"],
        **_valores(fila),
    }


def _valores(fila: Fila) -> dict:
    return {
        "activo": dolares(fila["activo"]),
        **{campo: porcentaje(fila[columna]) for campo, columna in INDICADORES.items()},
    }


def _series(historia: dict[date, Fila], fechas: list[date]) -> dict[str, list[float | None]]:
    """Una lista por indicador, con un valor por mes y nulo donde la entidad no reportó."""
    return {
        campo: [porcentaje(historia[f][columna]) if f in historia else None for f in fechas]
        for campo, columna in INDICADORES.items()
    }


def _cambios(historia: dict[date, Fila]) -> list[dict]:
    """Meses en los que la entidad pasó de un segmento a otro."""
    cambios = []
    anterior = None
    for fecha in sorted(historia):
        segmento = historia[fecha]["segmento"]
        if anterior and segmento != anterior:
            cambios.append({"fecha": fecha.strftime("%Y-%m"), "de": anterior, "a": segmento})
        anterior = segmento
    return cambios


def _metodo(conexion: psycopg.Connection, contraste: Contraste) -> dict:
    partidas: dict[str, list[dict]] = {}
    for nombre, cuenta, signo in conexion.execute(
        "select nombre, cuenta, signo from seps.partida order by nombre, cuenta"
    ):
        partidas.setdefault(nombre, []).append({"cuenta": cuenta, "signo": signo})

    leidas, primero, ultimo = conexion.execute(
        "select sum(leidas)::int, min(anio), max(anio) from seps.carga"
    ).fetchone()
    return {
        "partidas": partidas,
        "carga": {"filas": leidas, "desde": primero, "hasta": ultimo},
        "contraste": {
            "corte": contraste.fecha.isoformat(),
            "entidades": contraste.entidades,
            "segmentos": contraste.segmentos,
            "comparados": contraste.comparados,
            "coinciden": contraste.coinciden,
            "destacadas": [
                {
                    "nombre": nombres.legible(contraste.calculados[ruc]["nombre"]),
                    "activo": _par(contraste, ruc, "activo", 2),
                    **{campo: _par(contraste, ruc, campo, 4, 100) for campo in RAZONES},
                }
                for ruc in DESTACADAS
                if ruc in contraste.calculados
            ],
        },
    }


def _par(contraste: Contraste, ruc: str, campo: str, decimales: int, por: int = 1) -> list[float]:
    """[valor calculado, valor del boletín]"""
    return [
        round(float(origen[ruc][campo]) * por, decimales)
        for origen in (contraste.calculados, contraste.oficiales)
    ]


def _escribir(ruta: Path, contenido: dict) -> None:
    ruta.parent.mkdir(parents=True, exist_ok=True)
    texto = json.dumps(contenido, ensure_ascii=False, separators=(",", ":"))
    ruta.write_text(texto + "\n", encoding="utf-8")
