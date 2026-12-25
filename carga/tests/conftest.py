import os
import zipfile
from pathlib import Path

import psycopg
import pytest
from psycopg.conninfo import make_conninfo

from cooperativas import archivo, base

COOPERATIVA = "COOPERATIVA DE AHORRO Y CREDITO "


def fila(fecha, cuenta, saldo, ruc="1100000000001", segmento="SEGMENTO 1", nombre="A LTDA"):
    """Una fila tal como viene en los archivos de la SEPS."""
    return [fecha, segmento, ruc, COOPERATIVA + nombre, cuenta, f"CUENTA {cuenta}", saldo]


def escribir_zip(ruta: Path, filas, cabecera=archivo.CABECERA) -> Path:
    lineas = ["\t".join(cabecera)] + ["\t".join(f'"{c}"' for c in f) for f in filas]
    with zipfile.ZipFile(ruta, "w", zipfile.ZIP_DEFLATED) as comprimido:
        comprimido.writestr("datos.txt", "\r\n".join(lineas) + "\r\n")
    return ruta


@pytest.fixture(scope="session")
def servidor():
    """Crea una base vacía para las pruebas y la borra al terminar."""
    direccion = os.environ.get("DATABASE_URL", base.CONEXION)
    try:
        administrador = psycopg.connect(direccion, autocommit=True, connect_timeout=3)
    except psycopg.OperationalError:
        if os.environ.get("CI"):
            raise
        pytest.skip("no hay PostgreSQL; arranca uno con «docker compose up -d base»")
    nombre = f"pruebas_{os.getpid()}"
    with administrador:
        administrador.execute(f"create database {nombre}")
        yield make_conninfo(direccion, dbname=nombre)
        administrador.execute(f"drop database {nombre} with (force)")


@pytest.fixture
def conexion(servidor):
    with psycopg.connect(servidor) as conexion:
        conexion.execute("drop schema if exists seps cascade")
        base.preparar(conexion)
        yield conexion
        conexion.rollback()
