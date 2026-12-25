"""Convierte las razones sociales de la SEPS en nombres fáciles de leer.

La SEPS las publica en mayúsculas y casi siempre sin tildes. La razón social original se conserva y
se muestra en la ficha de cada entidad.
"""

import re
import unicodedata

_COOPERATIVA = re.compile(r"^COOPERATIVA DE AHORRO Y CR[EÉ]DITO\s+")
_MUTUALISTA = re.compile(r"^ASOCIACI[OÓ]N MUTUALISTA DE AHORRO Y CR[EÉ]DITO PARA LA VIVIENDA\s+")
_FORMA_LEGAL = re.compile(r"\s*\b(LTDA|LIMITADA)\b\.?")
_ARTICULO_INICIAL = re.compile(r"^(DE LA|DE LOS|DEL|DE)\s+(?=\S+\s+\S)")

_MINUSCULAS = {"DE", "DEL", "LA", "LAS", "LOS", "EL", "Y", "EN", "PARA"}
_SIGLAS = {
    "CACEL", "CACPE", "CACVIL", "CAJA", "COOPAC", "CREA", "ERCO", "ETAPA", "FOCLA", "OSCUS",
    "OYS", "PAIS", "SAC", "SIDETAMC",
}  # fmt: skip
_PALABRAS = {
    "ABDON": "Abdón",
    "ACCION": "Acción",
    "AGRICOLA": "Agrícola",
    "ANDALUCIA": "Andalucía",
    "ASIS": "Asís",
    "BENEFICA": "Benéfica",
    "BIBLIAN": "Biblián",
    "CALDERON": "Calderón",
    "CAMARA": "Cámara",
    "CATOLICA": "Católica",
    "CORPORACION": "Corporación",
    "CRISTOBAL": "Cristóbal",
    "DESAROLLO": "Desarrollo",
    "DR": "Dr.",
    "ECUACREDITOS": "Ecuacréditos",
    "EDUCACION": "Educación",
    "FACIL": "Fácil",
    "GALAPAGOS": "Galápagos",
    "GIRON": "Girón",
    "GONZANAMA": "Gonzanamá",
    "INDIGENA": "Indígena",
    "INDIGENAS": "Indígenas",
    "INVERSION": "Inversión",
    "JADAN": "Jadán",
    "JARDIN": "Jardín",
    "JOSE": "José",
    "JULIAN": "Julián",
    "JUNIN": "Junín",
    "LEON": "León",
    "LIQUIDACION": "Liquidación",
    "MARCABELI": "Marcabelí",
    "MARTIN": "Martín",
    "METROPOLIS": "Metrópolis",
    "PILLARO": "Píllaro",
    "PIO": "Pío",
    "POLICIA": "Policía",
    "POLITECNICA": "Politécnica",
    "PREVISION": "Previsión",
    "PRODUCCION": "Producción",
    "PUBLICOS": "Públicos",
    "PUCARA": "Pucará",
    "PUELLARO": "Puéllaro",
    "PUJILI": "Pujilí",
    "RIOS": "Ríos",
    "SAENZ": "Sáenz",
    "TIO": "Tío",
    "TULCAN": "Tulcán",
    "UNION": "Unión",
    "VISION": "Visión",
}
# Topónimos en los que el artículo va en mayúscula.
_LUGARES = {"los Ríos": "Los Ríos", "el Ejido": "El Ejido"}


def en_boletin(razon_social: str) -> str:
    """Nombre con el que la entidad aparece en los boletines de la SEPS."""
    nombre = " ".join(razon_social.split())
    return _MUTUALISTA.sub("", _COOPERATIVA.sub("", nombre))


def legible(razon_social: str) -> str:
    """«COOPERATIVA DE AHORRO Y CREDITO PADRE JULIAN LORENTE LTDA» → «Padre Julián Lorente»."""
    nombre = " ".join(razon_social.split())
    es_mutualista = bool(_MUTUALISTA.match(nombre))
    nombre = _FORMA_LEGAL.sub("", en_boletin(nombre)).strip(" ,.-")
    nombre = nombre.replace("DE LA PEQUEÑA EMPRESA CACPE", "CACPE")
    nombre = _ARTICULO_INICIAL.sub("", nombre)

    palabras = nombre.split()
    resultado = " ".join(
        _capitalizar(palabra, primera=i == 0) for i, palabra in enumerate(palabras)
    )
    resultado = resultado.replace(" - ", " – ")
    for lugar, corregido in _LUGARES.items():
        resultado = resultado.replace(lugar, corregido)
    return f"Mutualista {resultado}" if es_mutualista else resultado


def _capitalizar(palabra: str, primera: bool) -> str:
    # Se separan los signos para que «"OYS"» o «EX-EMPLEADOS» se traten palabra a palabra.
    return "".join(
        _capitalizar_letras(trozo, primera and i == 0) if trozo.isalpha() else trozo
        for i, trozo in enumerate(re.split(r"([^\w]+)", palabra))
    )


def _capitalizar_letras(palabra: str, primera: bool) -> str:
    if palabra in _SIGLAS:
        return palabra
    if palabra in _MINUSCULAS and not primera:
        return palabra.lower()
    return _PALABRAS.get(palabra, palabra.capitalize())


def identificador(nombre: str) -> str:
    """Texto para la dirección de la página: «Padre Julián Lorente» → «padre-julian-lorente»."""
    sin_tildes = unicodedata.normalize("NFKD", nombre).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", sin_tildes.lower()).strip("-")
