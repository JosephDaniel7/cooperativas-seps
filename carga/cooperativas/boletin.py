"""Lee los boletines financieros en Excel de la SEPS, que sirven para comprobar los cálculos."""

import io
import re
import warnings
import zipfile
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from datetime import date, datetime
from pathlib import Path

import openpyxl

INDICADORES = {
    "morosidad": "MOROSIDAD DE LA CARTERA TOTAL",
    "cobertura": "COBERTURA DE LA CARTERA PROBLEMÁTICA",
    "liquidez": "FONDOS DISPONIBLES / TOTAL DEPOSITOS A CORTO PLAZO",
    "patrimonio_activo": "FK = (PATRIMONIO + RESULTADOS - INGRESOS EXTRAORDINARIOS)",
}
CUENTAS = {"activo": "1", "depositos": "21", "patrimonio": "3"}
PRIMERA_FILA = "SUFICIENCIA PATRIMONIAL"
TOTAL = "TOTAL"


class BoletinInesperado(RuntimeError):
    """El Excel no tiene las hojas o las filas que esperamos."""


@dataclass
class Boletin:
    segmento: str
    fecha: date
    # {nombre de la entidad: {indicador o cuenta: valor}}. El total del segmento va en TOTAL.
    valores: dict[str, dict[str, float]]


def leer(ruta: Path) -> list[Boletin]:
    """Lee los boletines de los segmentos 1, 2 y 3 y de las mutualistas."""
    libros = []
    with zipfile.ZipFile(ruta) as comprimido:
        for nombre in comprimido.namelist():
            segmento = segmento_de(nombre)
            if segmento:
                libros.append((segmento, comprimido.read(nombre)))
    if {segmento for segmento, _ in libros} != {"1", "2", "3", "M"}:
        raise BoletinInesperado(f"{ruta.name}: faltan boletines, solo hay {len(libros)}")
    with ProcessPoolExecutor() as procesos:
        return list(procesos.map(_leer_libro, *zip(*libros, strict=True)))


def segmento_de(nombre: str) -> str | None:
    if not nombre.lower().endswith((".xlsm", ".xlsx")):
        return None
    if "mutualistas" in nombre.lower():
        return "M"
    numero = re.search(r"segmento\s*([123])\b", nombre.lower().replace("_", " "))
    return numero.group(1) if numero else None


def _leer_libro(segmento: str, contenido: bytes) -> Boletin:
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")  # openpyxl avisa de que ignora los filtros de Excel
        libro = openpyxl.load_workbook(io.BytesIO(contenido), read_only=True, data_only=True)
        fecha, valores = _indicadores(_hojas(libro, "INDICADORES")[0])
        for hoja in _hojas(libro, "ESTADO", "FINANCIERO"):
            # El segmento 3 reparte los balances en dos hojas, una por semestre.
            if _saldos(hoja, fecha, valores):
                return Boletin(segmento, fecha, valores)
    raise BoletinInesperado(f"segmento {segmento}: no hay balances del {fecha}")


def _hojas(libro, *palabras: str) -> list:
    hojas = [
        hoja
        for hoja in libro.worksheets
        if hoja.sheet_state == "visible" and all(p in hoja.title.upper() for p in palabras)
    ]
    if not hojas:
        raise BoletinInesperado(f"no hay una hoja con {' '.join(palabras)}")
    return hojas


def _indicadores(hoja) -> tuple[date, dict[str, dict[str, float]]]:
    filas = list(hoja.iter_rows(max_row=80, values_only=True))
    inicio = next(
        (
            (numero, columna)
            for numero, fila in enumerate(filas)
            for columna, celda in enumerate(fila)
            if _texto(celda) == PRIMERA_FILA
        ),
        None,
    )
    if inicio is None:
        raise BoletinInesperado(f"no encuentro la fila {PRIMERA_FILA}")

    # La columna de los títulos cambia de un boletín a otro; encima van la fecha y los nombres.
    numero, columna = inicio
    fecha = _fecha(filas[numero - 2])
    nombres = _nombres(filas[numero - 1], columna + 1)
    valores: dict[str, dict[str, float]] = {nombre: {} for nombre in nombres.values()}
    for indicador, titulo in INDICADORES.items():
        fila = next((f for f in filas[numero:] if _texto(f[columna]).startswith(titulo)), None)
        if fila is None:
            raise BoletinInesperado(f"no encuentro la fila {titulo}")
        for posicion, nombre in nombres.items():
            valores[nombre][indicador] = fila[posicion]
    return fecha, valores


def _saldos(hoja, fecha: date, valores: dict[str, dict[str, float]]) -> bool:
    pendientes = {codigo: partida for partida, codigo in CUENTAS.items()}
    nombres = None
    anterior: tuple = ()
    for fila in hoja.iter_rows(values_only=True):
        if nombres is None:
            if _texto(fila[0]) == "COD CONTABLE":
                if _fecha(anterior) != fecha:
                    return False
                nombres = _nombres(fila, 4)
            anterior = fila
        elif partida := pendientes.pop(_texto(fila[0]), None):
            for posicion, nombre in nombres.items():
                valores[nombre][partida] = fila[posicion]
            if not pendientes:
                return True
    return False


def _nombres(fila: tuple, desde: int) -> dict[int, str]:
    nombres = {}
    for posicion in range(desde, len(fila)):
        nombre = _texto(fila[posicion])
        if nombre:
            nombres[posicion] = TOTAL if nombre.startswith("VT_TOTAL") else nombre
    return nombres


def _fecha(fila: tuple) -> date | None:
    return next((celda.date() for celda in fila if isinstance(celda, datetime)), None)


def _texto(celda) -> str:
    return " ".join(str(celda).split()) if celda is not None else ""
