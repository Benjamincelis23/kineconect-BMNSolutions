import os
import re
import unicodedata
from pathlib import Path
import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from django.core.files import File
from api.models import Ejercicio

CARPETA_VIDEOS = Path(r"C:\Users\nicob\Desktop\videos_kine")

# Mapeo directo: clave normalizada del archivo -> clave normalizada del ejercicio en la BD
ALIAS_CLAVES = {
    "apertura toracica libro abierto": "apertura toracica en decubito lateral libro abierto",
    "deslizamiento escapular pared": "deslizamiento escapular en pared wall slides",
    "deslizamiento tendinoso mano": "deslizamiento tendinoso de mano y dedos",
    "ejercicio pendular codman": "ejercicio pendular de codman",
    "elevacion plano escapular scaption": "elevacion en plano escapular scaption",
    "estiramiento pectoral marco puerta": "estiramiento pectoral bilateral en marco de puerta",
    "flexion craneocervical isometrica": "flexion craneocervical isometrica en supino",
    "flexiones inclinadas pared": "flexiones de brazos inclinadas en pared wall push ups",
    "flexo extension excentrica muneca": "extension excentrica de muneca con carga ligera",
    "inclinacion lateral cervical": "inclinacion lateral cervical controlada",
    "lexion biceps sedente progresiva": "flexion de biceps en sedente con banda elastica",
    "pronosupinacion controlada antebrazo": "pronosupinacion controlada de antebrazo",
    "respiracion diafragmatica expansion costal": "respiracion diafragmatica con expansion costal",
    "retraccion cervical chin tuck": "retraccion cervical profunda chin tuck",
    "rotacion cervical activa sedente": "rotacion cervical activa en sedente",
    "rotacion externa hombro band": "rotacion externa de hombro con banda elastica",
}


def norm(txt):
    sin_tildes = "".join(
        c for c in unicodedata.normalize("NFD", str(txt).lower())
        if unicodedata.category(c) != "Mn"
    )
    con_espacios = re.sub(r"[^a-z0-9]+", " ", sin_tildes)
    limpio = re.sub(r"\s+", " ", con_espacios).strip()
    return ALIAS_CLAVES.get(limpio, limpio)


ejercicios_map = {norm(e.nombre): e for e in Ejercicio.objects.all()}

for archivo in sorted(CARPETA_VIDEOS.glob("*.mp4")):
    clave = norm(archivo.stem)
    ej = ejercicios_map.get(clave)

    if not ej:
        print(f"[OMITIDO] Sin match para: {archivo.name} (clave: '{clave}')")
        continue

    ruta_actual = str(ej.video).strip() if ej.video else ""
    if ruta_actual.startswith("media/") or ruta_actual.startswith("http"):
        print(f"[OMITIDO - YA EN CLOUDINARY] {ej.nombre} -> {ruta_actual}")
        continue

    with open(archivo, "rb") as f:
        ej.video.save(archivo.name, File(f), save=True)
        print(f"[SUBIDO] {ej.nombre} <- {archivo.name} -> {ej.video.url}")