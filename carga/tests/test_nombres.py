import pytest

from cooperativas import nombres

COOPERATIVA = "COOPERATIVA DE AHORRO Y CREDITO "


@pytest.mark.parametrize(
    ("razon_social", "esperado"),
    [
        (COOPERATIVA + "PADRE JULIAN LORENTE LTDA", "Padre Julián Lorente"),
        (COOPERATIVA + "DE LA PEQUEÑA EMPRESA CACPE LOJA LTDA", "CACPE Loja"),
        (COOPERATIVA + "EDUCADORES DE LOJA - CACEL LTDA.", "Educadores de Loja – CACEL"),
        (COOPERATIVA + "DE LA PEQUEÑA EMPRESA DE COTOPAXI LIMITADA", "Pequeña Empresa de Cotopaxi"),
        (COOPERATIVA + "DEL AZUAY", "Del Azuay"),
        (COOPERATIVA + "15 DE ABRIL LTDA", "15 de Abril"),
        (COOPERATIVA + 'ORDEN Y SEGURIDAD "OYS"', 'Orden y Seguridad "OYS"'),
        (COOPERATIVA + "SAN ANTONIO LTDA LOS RÍOS", "San Antonio Los Ríos"),
        (COOPERATIVA + "SAN ANTONIO LTDA - IMBABURA", "San Antonio – Imbabura"),
        ("COOPERATIVA DE AHORRO Y CRÉDITO GAÑANSOL LTDA", "Gañansol"),
        (
            "ASOCIACION MUTUALISTA DE AHORRO Y CREDITO PARA LA VIVIENDA AZUAY",
            "Mutualista Azuay",
        ),
    ],
)
def test_legible(razon_social, esperado):
    assert nombres.legible(razon_social) == esperado


def test_nombre_en_el_boletin():
    razon = COOPERATIVA + "DE LA PEQUEÑA EMPRESA CACPE LOJA LTDA"
    assert nombres.en_boletin(razon) == "DE LA PEQUEÑA EMPRESA CACPE LOJA LTDA"


def test_identificador():
    assert nombres.identificador("Educadores de Loja – CACEL") == "educadores-de-loja-cacel"
    assert nombres.identificador('Orden y Seguridad "OYS"') == "orden-y-seguridad-oys"
    assert nombres.identificador("Señor de Girón") == "senor-de-giron"
