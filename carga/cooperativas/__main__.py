"""Línea de comandos: python -m cooperativas [descargar | cargar | exportar]"""

import argparse
import sys
from pathlib import Path

from . import archivo, base, boletin, contraste, exportar, fuente, nombres

RAIZ = Path(__file__).parents[2]
DATOS = RAIZ / "datos"
WEB = RAIZ / "web" / "public" / "datos"
INFORME = RAIZ / "docs" / "contraste.md"
ANIOS = 4


def miles(numero: int) -> str:
    return f"{numero:,}".replace(",", ".")


def descargar() -> None:
    """Baja los últimos años y el boletín más reciente, solo si cambiaron."""
    pagina = fuente.leer_pagina()
    datos = fuente.buscar_enlaces(pagina, "datos")
    boletines = fuente.buscar_enlaces(pagina, "boletines")
    pedidos = {DATOS / f"datos-{anio}.zip": datos[anio] for anio in sorted(datos)[-ANIOS:]}
    ultimo = max(boletines)
    pedidos[DATOS / f"boletin-{ultimo}.zip"] = boletines[ultimo]

    for ruta, direccion in pedidos.items():
        nuevo = fuente.descargar(direccion, ruta)
        megas = ruta.stat().st_size / 1e6
        print(f"  {ruta.name}: {megas:.1f} MB, {'descargado' if nuevo else 'sin cambios'}")


def _archivos(prefijo: str) -> list[tuple[int, Path]]:
    encontrados = sorted(
        (int(ruta.stem.removeprefix(prefijo)), ruta) for ruta in DATOS.glob(f"{prefijo}*.zip")
    )
    if not encontrados:
        raise FileNotFoundError(f"No hay archivos en {DATOS}. Ejecuta antes «descargar».")
    return encontrados


def cargar() -> None:
    """Valida los archivos anuales y los lleva a PostgreSQL."""
    with base.conectar() as conexion:
        base.preparar(conexion)
        for anio, ruta in _archivos("datos-")[-ANIOS:]:
            if base.ya_cargado(conexion, anio, base.huella(ruta)):
                print(f"  {anio}: sin cambios")
                continue
            lectura = base.cargar(conexion, ruta, anio)
            print(
                f"  {anio}: {miles(lectura.leidas)} filas válidas, "
                f"{miles(lectura.guardadas)} con saldo, {len(lectura.fechas)} meses, "
                f"{len(lectura.entidades)} entidades"
            )
            for nombre, cuenta, descripcion, desde, hasta, maximo in base.saldos_atipicos(
                conexion, anio
            ):
                print(
                    f"    aviso: {nombres.legible(nombre)}, cuenta {cuenta} ({descripcion}): "
                    f"{miles(round(maximo))} USD, de {desde:%m/%Y} a {hasta:%m/%Y}"
                )


def exportar_web() -> None:
    """Contrasta los indicadores con el boletín oficial y, si coinciden, escribe los de la web."""
    _, ruta = _archivos("boletin-")[-1]
    with base.conectar() as conexion:
        resultado = contraste.contrastar(conexion, boletin.leer(ruta))
        destacadas = {
            ruc: nombres.legible(resultado.calculados[ruc]["nombre"])
            for ruc in exportar.DESTACADAS
            if ruc in resultado.calculados
        }
        contraste.guardar(resultado, destacadas, INFORME)
        print(
            f"  Boletín del {resultado.fecha:%d/%m/%Y}: coinciden "
            f"{resultado.coinciden} de {resultado.comparados} valores"
        )
        if not resultado.correcto:
            detalle = "\n  ".join(resultado.diferencias[:10])
            raise base.CargaRechazada(f"Los cálculos no coinciden con el boletín:\n  {detalle}")
        hecho = exportar.exportar(conexion, resultado, WEB)
    print(f"  Web: {hecho['entidades']} entidades, {hecho['meses']} meses, corte {hecho['corte']}")


PASOS = {"descargar": descargar, "cargar": cargar, "exportar": exportar_web}


def main() -> int:
    opciones = argparse.ArgumentParser(prog="cooperativas", description=__doc__)
    opciones.add_argument(
        "paso", nargs="?", choices=PASOS, help="un solo paso; sin indicarlo, se hacen los tres"
    )
    elegido = opciones.parse_args().paso
    for nombre, paso in PASOS.items():
        if elegido in (None, nombre):
            print(nombre.capitalize())
            try:
                paso()
            except (
                archivo.ArchivoInvalido,
                base.CargaRechazada,
                boletin.BoletinInesperado,
                fuente.FuenteCambiada,
                FileNotFoundError,
            ) as error:
                print(f"\nError: {error}", file=sys.stderr)
                return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
