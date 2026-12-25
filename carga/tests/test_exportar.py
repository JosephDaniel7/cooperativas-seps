"""Boletín, contraste y exportación, con un Excel mínimo que imita a los de la SEPS."""

import io
import json
import zipfile
from datetime import date, datetime

import openpyxl
import pytest

from cooperativas import base, boletin, contraste, exportar

from .conftest import escribir_zip
from .test_base import balance

RUCS = {
    "1": exportar.DESTACADAS[0],
    "2": "1100000000002",
    "3": "1100000000003",
    "M": "1100000000004",
}
SEGMENTOS = {"1": "SEGMENTO 1", "2": "SEGMENTO 2", "3": "SEGMENTO 3", "M": "SEGMENTO 1 MUTUALISTA"}
CORTE = datetime(2026, 1, 31)


def libro(nombre, columna, morosidad):
    """Un boletín con una entidad y su total. `columna` es donde empiezan los títulos."""
    excel = openpyxl.Workbook()
    hoja = excel.active
    hoja.title = "5. INDICADORES FINANCIEROS"
    margen = [None] * columna
    hoja.append(["Tabla 4"])
    hoja.append([*margen, None, CORTE])
    hoja.append([*margen, " ", nombre, "VT_TOTAL"])
    hoja.append([*margen, boletin.PRIMERA_FILA])
    for titulo, valor in {
        "MOROSIDAD DE LA CARTERA TOTAL": morosidad,
        "COBERTURA DE LA CARTERA PROBLEMÁTICA": 0.5,
        "FONDOS DISPONIBLES / TOTAL DEPOSITOS A CORTO PLAZO ": 0.4,
        # Un mes de resultados llevado a un año: (150 + 50 × 12 − 5 × 12) / 1000
        "FK = (PATRIMONIO + RESULTADOS - INGRESOS EXTRAORDINARIOS) / ACTIVOS": 0.69,
    }.items():
        hoja.append([*margen, titulo, valor, valor])

    hoja = excel.create_sheet("2. ESTADO FINANCIERO")
    hoja.append([None, None, None, None, CORTE])
    hoja.append(["COD CONTABLE", "Nombre de Cuenta", "TIPO*", "GRUPO**", nombre, "VT_TOTAL"])
    for cuenta, saldo in {"1": 1000, "11": 200, "21": 700, "3": 150}.items():
        hoja.append([cuenta, "", "1", "1", saldo, saldo])
    memoria = io.BytesIO()
    excel.save(memoria)
    return memoria.getvalue()


@pytest.fixture
def preparado(conexion, tmp_path):
    """Una entidad por segmento, que en 2026 tiene la mitad de saldos que en 2025."""
    for anio, veces in ((2025, 2), (2026, 1)):
        filas = [
            f
            for segmento, texto in SEGMENTOS.items()
            for f in balance(f"{anio}-1-31", RUCS[segmento], veces, texto)
        ]
        base.cargar(conexion, escribir_zip(tmp_path / f"{anio}.zip", filas), anio)
    return conexion


def boletines(tmp_path, morosidad=0.1):
    ruta = tmp_path / "boletin.zip"
    with zipfile.ZipFile(ruta, "w") as comprimido:
        for i, (segmento, ruc) in enumerate(RUCS.items()):
            archivo = "Mutualistas" if segmento == "M" else f"Segmento {segmento}"
            comprimido.writestr(
                f"2026/Boletin Financiero {archivo}_ene_2026.xlsm",
                libro(f"PRUEBA {ruc[-1]}", i % 2, morosidad),
            )
        comprimido.writestr("2026/Boletin Financiero CONAFIPS_ene_2026.xlsm", b"se ignora")
    return boletin.leer(ruta)


def test_el_contraste_detecta_una_diferencia(preparado, tmp_path):
    resultado = contraste.contrastar(preparado, boletines(tmp_path, morosidad=0.11))
    assert not resultado.correcto
    assert any(
        "Morosidad da 0.100000 y el boletín dice 0.110000" in d for d in resultado.diferencias
    )


def test_el_contraste_detecta_una_entidad_que_falta(preparado, tmp_path):
    lista = boletines(tmp_path)
    lista[0].valores["OTRA"] = dict.fromkeys(contraste.TOLERANCIA, 0.0)
    resultado = contraste.contrastar(preparado, lista)
    assert "segmento 1: OTRA no está en los datos cargados" in resultado.diferencias


def test_exporta_lo_que_lee_la_web(preparado, tmp_path):
    web = tmp_path / "web"
    (web / "entidades").mkdir(parents=True)
    (web / "entidades" / "cerrada.json").write_text("{}")
    resultado = contraste.contrastar(preparado, boletines(tmp_path))
    assert resultado.correcto, resultado.diferencias
    assert (resultado.comparados, resultado.coinciden) == (56, 56)

    exportar.exportar(preparado, resultado, web)
    assert json.loads((web / "corte.json").read_text()) == {"corte": "2026-01-31"}
    resumen = json.loads((web / "resumen.json").read_text())
    assert resumen["destacadas"] == ["prueba-1"]
    assert [s["entidades"] for s in resumen["segmentos"]] == [1, 1, 1, 1]
    valores = {
        "activo": 1000,
        "morosidad": 10,
        "cobertura": 50,
        "liquidez": 40,
        "capital": 69,
        "crecimiento": -50,
    }
    propia = {"id": "prueba-1", "nombre": "Prueba 1", "segmento": "1"}
    assert next(e for e in resumen["entidades"] if e["id"] == "prueba-1") == propia | valores

    entidad = json.loads((web / "entidades" / "prueba-1.json").read_text())
    assert entidad["razonSocial"] == "COOPERATIVA DE AHORRO Y CREDITO PRUEBA 1"
    assert entidad["ruc"] == exportar.DESTACADAS[0]
    assert entidad["balance"]["cartera"] == {"saldo": 600, "variacion": -50}
    assert not (web / "entidades" / "cerrada.json").exists()

    # El primer año cargado solo sirve de base para el crecimiento.
    segmento = json.loads((web / "segmentos" / "1.json").read_text())
    assert segmento["meses"] == ["2026-01"]
    assert segmento["series"]["morosidad"] == entidad["series"]["morosidad"] == [10]

    metodo = json.loads((web / "metodo.json").read_text())
    assert metodo["contraste"]["coinciden"] == 56
    assert {"cuenta": "1499", "signo": -1} in metodo["partidas"]["cartera_bruta"]


def test_no_publica_un_mes_que_aun_no_tiene_boletin(preparado, tmp_path):
    filas = [
        f
        for segmento, texto in SEGMENTOS.items()
        for fecha in ("2026-1-31", "2026-2-28")
        for f in balance(fecha, RUCS[segmento], 1, texto)
    ]
    base.cargar(preparado, escribir_zip(tmp_path / "2026.zip", filas), 2026)
    resultado = contraste.contrastar(preparado, boletines(tmp_path))
    assert exportar.exportar(preparado, resultado, tmp_path / "web") == {
        "corte": date(2026, 1, 31),
        "entidades": 4,
        "meses": 1,
    }


def test_el_informe_detalla_las_destacadas(preparado, tmp_path):
    resultado = contraste.contrastar(preparado, boletines(tmp_path))
    informe = contraste.informe(resultado, {exportar.DESTACADAS[0]: "Prueba"})
    assert "| Morosidad | 8 | 8 |" in informe
    assert "| Prueba | Morosidad | 10,0000 % | 10,0000 % |" in informe
    assert "| Prueba | Activo | 1.000,00 USD | 1.000,00 USD |" in informe
