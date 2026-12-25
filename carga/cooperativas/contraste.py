"""Compara los indicadores calculados con los que publica la SEPS en sus boletines."""

from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

from . import boletin, nombres

RAZONES = ["morosidad", "cobertura", "liquidez", "patrimonio_activo"]
SALDOS = ["activo", "depositos", "patrimonio"]
# Media millonésima en las razones y un centavo en los saldos.
TOLERANCIA = {**dict.fromkeys(RAZONES, 5e-7), **dict.fromkeys(SALDOS, 0.01)}
TITULOS = {
    "morosidad": "Morosidad",
    "cobertura": "Cobertura",
    "liquidez": "Liquidez",
    "patrimonio_activo": "Patrimonio sobre activos (FK)",
    "activo": "Activo",
    "depositos": "Depósitos",
    "patrimonio": "Patrimonio",
}


@dataclass
class Contraste:
    fecha: date
    entidades: int = 0
    segmentos: int = 0
    # {indicador: [valores comparados, valores que coinciden, diferencia máxima]}
    resultados: dict[str, list] = field(default_factory=dict)
    diferencias: list[str] = field(default_factory=list)
    calculados: dict[str, dict] = field(default_factory=dict)
    oficiales: dict[str, dict] = field(default_factory=dict)

    @property
    def comparados(self) -> int:
        return sum(r[0] for r in self.resultados.values())

    @property
    def coinciden(self) -> int:
        return sum(r[1] for r in self.resultados.values())

    @property
    def correcto(self) -> bool:
        return not self.diferencias


def contrastar(conexion: psycopg.Connection, boletines: list[boletin.Boletin]) -> Contraste:
    fechas = {b.fecha for b in boletines}
    if len(fechas) != 1:
        raise boletin.BoletinInesperado(f"los boletines son de fechas distintas: {fechas}")
    resultado = Contraste(fecha=fechas.pop())
    resultado.resultados = {indicador: [0, 0, 0.0] for indicador in TOLERANCIA}
    propios = _calculados(conexion, resultado.fecha)
    if not propios:
        resultado.diferencias.append(f"no hay datos cargados del {resultado.fecha}")

    for oficial in boletines:
        mios = propios.get(oficial.segmento, {})
        for nombre in sorted(mios.keys() ^ oficial.valores.keys()):
            donde = "el boletín" if nombre in mios else "los datos cargados"
            resultado.diferencias.append(
                f"segmento {oficial.segmento}: {nombre} no está en {donde}"
            )
        for nombre in sorted(mios.keys() & oficial.valores.keys()):
            _comparar(resultado, nombre, mios[nombre], oficial.valores[nombre])
            if nombre == boletin.TOTAL:
                resultado.segmentos += 1
            else:
                resultado.entidades += 1
                resultado.calculados[mios[nombre]["ruc"]] = mios[nombre]
                resultado.oficiales[mios[nombre]["ruc"]] = oficial.valores[nombre]
    return resultado


def _calculados(conexion: psycopg.Connection, fecha: date) -> dict[str, dict[str, dict]]:
    """{segmento: {nombre en el boletín: valores}}"""
    filas = conexion.cursor(row_factory=dict_row).execute(
        "select i.*, e.nombre from seps.indicadores i left join seps.entidad e using (ruc) "
        "where i.fecha = %s",
        (fecha,),
    )
    propios: dict[str, dict[str, dict]] = {}
    for fila in filas:
        nombre = nombres.en_boletin(fila["nombre"]) if fila["ruc"] else boletin.TOTAL
        propios.setdefault(fila["segmento"], {})[nombre] = fila
    return propios


def _comparar(resultado: Contraste, nombre: str, mio: dict, oficial: dict) -> None:
    for indicador, tolerancia in TOLERANCIA.items():
        publicado = oficial.get(indicador)
        if not isinstance(publicado, int | float):
            resultado.diferencias.append(f"{nombre}: el boletín no trae {TITULOS[indicador]}")
            continue
        diferencia = abs(float(mio[indicador]) - publicado)
        cuenta = resultado.resultados[indicador]
        cuenta[0] += 1
        cuenta[1] += diferencia <= tolerancia
        cuenta[2] = max(cuenta[2], diferencia)
        if diferencia > tolerancia:
            resultado.diferencias.append(
                f"{nombre}: {TITULOS[indicador]} da {float(mio[indicador]):.6f} "
                f"y el boletín dice {publicado:.6f}"
            )


def _numero(valor: float | Decimal, decimales: int) -> str:
    return f"{valor:,.{decimales}f}".translate(str.maketrans(",.", ".,"))


def informe(resultado: Contraste, destacadas: dict[str, str]) -> str:
    """Documento con la comparación. `destacadas` es {ruc: nombre} de las que se detallan."""
    fecha = resultado.fecha.strftime("%d/%m/%Y")
    lineas = [
        "# Contraste con el boletín oficial",
        "",
        f"Corte: {fecha}. Se comparan las {resultado.entidades} entidades y los "
        f"{resultado.segmentos} totales de segmento con los boletines financieros en Excel de la "
        "SEPS. El boletín no incluye el crecimiento.",
        "",
        "| Indicador | Valores comparados | Coinciden | Diferencia máxima |",
        "| --- | ---: | ---: | ---: |",
    ]
    for indicador, (comparados, coinciden, maxima) in resultado.resultados.items():
        diferencia = f"{maxima:.1e}".replace(".", ",") + (" USD" if indicador in SALDOS else "")
        lineas.append(f"| {TITULOS[indicador]} | {comparados} | {coinciden} | {diferencia} |")
    lineas += [
        "",
        "Un valor coincide si la diferencia es menor que 0,0000005 en las razones o que un centavo "
        "en los saldos.",
        "",
        "## Cooperativas destacadas",
        "",
        "| Cooperativa | Indicador | Calculado | Boletín |",
        "| --- | --- | ---: | ---: |",
    ]
    for ruc, nombre in destacadas.items():
        if ruc not in resultado.calculados:
            continue
        for indicador in TOLERANCIA:
            pares = (resultado.calculados[ruc][indicador], resultado.oficiales[ruc][indicador])
            textos = [
                f"{_numero(v, 2)} USD" if indicador in SALDOS else f"{_numero(v * 100, 4)} %"
                for v in pares
            ]
            lineas.append(f"| {nombre} | {TITULOS[indicador]} | {textos[0]} | {textos[1]} |")
    if resultado.diferencias:
        lineas += ["", "## Diferencias", "", *(f"- {d}" for d in resultado.diferencias)]
    return "\n".join(lineas) + "\n"


def guardar(resultado: Contraste, destacadas: dict[str, str], destino: Path) -> None:
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(informe(resultado, destacadas), encoding="utf-8")
