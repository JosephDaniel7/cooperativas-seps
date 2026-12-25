import io
from datetime import date

import pytest

from cooperativas import archivo

from .conftest import escribir_zip, fila


def leer(filas, anio=2026, cabecera=archivo.CABECERA):
    texto = "\n".join("\t".join(f) for f in [cabecera, *filas])
    lectura = archivo.Lectura()
    return list(archivo.leer(io.StringIO(texto), anio, lectura)), lectura


def test_separa_saldos_ceros_y_vacios():
    saldos, lectura = leer(
        [
            fila("2026-1-31", "1", "1234,5"),
            fila("2026-1-31", "1499", "-30,25"),
            fila("2026-1-31", "2", "0"),
            fila("2026-1-31", "3", "0,00"),
            fila("2026-1-31", "4", ""),
        ]
    )
    enero = date(2026, 1, 31)
    assert saldos == [
        ("1", enero, "1100000000001", "1234.5"),
        ("1499", enero, "1100000000001", "-30.25"),
    ]
    assert (lectura.leidas, lectura.guardadas, lectura.en_cero, lectura.vacias) == (5, 2, 2, 1)
    assert lectura.cortes == {(enero, "1100000000001"): "1"}


@pytest.mark.parametrize(
    ("cambio", "mensaje"),
    [
        ({0: "2026-1-30"}, "no es fin de mes"),
        ({0: "2025-1-31"}, "no es del año 2026"),
        ({0: "31/01/2026"}, "fecha con formato desconocido"),
        ({0: "2026-2-31"}, "day"),
        ({1: "SEGMENTO 9"}, "segmento desconocido"),
        ({2: "123"}, "RUC sin 13 dígitos"),
        ({3: " "}, "no tiene nombre"),
        ({4: "123"}, "código de cuenta inválido"),
        ({4: "9"}, "código de cuenta inválido"),
        ({6: "12.5"}, "saldo con formato desconocido"),
        ({6: "1,234"}, "saldo con formato desconocido"),
        ({6: "abc"}, "saldo con formato desconocido"),
    ],
)
def test_rechaza_filas_invalidas(cambio, mensaje):
    mala = fila("2026-1-31", "1", "10")
    for columna, valor in cambio.items():
        mala[columna] = valor
    with pytest.raises(archivo.ArchivoInvalido, match=mensaje) as error:
        leer([fila("2026-1-31", "2", "5", ruc="1100000000002"), mala])
    assert "fila 3" in str(error.value)


def test_rechaza_columnas_de_menos():
    with pytest.raises(archivo.ArchivoInvalido, match="6 columnas"):
        leer([fila("2026-1-31", "1", "10")[:-1]])


def test_rechaza_una_entidad_en_dos_segmentos_el_mismo_mes():
    with pytest.raises(archivo.ArchivoInvalido, match="dos segmentos"):
        leer(
            [
                fila("2026-1-31", "1", "10"),
                fila("2026-1-31", "2", "10", segmento="SEGMENTO 2"),
            ]
        )


def test_reune_los_errores_y_dice_cuantos_hay():
    with pytest.raises(archivo.ArchivoInvalido) as error:
        leer([fila("2026-1-31", "1", "x") for _ in range(25)])
    assert "25 filas inválidas" in str(error.value)
    assert str(error.value).count("fila ") == archivo.ERRORES_MOSTRADOS


def test_rechaza_un_mes_que_falta():
    with pytest.raises(archivo.ArchivoInvalido, match="faltan meses"):
        leer([fila("2026-1-31", "1", "10"), fila("2026-3-31", "1", "10")])


def test_acepta_febrero_bisiesto():
    saldos, _ = leer([fila("2024-1-31", "1", "1"), fila("2024-2-29", "1", "1")], anio=2024)
    assert saldos[1][1] == date(2024, 2, 29)


def test_rechaza_otra_cabecera():
    with pytest.raises(archivo.ArchivoInvalido, match="cabecera"):
        leer([], cabecera=["FECHA", "OTRA"])


def test_abre_el_unico_txt_del_zip(tmp_path):
    ruta = escribir_zip(tmp_path / "datos.zip", [fila("2026-1-31", "1", "10")])
    lectura = archivo.Lectura()
    with archivo.abrir(ruta) as texto:
        assert len(list(archivo.leer(texto, 2026, lectura))) == 1
