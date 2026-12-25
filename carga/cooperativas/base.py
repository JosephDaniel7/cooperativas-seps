"""Crea el esquema en PostgreSQL y carga los archivos anuales."""

import hashlib
import os
from datetime import date
from pathlib import Path

import psycopg
from psycopg.sql import SQL, Identifier, Literal

from . import archivo

GUIONES = Path(__file__).parents[2] / "sql"
CONEXION = "postgresql://cooperativas:cooperativas@localhost:5433/cooperativas"

# Las cuentas de orden (6 y 7) quedan fuera del balance, así que un error ahí no lo descuadra.
VECES_EL_ACTIVO = 100


class CargaRechazada(RuntimeError):
    """Los datos se leyeron bien, pero no superan los controles contables."""


def conectar(direccion: str | None = None) -> psycopg.Connection:
    return psycopg.connect(direccion or os.environ.get("DATABASE_URL", CONEXION))


def preparar(conexion: psycopg.Connection) -> None:
    for guion in sorted(GUIONES.glob("*.sql")):
        conexion.execute(guion.read_text(encoding="utf-8"))
    conexion.commit()


def huella(ruta: Path) -> str:
    with ruta.open("rb") as contenido:
        return hashlib.file_digest(contenido, "sha256").hexdigest()


def ya_cargado(conexion: psycopg.Connection, anio: int, sha256: str) -> bool:
    consulta = "select 1 from seps.carga where anio = %s and sha256 = %s"
    return conexion.execute(consulta, (anio, sha256)).fetchone() is not None


def cargar(conexion: psycopg.Connection, ruta: Path, anio: int) -> archivo.Lectura:
    """Reemplaza un año completo en una sola transacción: o entra todo, o no cambia nada."""
    lectura = archivo.Lectura()
    desde, hasta = date(anio, 1, 1), date(anio, 12, 31)
    particion = Identifier("seps", f"saldo_{anio}")
    nueva = Identifier("seps", f"saldo_{anio}_nueva")

    with conexion.transaction(), conexion.cursor() as cursor:
        # Sin índice ni claves foráneas, la copia tarda segundos. Se crean y se validan en bloque
        # al incorporar la partición.
        cursor.execute(SQL("create table {} (like seps.saldo including constraints)").format(nueva))
        copia = SQL("copy {} (cuenta, fecha, ruc, saldo) from stdin").format(nueva)
        with archivo.abrir(ruta) as texto, cursor.copy(copia) as destino:
            for saldo in archivo.leer(texto, anio, lectura):
                destino.write_row(saldo)

        cursor.execute(SQL("drop table if exists {}").format(particion))
        cursor.execute("delete from seps.corte where fecha between %s and %s", (desde, hasta))
        cursor.executemany(
            "insert into seps.entidad (ruc, nombre) values (%s, %s) "
            "on conflict (ruc) do update set nombre = excluded.nombre",
            lectura.entidades.items(),
        )
        cursor.executemany(
            "insert into seps.cuenta (codigo, descripcion) values (%s, %s) "
            "on conflict (codigo) do update set descripcion = excluded.descripcion",
            lectura.cuentas.items(),
        )
        cursor.executemany(
            "insert into seps.corte (fecha, ruc, segmento) values (%s, %s, %s)",
            [(fecha, ruc, segmento) for (fecha, ruc), segmento in lectura.cortes.items()],
        )

        cursor.execute(
            SQL("alter table {} rename to {}").format(nueva, Identifier(f"saldo_{anio}"))
        )
        try:
            cursor.execute(
                SQL(
                    "alter table seps.saldo attach partition {} for values from ({}) to ({})"
                ).format(particion, Literal(desde), Literal(date(anio + 1, 1, 1)))
            )
        except psycopg.errors.UniqueViolation as error:
            detalle = error.diag.message_detail
            raise archivo.ArchivoInvalido(f"hay saldos repetidos: {detalle}") from error
        cursor.execute(SQL("analyze {}").format(particion))

        comprobar_balance(cursor, desde, hasta)
        cursor.execute(
            """
            insert into seps.carga
              (anio, archivo, sha256, leidas, guardadas, en_cero, vacias, cortes, entidades)
            values (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            on conflict (anio) do update set
              archivo = excluded.archivo, sha256 = excluded.sha256, leidas = excluded.leidas,
              guardadas = excluded.guardadas, en_cero = excluded.en_cero,
              vacias = excluded.vacias, cortes = excluded.cortes,
              entidades = excluded.entidades, cargado_en = now()
            """,
            (
                anio,
                ruta.name,
                huella(ruta),
                lectura.leidas,
                lectura.guardadas,
                lectura.en_cero,
                lectura.vacias,
                len(lectura.fechas),
                len(lectura.entidades),
            ),
        )
    return lectura


def comprobar_balance(cursor: psycopg.Cursor, desde: date, hasta: date) -> None:
    descuadres = cursor.execute(
        """
        select d.fecha, e.nombre, d.diferencia
        from seps.descuadres d join seps.entidad e using (ruc)
        where d.fecha between %s and %s
        order by abs(d.diferencia) desc
        """,
        (desde, hasta),
    ).fetchall()
    if descuadres:
        detalle = "\n  ".join(f"{f}  {n}: {d:,.2f} USD" for f, n, d in descuadres[:10])
        raise CargaRechazada(f"{len(descuadres)} balances no cuadran. Los mayores:\n  {detalle}")


def saldos_atipicos(conexion: psycopg.Connection, anio: int) -> list[tuple]:
    """Saldos enormes frente al activo de la entidad. No bloquean la carga, pero se avisan."""
    return conexion.execute(
        """
        select e.nombre, s.cuenta, c.descripcion, min(s.fecha), max(s.fecha), max(abs(s.saldo))
        from seps.saldo s
        join seps.saldo activo
          on activo.cuenta = '1' and activo.fecha = s.fecha and activo.ruc = s.ruc
        join seps.entidad e on e.ruc = s.ruc
        join seps.cuenta c on c.codigo = s.cuenta
        where s.fecha between %s and %s
          and length(s.cuenta) = 6
          and abs(s.saldo) > %s * activo.saldo
        group by e.nombre, s.cuenta, c.descripcion
        order by max(abs(s.saldo)) desc
        """,
        (date(anio, 1, 1), date(anio, 12, 31), VECES_EL_ACTIVO),
    ).fetchall()
