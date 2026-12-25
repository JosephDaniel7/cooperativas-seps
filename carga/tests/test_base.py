import json
from datetime import date
from decimal import Decimal
from pathlib import Path

import pytest
from psycopg.rows import dict_row

from cooperativas import archivo, base

from .conftest import escribir_zip, fila

DATOS = Path(__file__).parent / "datos"
A, B = "1100000000001", "1100000000002"

# Balance de juguete que cuadra: 1000 + 50 = 800 + 150 + 100.
BALANCE = {
    "1": "1000", "11": "200", "14": "570", "1499": "-30", "1425": "10", "1426": "20", "1468": "30",
    "2": "800", "21": "700", "2101": "300", "210305": "100", "210310": "100",
    "3": "150", "4": "50", "5": "100", "56": "5",
}  # fmt: skip


def balance(fecha, ruc=A, veces=1, segmento="SEGMENTO 1", **cambios):
    saldos = {**BALANCE, **{cuenta.lstrip("c"): valor for cuenta, valor in cambios.items()}}
    return [
        fila(fecha, cuenta, str(int(saldo) * veces), ruc, segmento, f"PRUEBA {ruc[-1]}")
        for cuenta, saldo in saldos.items()
    ]


def indicadores(conexion, fecha, ruc=A):
    return (
        conexion.cursor(row_factory=dict_row)
        .execute(
            "select * from seps.indicadores where fecha = %s and ruc is not distinct from %s",
            (fecha, ruc),
        )
        .fetchone()
    )


def test_indicadores_calculados_a_mano(conexion, tmp_path):
    filas = balance("2026-1-31") + balance("2026-2-28")
    base.cargar(conexion, escribir_zip(tmp_path / "d.zip", filas), 2026)
    febrero = indicadores(conexion, date(2026, 2, 28))
    assert febrero["morosidad"] == Decimal(60) / 600
    assert febrero["cobertura"] == Decimal(30) / 60
    assert febrero["liquidez"] == Decimal(200) / 500
    # Dos meses de resultados llevados a un año: (150 + 50 × 6 − 5 × 6) / 1000
    assert febrero["patrimonio_activo"] == Decimal("0.42")


def test_patrimonio_sobre_activos_antes_de_marzo_de_2025_no_se_anualiza(conexion, tmp_path):
    filas = [f for mes in ("1-31", "2-28", "3-31") for f in balance(f"2025-{mes}")]
    base.cargar(conexion, escribir_zip(tmp_path / "d.zip", filas), 2025)
    febrero = indicadores(conexion, date(2025, 2, 28))["patrimonio_activo"]
    marzo = indicadores(conexion, date(2025, 3, 31))["patrimonio_activo"]
    assert febrero == Decimal("0.195")  # (150 + 50 − 5) / 1000
    assert marzo == Decimal("0.33")  # (150 + 50 × 4 − 5 × 4) / 1000


def test_en_diciembre_el_resultado_ya_esta_en_el_patrimonio(conexion, tmp_path):
    finales = ["1-31", "2-28", "3-31", "4-30", "5-31", "6-30", "7-31", "8-31", "9-30", "10-31"]
    filas = [f for mes in [*finales, "11-30"] for f in balance(f"2025-{mes}")]
    filas += balance("2025-12-31", c3="200")
    base.cargar(conexion, escribir_zip(tmp_path / "d.zip", filas), 2025)
    diciembre = indicadores(conexion, date(2025, 12, 31))
    assert diciembre["patrimonio_activo"] == Decimal("0.195")  # (200 − 5) / 1000


def test_el_total_del_segmento_es_la_razon_de_las_sumas(conexion, tmp_path):
    filas = balance("2026-1-31") + balance("2026-1-31", B, veces=3, c1425="40")
    base.cargar(conexion, escribir_zip(tmp_path / "d.zip", filas), 2026)
    total = indicadores(conexion, date(2026, 1, 31), None)
    assert total["activo"] == 4000
    assert total["morosidad"] == Decimal(60 + 90 * 3) / (600 * 4)


