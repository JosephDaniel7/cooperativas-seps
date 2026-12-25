"""Localiza y descarga los archivos en la página oficial de la SEPS."""

import os
import shutil
import urllib.error
import urllib.request
import zipfile
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

PAGINA = "https://estadisticas.seps.gob.ec/index.php/estadisticas-sfps/"
SERVIDOR = "estadisticas.seps.gob.ec"
AGENTE = "descarga-datos-abiertos/1.0"
ESPERA = 120

# La página tiene dos apartados que se llaman igual. Se distinguen por una frase de su descripción.
APARTADO = "Estados Financieros Mensuales"
FRASES = {
    "datos": "separados por tabulaciones",
    "boletines": "principales indicadores financieros",
}


class FuenteCambiada(RuntimeError):
    """La página de la SEPS ya no tiene la forma que esperamos."""


class _Apartados(HTMLParser):
    def __init__(self):
        super().__init__()
        self.apartados = []
        self._titulo = False
        self._enlace = False

    def handle_starttag(self, tag, attrs):
        atributos = dict(attrs)
        if tag == "h5" and "panel-title" in (atributos.get("class") or ""):
            self.apartados.append({"titulo": "", "texto": "", "enlaces": []})
            self._titulo = True
        elif tag == "a" and self.apartados and "process_download" in (atributos.get("href") or ""):
            self.apartados[-1]["enlaces"].append(["", atributos["href"]])
            self._enlace = True

    def handle_endtag(self, tag):
        if tag == "h5":
            self._titulo = False
        elif tag == "a":
            self._enlace = False

    def handle_data(self, data):
        if not self.apartados:
            return
        actual = self.apartados[-1]
        if self._titulo:
            actual["titulo"] += data
        elif self._enlace:
            actual["enlaces"][-1][0] += data
        else:
            actual["texto"] += data


def buscar_enlaces(html: str, tipo: str) -> dict[int, str]:
    """Devuelve la dirección del archivo de cada año. `tipo` es «datos» o «boletines»."""
    lector = _Apartados()
    lector.feed(html)
    for apartado in lector.apartados:
        texto = " ".join(apartado["texto"].split())
        if apartado["titulo"].strip() != APARTADO or FRASES[tipo] not in texto:
            continue
        enlaces = {}
        for nombre, direccion in apartado["enlaces"]:
            # Después vienen los segmentos 4 y 5: vale el primer enlace de cada año.
            if nombre.strip().isdigit():
                enlaces.setdefault(int(nombre), direccion)
        if enlaces:
            return enlaces
    raise FuenteCambiada(
        f"No encuentro los {tipo} en el apartado «{APARTADO}» de {PAGINA}. "
        "Revisa si la SEPS cambió la página."
    )


def _abrir(direccion: str, cabeceras: dict[str, str] | None = None):
    partes = urlsplit(direccion)
    if partes.scheme != "https" or partes.hostname != SERVIDOR:
        raise FuenteCambiada(f"La dirección no es del portal de la SEPS: {direccion}")
    peticion = urllib.request.Request(
        direccion, headers={"User-Agent": AGENTE, **(cabeceras or {})}
    )
    return urllib.request.urlopen(peticion, timeout=ESPERA)


def leer_pagina() -> str:
    with _abrir(PAGINA) as respuesta:
        return respuesta.read().decode("utf-8")


def descargar(direccion: str, destino: Path) -> bool:
    """Descarga un zip si cambió desde la última vez. Devuelve si hubo descarga."""
    cabeceras = {}
    if destino.exists():
        marca = destino.with_suffix(".fecha")
        if marca.exists():
            cabeceras["If-Modified-Since"] = marca.read_text().strip()
    try:
        respuesta = _abrir(direccion, cabeceras)
    except urllib.error.HTTPError as error:
        if error.code == 304:
            return False
        raise

    destino.parent.mkdir(parents=True, exist_ok=True)
    parcial = destino.with_suffix(".parcial")
    with respuesta, parcial.open("wb") as archivo:
        modificado = respuesta.headers.get("Last-Modified")
        shutil.copyfileobj(respuesta, archivo)
    if not zipfile.is_zipfile(parcial):
        parcial.unlink()
        raise FuenteCambiada(f"La descarga no es un archivo zip: {direccion}")
    parcial.replace(destino)

    marca = destino.with_suffix(".fecha")
    if modificado:
        marca.write_text(modificado)
        instante = parsedate_to_datetime(modificado).timestamp()
        os.utime(destino, (instante, instante))
    else:
        marca.unlink(missing_ok=True)
    return True
