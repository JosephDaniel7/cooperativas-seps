"""Lee y valida un archivo anual de estados financieros de la SEPS."""

import csv
import io
import re
import zipfile
from collections.abc import Iterator
from dataclasses import dataclass, field
from datetime import date, timedelta
from pathlib import Path

CABECERA = [
    "FECHA DE CORTE",
    "SEGMENTO",
    "RUC",
    "RAZON SOCIAL",
    "CUENTA",
    "DESCRIPCION CUENTA",
    "SALDO (USD)",
]
SEGMENTOS = {
    "SEGMENTO 1": "1",
    "SEGMENTO 2": "2",
    "SEGMENTO 3": "3",
    "SEGMENTO 1 MUTUALISTA": "M",
}
TAMANO_MAXIMO = 2 * 1024**3
ERRORES_MOSTRADOS = 10

_FECHA = re.compile(r"(\d{4})-(\d{1,2})-(\d{1,2})")
_RUC = re.compile(r"\d{13}")
_CUENTA = re.compile(r"[1-7](\d|\d{3}|\d{5})?")
_SALDO = re.compile(r"-?\d{1,16}(,\d{1,2})?")

Saldo = tuple[str, date, str, str]


class ArchivoInvalido(ValueError):
    """El archivo no cumple lo que documenta el diccionario de variables de la SEPS."""


@dataclass
class Lectura:
    """Lo que se sabe del archivo cuando se termina de leer."""

    leidas: int = 0
    guardadas: int = 0
    en_cero: int = 0
    vacias: int = 0
    entidades: dict[str, str] = field(default_factory=dict)
    cuentas: dict[str, str] = field(default_factory=dict)
    cortes: dict[tuple[date, str], str] = field(default_factory=dict)
    errores: list[str] = field(default_factory=list)

    @property
    def fechas(self) -> list[date]:
        return sorted({fecha for fecha, _ in self.cortes})


def validar_fecha(texto: str, anio: int) -> date:
    partes = _FECHA.fullmatch(texto)
    if not partes:
        raise ValueError(f"fecha con formato desconocido: {texto!r}")
    fecha = date(*map(int, partes.groups()))
    if fecha.year != anio:
        raise ValueError(f"la fecha {fecha} no es del año {anio}")
    if (fecha + timedelta(days=1)).day != 1:
        raise ValueError(f"la fecha {fecha} no es fin de mes")
    return fecha


def validar_segmento(texto: str) -> str:
    if texto not in SEGMENTOS:
        raise ValueError(f"segmento desconocido: {texto!r}")
    return SEGMENTOS[texto]


def validar_ruc(texto: str) -> str:
    if not _RUC.fullmatch(texto):
        raise ValueError(f"RUC sin 13 dígitos: {texto!r}")
    return texto


def validar_cuenta(texto: str) -> str:
    if not _CUENTA.fullmatch(texto):
        raise ValueError(f"código de cuenta inválido: {texto!r}")
    return texto


def abrir(ruta: Path) -> io.TextIOWrapper:
    """Abre el único .txt que trae el zip, sin descomprimirlo en el disco."""
    comprimido = zipfile.ZipFile(ruta)
    textos = [i for i in comprimido.infolist() if i.filename.lower().endswith(".txt")]
    if len(textos) != 1:
        raise ArchivoInvalido(f"{ruta.name}: se esperaba un .txt y hay {len(textos)}")
    if textos[0].file_size > TAMANO_MAXIMO:
        raise ArchivoInvalido(f"{ruta.name}: el .txt es demasiado grande")
    return io.TextIOWrapper(comprimido.open(textos[0]), encoding="utf-8-sig", newline="")


def leer(texto: io.TextIOBase, anio: int, lectura: Lectura) -> Iterator[Saldo]:
    """Entrega los saldos distintos de cero como (cuenta, fecha, ruc, saldo).

    Revisa todas las filas. Si alguna falla, sigue hasta el final para reunir los errores y
    termina con `ArchivoInvalido`: un archivo dudoso no se carga a medias.
    """
    filas = csv.reader(texto, delimiter="\t")
    cabecera = next(filas, None)
    if cabecera != CABECERA:
        raise ArchivoInvalido(f"cabecera inesperada: {cabecera}")

    # Cada valor distinto se valida una sola vez: hay millones de filas y pocos valores.
    fechas: dict[str, date] = {}
    segmentos: dict[str, str] = {}
    fallos = 0

    for numero, fila in enumerate(filas, start=2):
        lectura.leidas += 1
        try:
            if len(fila) != 7:
                raise ValueError(f"tiene {len(fila)} columnas y no 7")
            texto_fecha, texto_segmento, ruc, nombre, cuenta, descripcion, saldo = fila

            fecha = fechas.get(texto_fecha)
            if fecha is None:
                fecha = fechas[texto_fecha] = validar_fecha(texto_fecha, anio)
            segmento = segmentos.get(texto_segmento)
            if segmento is None:
                segmento = segmentos[texto_segmento] = validar_segmento(texto_segmento)
            if ruc not in lectura.entidades:
                if not nombre.strip():
                    raise ValueError(f"la entidad {ruc} no tiene nombre")
                lectura.entidades[validar_ruc(ruc)] = nombre.strip()
            if cuenta not in lectura.cuentas:
                lectura.cuentas[validar_cuenta(cuenta)] = descripcion.strip()

            anterior = lectura.cortes.setdefault((fecha, ruc), segmento)
            if anterior != segmento:
                raise ValueError(f"{ruc} aparece en dos segmentos el {fecha}")

            if not saldo:
                lectura.vacias += 1
                continue
            if not _SALDO.fullmatch(saldo):
                raise ValueError(f"saldo con formato desconocido: {saldo!r}")
            if not saldo.strip("-0,"):
                lectura.en_cero += 1
                continue
        except ValueError as error:
            fallos += 1
            if fallos <= ERRORES_MOSTRADOS:
                lectura.errores.append(f"fila {numero}: {error}")
            continue

        lectura.guardadas += 1
        yield cuenta, fecha, ruc, saldo.replace(",", ".")

    if not lectura.leidas:
        raise ArchivoInvalido("el archivo no tiene filas")
    if fallos:
        detalle = "\n  ".join(lectura.errores)
        raise ArchivoInvalido(f"{fallos} filas inválidas. Las primeras:\n  {detalle}")
    validar_meses(lectura.fechas, anio)


def validar_meses(fechas: list[date], anio: int) -> None:
    """Los cortes deben ir seguidos desde enero: un hueco significa que falta un mes."""
    meses = [fecha.month for fecha in fechas]
    if meses != list(range(1, len(meses) + 1)):
        raise ArchivoInvalido(f"{anio}: faltan meses, solo están {meses}")