def test_crecimiento_con_las_mismas_entidades(conexion, tmp_path):
    antes = balance("2025-1-31", A) + balance("2025-1-31", B, segmento="SEGMENTO 2")
    ahora = balance("2026-1-31", A, veces=2) + balance("2026-1-31", B, veces=3)
    base.cargar(conexion, escribir_zip(tmp_path / "2025.zip", antes), 2025)
    base.cargar(conexion, escribir_zip(tmp_path / "2026.zip", ahora), 2026)
    activos = dict(
        conexion.execute(
            "select coalesce(ruc, 'total'), activo from seps.crecimiento "
            "where fecha = '2026-01-31' and segmento = '1'"
        ).fetchall()
    )
    # B llegó del segmento 2: cuenta con su propio saldo anterior, no como crecimiento.
    assert activos == {A: 1, B: 2, "total": Decimal("1.5")}


def test_volver_a_cargar_un_anio_lo_reemplaza(conexion, tmp_path):
    primera = escribir_zip(tmp_path / "1.zip", balance("2026-1-31"))
    segunda = escribir_zip(
        tmp_path / "2.zip", balance("2026-1-31", veces=2) + balance("2026-2-28", veces=2)
    )
    base.cargar(conexion, primera, 2026)
    assert base.ya_cargado(conexion, 2026, base.huella(primera))
    base.cargar(conexion, segunda, 2026)
    assert not base.ya_cargado(conexion, 2026, base.huella(primera))
    assert indicadores(conexion, date(2026, 1, 31))["activo"] == 2000
    assert conexion.execute("select cortes, leidas from seps.carga").fetchall() == [(2, 32)]


@pytest.mark.parametrize(
    ("filas", "error", "mensaje"),
    [
        (balance("2026-1-31", c1="1001"), base.CargaRechazada, "1 balances no cuadran"),
        (balance("2026-1-31") * 2, archivo.ArchivoInvalido, "saldos repetidos"),
        (
            [*balance("2026-1-31"), fila("2026-1-31", "13", "12.5", nombre="PRUEBA 1")],
            archivo.ArchivoInvalido,
            "saldo con formato desconocido",
        ),
    ],
    ids=["descuadre", "repetidos", "formato"],
)
def test_una_carga_rechazada_deja_los_datos_anteriores(conexion, tmp_path, filas, error, mensaje):
    buena = escribir_zip(tmp_path / "buena.zip", balance("2026-1-31", veces=7))
    base.cargar(conexion, buena, 2026)
    with pytest.raises(error, match=mensaje):
        base.cargar(conexion, escribir_zip(tmp_path / "mala.zip", filas), 2026)
    assert indicadores(conexion, date(2026, 1, 31))["activo"] == 7000
    assert base.ya_cargado(conexion, 2026, base.huella(buena))


def test_avisa_de_saldos_atipicos(conexion, tmp_path):
    filas = [*balance("2026-1-31"), fila("2026-1-31", "740120", "900000000", nombre="PRUEBA 1")]
    base.cargar(conexion, escribir_zip(tmp_path / "d.zip", filas), 2026)
    [(_, cuenta, *_, maximo)] = base.saldos_atipicos(conexion, 2026)
    assert (cuenta, maximo) == ("740120", 900000000)


def test_datos_reales_de_loja_coinciden_con_el_boletin(conexion):
    """Extracto de 2026_EEFF-Men.txt y valores de los boletines de noviembre de 2026."""
    oficial = json.loads((DATOS / "loja-boletin.json").read_text())
    base.cargar(conexion, DATOS / "loja-2026.zip", 2026)
    assert len(oficial["valores"]) == 4
    for ruc, esperado in oficial["valores"].items():
        calculado = indicadores(conexion, date.fromisoformat(oficial["corte"]), ruc)
        for indicador, valor in esperado.items():
            assert float(calculado[indicador]) == pytest.approx(valor, rel=1e-12), indicador
