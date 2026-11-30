import os
from pathlib import Path
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from django.conf import settings
from django.core.files import File
from api.models import Ejercicio

media_root = Path(settings.MEDIA_ROOT)
subidos = 0

for ej in Ejercicio.objects.exclude(video='').exclude(video__isnull=True):
    ruta_actual = str(ej.video)
    if ruta_actual.startswith('http'):
        continue

    archivo_local = media_root / ruta_actual
    if not archivo_local.exists():
        print(f"[NO ENCONTRADO EN DISCO] {ej.nombre}: {archivo_local}")
        continue

    with open(archivo_local, 'rb') as f:
        ej.video.save(archivo_local.name, File(f), save=True)
        subidos += 1
        print(f"[MIGRADO A CLOUDINARY] {ej.nombre} -> {ej.video.url}")

print(f"Total migrados: {subidos}")