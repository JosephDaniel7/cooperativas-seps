import io
import urllib.error
import zipfile
from email.message import Message

import pytest

from cooperativas import fuente

DESCARGA = "https://estadisticas.seps.gob.ec/?sdm_process_download=1&amp;download_id="


def apartado(descripcion, enlaces):
    lista = "".join(f'<li><a href="{DESCARGA}{n}">{anio}</a></li>' for anio, n in enlaces)
    return (
        '<h5 class="panel-title"><a href="#c">Estados Financieros Mensuales </a></h5>'
        f'<div class="panel-body"><p>{descripcion}</p><ul>{lista}</ul></div>'
    )


PAGINA = apartado(
    "Reportes con los principales indicadores financieros.", [(2026, 3255), (2025, 2776)]
) + apartado(
    "Formato de texto separados por tabulaciones.",
    [(2026, 3258), (2025, 2773), ("Años Anteriores", 899), (2026, 3560)],
)


def test_encuentra_los_enlaces_de_cada_apartado():
    datos = fuente.buscar_enlaces(PAGINA, "datos")
    assert {anio: url[-4:] for anio, url in datos.items()} == {2026: "3258", 2025: "2773"}
    assert fuente.buscar_enlaces(PAGINA, "boletines")[2026].endswith("&download_id=3255")


def test_avisa_si_la_pagina_cambia():
    with pytest.raises(fuente.FuenteCambiada, match="Revisa si la SEPS cambió"):
        fuente.buscar_enlaces("<h5>Otra cosa</h5>", "datos")


@pytest.mark.parametrize(
    "direccion", ["http://estadisticas.seps.gob.ec/a.zip", "https://otro.ejemplo/a.zip"]
)
def test_solo_descarga_del_portal_de_la_seps(direccion, tmp_path):
    with pytest.raises(fuente.FuenteCambiada, match="no es del portal"):
        fuente.descargar(direccion, tmp_path / "a.zip")


class Respuesta(io.BytesIO):
    headers = Message()
    headers["Last-Modified"] = "Tue, 15 Dec 2026 19:19:18 GMT"


def un_zip():
    memoria = io.BytesIO()
    with zipfile.ZipFile(memoria, "w") as comprimido:
        comprimido.writestr("datos.txt", "hola")
    return memoria.getvalue()


def test_no_repite_una_descarga_sin_cambios(tmp_path, monkeypatch):
    pedidos = []

    def abrir(direccion, cabeceras=None):
        pedidos.append(cabeceras)
        if cabeceras:
            raise urllib.error.HTTPError(direccion, 304, "Not Modified", Message(), None)
        return Respuesta(un_zip())

    monkeypatch.setattr(fuente, "_abrir", abrir)
    destino = tmp_path / "datos" / "datos-2026.zip"
    assert fuente.descargar("https://x", destino) is True
    assert fuente.descargar("https://x", destino) is False
    assert pedidos == [{}, {"If-Modified-Since": "Tue, 15 Dec 2026 19:19:18 GMT"}]


def test_una_descarga_que_no_es_zip_no_pisa_la_anterior(tmp_path, monkeypatch):
    destino = tmp_path / "datos-2026.zip"
    destino.write_bytes(un_zip())
    monkeypatch.setattr(fuente, "_abrir", lambda *_: Respuesta(b"<html>mantenimiento</html>"))
    with pytest.raises(fuente.FuenteCambiada, match="no es un archivo zip"):
        fuente.descargar("https://x", destino)
    assert zipfile.is_zipfile(destino)
    assert list(tmp_path.iterdir()) == [destino]
