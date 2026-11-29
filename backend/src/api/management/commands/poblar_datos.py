import os
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import models, transaction
from api.models import Ejercicio


AREAS_CLINICAS = [
    'Rehabilitación General',
    'Traumatología',
    'Inmunología / VIH-SIDA',
    'Neurorehabilitación',
    'Post-Operatorio',
    'Cardiorrespiratorio',
    'Adulto Mayor / Geriatría',
]

VIDEOS_CONFIRMADOS = {
    # Cuello (4)
    'videos_ejercicios/retraccion_cervical_chin_tuck.mp4',
    'videos_ejercicios/inclinacion_lateral_cervical.mp4',
    'videos_ejercicios/rotacion_cervical_activa_sedente.mp4',
    'videos_ejercicios/flexion_craneocervical_isometrica.mp4',
    # Hombro (4)
    'videos_ejercicios/ejercicio_pendular_codman.mp4',
    'videos_ejercicios/deslizamiento_escapular_pared.mp4',
    'videos_ejercicios/rotacion_externa_hombro_banda.mp4',
    'videos_ejercicios/elevacion_plano_escapular_scaption.mp4',
    # Brazos / Muñeca (4)
    'videos_ejercicios/deslizamiento_tendinoso_mano.mp4',
    'videos_ejercicios/flexo_extension_excentrica_muneca.mp4',
    'videos_ejercicios/pronosupinacion_controlada_antebrazo.mp4',
    'videos_ejercicios/flexion_biceps_sedente_progresiva.mp4',
    # Pecho (4)
    'videos_ejercicios/respiracion_diafragmatica_expansion_costal.mp4',
    'videos_ejercicios/apertura_toracica_libro_abierto.mp4',
    'videos_ejercicios/estiramiento_pectoral_marco_puerta.mp4',
    'videos_ejercicios/flexiones_inclinadas_pared.mp4',
}

ejercicios_data = [
    # =========================================================================
    # 0. EJERCICIOS BASE CON VIDEO DEMOSTRATIVO (3)
    # =========================================================================
    {
        'nombre': 'Bird Dog (Perro de Caza)',
        'descripcion': (
            'Posición inicial: en cuatro apoyos (cuadrupedia) con manos alineadas bajo los hombros, '
            'rodillas bajo las caderas y columna en posición neutra. '
            'Ejecución: extiende simultáneamente un brazo hacia adelante y la pierna contraria hacia atrás '
            'hasta alinearlos con el tronco, regresa al centro con control y alterna de lado. '
            'Ritmo y respiración: exhala durante los 3 segundos de extensión, sostén 2 segundos arriba e inhala al volver. '
            'Precaución postural: evita arquear la zona lumbar o rotar la pelvis al elevar la pierna.'
        ),
        'zona_corporal': 'Core / Lumbar',
        'dificultad': 'Básico',
        'video': 'videos_ejercicios/bird_dog.mp4',
        'areas': ['Rehabilitación General', 'Traumatología', 'Neurorehabilitación', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Clamshell (Almeja)',
        'descripcion': (
            'Posición inicial: acostado de lado con caderas flexionadas a 45 grados, rodillas dobladas a 90 grados '
            'y ambos pies juntos uno sobre el otro. '
            'Ejecución: eleva la rodilla superior separándola de la inferior como una almeja mientras mantienes '
            'los pies en contacto, y desciende lentamente a la posición inicial. '
            'Ritmo y respiración: exhala al abrir la rodilla en 2 segundos, pausa 2 segundos arriba e inhala al bajar en 3 segundos. '
            'Precaución postural: mantén la pelvis completamente estable sin dejar que la cadera caiga hacia atrás.'
        ),
        'zona_corporal': 'Cadera / Glúteos',
        'dificultad': 'Básico',
        'video': 'videos_ejercicios/clamshell.mp4',
        'areas': ['Rehabilitación General', 'Traumatología', 'Post-Operatorio', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Abecedario de Tobillo',
        'descripcion': (
            'Posición inicial: sentado con la espalda apoyada y la pierna elevada (puedes sostener el muslo con ambas manos) '
            'dejando el tobillo libre en el aire. '
            'Ejecución: dibuja lentamente en el aire las letras del abecedario en mayúscula moviendo únicamente el pie '
            'en todo su rango articular sin mover la rodilla. '
            'Ritmo y respiración: trazos amplios y continuos de 2 a 3 segundos por letra manteniendo respiración tranquila. '
            'Precaución postural: detén o reduce la amplitud si aparece dolor agudo o chasquido articular.'
        ),
        'zona_corporal': 'Tobillo / Pie',
        'dificultad': 'Básico',
        'video': 'videos_ejercicios/tobillo_abecedario.mp4',
        'areas': ['Rehabilitación General', 'Traumatología', 'Post-Operatorio', 'Neurorehabilitación', 'Adulto Mayor / Geriatría'],
    },

    # =========================================================================
    # 1. CUELLO (11)
    # =========================================================================
    {
        'nombre': 'Retracción Cervical Profunda (Chin Tuck)',
        'descripcion': (
            'Posición inicial: sentado con la espalda apoyada en el respaldo y la mirada al frente. '
            'Ejecución: desliza suavemente el mentón hacia atrás en línea horizontal como intentando '
            'formar una doble papada, sin inclinar la cabeza hacia arriba ni hacia abajo. '
            'Ritmo y respiración: mantén la contracción suave durante 5 segundos exhalando lento y relaja al inhalar. '
            'Precaución postural: evita apretar los dientes o elevar los hombros durante la retracción.'
        ),
        'zona_corporal': 'Cuello',
        'dificultad': 'Básico',
        'video': 'videos_ejercicios/retraccion_cervical_chin_tuck.mp4',
        'areas': ['Rehabilitación General', 'Traumatología', 'Neurorehabilitación'],
    },
    {
        'nombre': 'Inclinación Lateral Cervical Controlada',
        'descripcion': (
            'Posición inicial: sedente con hombros relajados y manos apoyadas sobre los muslos. '
            'Ejecución: lleva lentamente la oreja derecha hacia el hombro derecho hasta percibir un estiramiento '
            'suave en el lateral del cuello, regresa al centro y repite hacia el lado izquierdo. '
            'Ritmo y respiración: inhala en el centro, exhala durante los 3 segundos de inclinación y sostén 5 segundos. '
            'Precaución postural: no eleves el hombro contrario ni gires el mentón hacia el techo.'
        ),
        'zona_corporal': 'Cuello',
        'dificultad': 'Básico',
        'video': 'videos_ejercicios/inclinacion_lateral_cervical.mp4',
        'areas': ['Rehabilitación General', 'Traumatología', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Rotación Cervical Activa en Sedente',
        'descripcion': (
            'Posición inicial: sentado con columna erguida y mirada horizontal. '
            'Ejecución: gira la cabeza lentamente hacia la derecha intentando alinear el mentón con el hombro, '
            'vuelve al eje central con control y repite hacia la izquierda dentro de un rango libre de dolor. '
            'Ritmo y respiración: 3 segundos para girar exhalando suavemente, 2 segundos de pausa y 3 segundos de retorno inhalando. '
            'Precaución postural: mantén el tronco inmóvil; el movimiento ocurre exclusivamente en la columna cervical.'
        ),
        'zona_corporal': 'Cuello',
        'dificultad': 'Básico',
        'video': 'videos_ejercicios/rotacion_cervical_activa_sedente.mp4',
        'areas': ['Rehabilitación General', 'Post-Operatorio', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Flexión Craneocervical Isométrica en Supino',
        'descripcion': (
            'Posición inicial: acostado boca arriba con rodillas flexionadas, pies apoyados y una toalla fina bajo el occipucio. '
            'Ejecución: realiza un asentimiento suave con la cabeza (como diciendo "sí") presionando levemente la toalla '
            'sin despegar el cráneo de la superficie para activar los flexores cervicales profundos. '
            'Ritmo y respiración: sostén 6 a 8 segundos manteniendo respiración nasal fluida y descansa 5 segundos. '
            'Precaución postural: evita activar los músculos superficiales del cuello (esternocleidomastoideo) o contener la respiración.'
        ),
        'zona_corporal': 'Cuello',
        'dificultad': 'Intermedio',
        'video': 'videos_ejercicios/flexion_craneocervical_isometrica.mp4',
        'areas': ['Traumatología', 'Neurorehabilitación', 'Post-Operatorio'],
    },
    {
        'nombre': 'Estiramiento Suave de Trapecio Superior',
        'descripcion': (
            'Posición inicial: sentado con la espalda recta y la mano derecha afirmada al borde de la silla. '
            'Ejecución: inclina suavemente la cabeza hacia el hombro izquierdo hasta sentir un estiramiento cómodo al costado del cuello. '
            'Ritmo y respiración: mantén 20 a 30 segundos respirando lento por la nariz y cambia de lado. '
            'Precaución postural: no jales fuerte la cabeza con la mano ni levantes el hombro contrario.'
        ),
        'zona_corporal': 'Cuello',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Rehabilitación General', 'Traumatología', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Estiramiento de Elevador de la Escápula',
        'descripcion': (
            'Posición inicial: sentado derecho con los hombros relajados y la mirada al frente. '
            'Ejecución: gira la cabeza 45 grados hacia un lado y baja suavemente el mentón mirando hacia tu axila. '
            'Ritmo y respiración: sostén 20 segundos con respiración pausada y vuelve lento al centro antes de cambiar. '
            'Precaución postural: detén el movimiento si sientes hormigueo en el brazo o mareo.'
        ),
        'zona_corporal': 'Cuello',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Rehabilitación General', 'Traumatología'],
    },
    {
        'nombre': 'Isométrico Cervical Lateral con Mano',
        'descripcion': (
            'Posición inicial: sentado con la espalda apoyada y la palma de tu mano sobre la sien del mismo lado. '
            'Ejecución: empuja suavemente tu cabeza contra la mano sin dejar que el cuello se mueva. '
            'Ritmo y respiración: mantén una fuerza suave durante 6 segundos exhalando y descansa 5 segundos. '
            'Precaución postural: usa solo un 20% a 30% de tu fuerza máxima; nunca debe generar dolor.'
        ),
        'zona_corporal': 'Cuello',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Traumatología', 'Neurorehabilitación', 'Post-Operatorio'],
    },
    {
        'nombre': 'Isométrico Cervical Anterior con Frente',
        'descripcion': (
            'Posición inicial: sentado con la cabeza alineada y ambas palmas apoyadas suavemente sobre la frente. '
            'Ejecución: presiona la frente hacia adelante contra tus manos resistiendo para mantener la cabeza quieta. '
            'Ritmo y respiración: sostén 6 segundos sin aguantar la respiración y relaja despacio. '
            'Precaución postural: mantén la mandíbula relajada y no aprietes los dientes.'
        ),
        'zona_corporal': 'Cuello',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Traumatología', 'Neurorehabilitación', 'Post-Operatorio'],
    },
    {
        'nombre': 'Isométrico Cervical Posterior en Nuca',
        'descripcion': (
            'Posición inicial: sentado derecho con las manos entrelazadas suavemente detrás de la parte alta de la cabeza. '
            'Ejecución: empuja la cabeza levemente hacia atrás contra tus manos manteniendo el cuello totalmente inmóvil. '
            'Ritmo y respiración: sostén 6 segundos exhalando lento y descansa 5 segundos. '
            'Precaución postural: mantén el mentón nivelado sin mirar hacia el techo ni encoger los hombros.'
        ),
        'zona_corporal': 'Cuello',
        'dificultad': 'Intermedio',
        'video': '',
        'areas': ['Traumatología', 'Post-Operatorio', 'Rehabilitación General'],
    },
    {
        'nombre': 'Flexión y Extensión Cervical Controlada',
        'descripcion': (
            'Posición inicial: sentado en una silla con respaldo firme y pies apoyados en el suelo. '
            'Ejecución: baja lentamente el mentón hacia el pecho y luego regresa al centro mirando suavemente hacia arriba. '
            'Ritmo y respiración: 3 segundos al bajar, 3 segundos al subir, exhalando en cada movimiento. '
            'Precaución postural: evita echar la cabeza muy atrás si te genera tensión o inestabilidad.'
        ),
        'zona_corporal': 'Cuello',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Rehabilitación General', 'Adulto Mayor / Geriatría', 'Neurorehabilitación'],
    },
    {
        'nombre': 'Círculos Lentos de Hombros para Descarga Cervical',
        'descripcion': (
            'Posición inicial: sentado o de pie con los brazos colgando relajados a los costados. '
            'Ejecución: lleva los hombros hacia arriba, atrás y abajo dibujando círculos amplios y lentos. '
            'Ritmo y respiración: inhala al subir los hombros y exhala largo al soltarlos hacia atrás. '
            'Precaución postural: mantén el cuello largo y la vista al frente sin adelantar la cabeza.'
        ),
        'zona_corporal': 'Cuello',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Rehabilitación General', 'Adulto Mayor / Geriatría', 'Inmunología / VIH-SIDA'],
    },

    # =========================================================================
    # 2. HOMBRO (12)
    # =========================================================================
    {
        'nombre': 'Ejercicio Pendular de Codman',
        'descripcion': (
            'Posición inicial: de pie junto a una mesa o silla, apoya la mano sana sobre la superficie e inclina '
            'el tronco hacia adelante dejando colgar el brazo afectado completamente relajado. '
            'Ejecución: inicia pequeños círculos suaves (en sentido horario y antihorario) usando el balanceo del cuerpo, '
            'no la fuerza del hombro. '
            'Ritmo y respiración: realiza oscilaciones lentas y rítmicas durante 30 a 45 segundos respirando profundamente. '
            'Precaución postural: mantén el brazo y la mano totalmente sueltos para favorecer la descompresión articular.'
        ),
        'zona_corporal': 'Hombro',
        'dificultad': 'Básico',
        'video': 'videos_ejercicios/ejercicio_pendular_codman.mp4',
        'areas': ['Post-Operatorio', 'Traumatología', 'Rehabilitación General'],
    },
    {
        'nombre': 'Deslizamiento Escapular en Pared (Wall Slides)',
        'descripcion': (
            'Posición inicial: de pie frente a una pared, apoya los bordes cubitales de ambos antebrazos sobre ella '
            'con codos flexionados a 90 grados y separación al ancho de hombros. '
            'Ejecución: desliza los antebrazos hacia arriba por la pared extendiendo progresivamente los codos '
            'hasta donde el control escapular lo permita y desciende con lentitud. '
            'Ritmo y respiración: inhala al deslizar hacia arriba en 3 segundos y exhala al descender en 3 segundos. '
            'Precaución postural: evita arquear la zona lumbar o encoger los hombros hacia las orejas al subir.'
        ),
        'zona_corporal': 'Hombro',
        'dificultad': 'Intermedio',
        'video': 'videos_ejercicios/deslizamiento_escapular_pared.mp4',
        'areas': ['Rehabilitación General', 'Traumatología', 'Post-Operatorio'],
    },
    {
        'nombre': 'Rotación Externa de Hombro con Banda Elástica',
        'descripcion': (
            'Posición inicial: de pie con el codo pegado al costado del tronco flexionado a 90 grados (con una toalla doblada '
            'entre codo y costillas) sujetando una banda elástica anclada lateralmente. '
            'Ejecución: lleva el antebrazo hacia afuera separando la mano del abdomen mediante rotación pura del hombro '
            'y regresa lentamente a la posición inicial. '
            'Ritmo y respiración: exhala en 2 segundos al abrir hacia afuera e inhala en 3 segundos al controlar el retorno. '
            'Precaución postural: no despegues el codo del costado ni gires el torso para compensar la resistencia.'
        ),
        'zona_corporal': 'Hombro',
        'dificultad': 'Intermedio',
        'video': 'videos_ejercicios/rotacion_externa_hombro_banda.mp4',
        'areas': ['Traumatología', 'Post-Operatorio', 'Rehabilitación General'],
    },
    {
        'nombre': 'Elevación en Plano Escapular (Scaption)',
        'descripcion': (
            'Posición inicial: de pie con postura erguida, brazos a los costados y pulgares apuntando hacia arriba. '
            'Ejecución: eleva ambos brazos en un ángulo diagonal de 30 grados hacia adelante respecto al plano frontal '
            'hasta alcanzar la altura de los hombros (90 grados) y desciende de forma controlada. '
            'Ritmo y respiración: inhala al elevar en 2 segundos, pausa 1 segundo arriba y exhala al bajar en 3 segundos. '
            'Precaución postural: detén el ascenso si aparece pinzamiento subacromial o elevación compensatoria del trapecio.'
        ),
        'zona_corporal': 'Hombro',
        'dificultad': 'Avanzado',
        'video': 'videos_ejercicios/elevacion_plano_escapular_scaption.mp4',
        'areas': ['Traumatología', 'Inmunología / VIH-SIDA', 'Rehabilitación General'],
    },
    {
        'nombre': 'Elevación Frontal Asistida con Bastón',
        'descripcion': (
            'Posición inicial: acostado boca arriba o sentado sosteniendo un bastón con ambas manos al ancho de los hombros. '
            'Ejecución: usa el brazo sano para ayudar a subir el bastón hacia arriba hasta un punto cómodo sin dolor. '
            'Ritmo y respiración: sube en 3 segundos inhalando, sostén 2 segundos y baja controlado en 3 segundos. '
            'Precaución postural: evita arquear la espalda baja o encoger los hombros hacia las orejas.'
        ),
        'zona_corporal': 'Hombro',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Post-Operatorio', 'Traumatología', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Rotación Interna de Hombro con Banda Elástica',
        'descripcion': (
            'Posición inicial: de pie de lado a una puerta con la banda anclada a la altura del codo y el brazo pegado al tronco. '
            'Ejecución: lleva la mano suavemente hacia tu abdomen girando el hombro hacia adentro y vuelve lento. '
            'Ritmo y respiración: 2 segundos hacia el abdomen exhalando, pausa 1 segundo y 3 segundos de regreso controlado. '
            'Precaución postural: mantén la muñeca recta y el codo siempre pegado al costado.'
        ),
        'zona_corporal': 'Hombro',
        'dificultad': 'Intermedio',
        'video': '',
        'areas': ['Traumatología', 'Post-Operatorio', 'Rehabilitación General'],
    },
    {
        'nombre': 'Deslizamiento de Brazos sobre Mesa',
        'descripcion': (
            'Posición inicial: sentado frente a una mesa con las manos apoyadas sobre un paño o toalla pequeña. '
            'Ejecución: desliza suavemente las manos hacia adelante inclinando el tronco hasta estirar los brazos. '
            'Ritmo y respiración: avanza exhalando lento, sostén 5 segundos al final y vuelve despacio. '
            'Precaución postural: desliza sin levantar los hombros y detente antes de sentir pellizco articular.'
        ),
        'zona_corporal': 'Hombro',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Post-Operatorio', 'Neurorehabilitación', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Caminata de Dedos en Pared',
        'descripcion': (
            'Posición inicial: de pie frente a una pared a medio brazo de distancia, apoyando la yema de los dedos. '
            'Ejecución: sube lentamente los dedos por la pared como si caminaran hasta llegar a una altura cómoda. '
            'Ritmo y respiración: sube tranquilo en 5 segundos, sostén 5 segundos arriba y baja caminando con los dedos. '
            'Precaución postural: no inclines el cuerpo hacia atrás ni subas el hombro hacia la oreja.'
        ),
        'zona_corporal': 'Hombro',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Post-Operatorio', 'Traumatología', 'Rehabilitación General'],
    },
    {
        'nombre': 'Abducción de Hombro Asistida con Bastón',
        'descripcion': (
            'Posición inicial: de pie o sentado sujetando un bastón por delante de las caderas con las palmas mirando al cuerpo. '
            'Ejecución: usa el brazo sano para empujar suavemente el bastón hacia el costado, elevando el brazo a tratar lateralmente. '
            'Ritmo y respiración: sube en 3 segundos inhalando, sostén 2 segundos y baja controlado en 3 segundos. '
            'Precaución postural: mantén el tronco derecho sin inclinarte hacia el lado contrario.'
        ),
        'zona_corporal': 'Hombro',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Post-Operatorio', 'Traumatología', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Extensión de Hombro de Pie con Banda Elástica',
        'descripcion': (
            'Posición inicial: de pie frente a una banda anclada a la altura del pecho, sujetándola con los brazos estirados adelante. '
            'Ejecución: lleva ambos brazos rectos hacia abajo y ligeramente hacia atrás pasando por los costados de las caderas. '
            'Ritmo y respiración: tira en 2 segundos exhalando, pausa 1 segundo y regresa controlado en 3 segundos. '
            'Precaución postural: mantén el pecho abierto sin encorvar los hombros hacia adelante.'
        ),
        'zona_corporal': 'Hombro',
        'dificultad': 'Intermedio',
        'video': '',
        'areas': ['Traumatología', 'Rehabilitación General', 'Inmunología / VIH-SIDA'],
    },
    {
        'nombre': 'Estiramiento Posterior de Hombro (Brazo Cruzado)',
        'descripcion': (
            'Posición inicial: sentado o de pie con la espalda erguida y los hombros relajados abajo. '
            'Ejecución: cruza un brazo estirado por delante del pecho y acércalo suavemente con la otra mano desde el antebrazo. '
            'Ritmo y respiración: mantén 20 a 30 segundos respirando lento y cambia de lado. '
            'Precaución postural: evita girar el tronco o subir el hombro estirado hacia la barbilla.'
        ),
        'zona_corporal': 'Hombro',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Rehabilitación General', 'Traumatología', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Isométrico de Abducción de Hombro contra Pared',
        'descripcion': (
            'Posición inicial: de pie de costado a una pared con el codo doblado a 90 grados y una toalla entre el brazo y la pared. '
            'Ejecución: presiona suavemente el costado del brazo y codo hacia afuera contra la pared sin mover el cuerpo. '
            'Ritmo y respiración: mantén una presión moderada durante 6 segundos exhalando y relaja 5 segundos. '
            'Precaución postural: mantén el tronco vertical sin apoyarte con todo el peso del cuerpo.'
        ),
        'zona_corporal': 'Hombro',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Post-Operatorio', 'Traumatología'],
    },

    # =========================================================================
    # 3. BRAZOS / MUÑECA (11)
    # =========================================================================
    {
        'nombre': 'Deslizamiento Tendinoso de Mano y Dedos',
        'descripcion': (
            'Posición inicial: sentado con el codo apoyado sobre una mesa y el antebrazo vertical con muñeca neutra. '
            'Ejecución: transita secuencialmente por cinco posturas de mano: dedos rectos, flexión en gancho, '
            'puño completo, mesa (flexión metacarpofalángica a 90 grados) y puño recto, manteniendo 2 segundos cada fase. '
            'Ritmo y respiración: movimiento lento y fluido sin movimientos bruscos, acompañando con respiración tranquila. '
            'Precaución postural: realiza la secuencia sin forzar el rango si existe edema o rigidez postquirúrgica.'
        ),
        'zona_corporal': 'Brazos / Muñeca',
        'dificultad': 'Básico',
        'video': 'videos_ejercicios/deslizamiento_tendinoso_mano.mp4',
        'areas': ['Post-Operatorio', 'Traumatología', 'Neurorehabilitación'],
    },
    {
        'nombre': 'Extensión Excéntrica de Muñeca con Carga Ligera',
        'descripcion': (
            'Posición inicial: sentado con el antebrazo apoyado sobre el muslo o una mesa, palma mirando hacia abajo '
            'y la muñeca sobresaliendo del borde sujetando una mancuerna ligera o botella. '
            'Ejecución: ayuda con la mano contraria a elevar el dorso de la mano (extensión) y luego desciende el peso '
            'lentamente en solitario durante 4 segundos hasta la flexión completa. '
            'Ritmo y respiración: inhala al asistir la subida y exhala de forma continua durante los 4 segundos de descenso. '
            'Precaución postural: mantén el antebrazo firme sobre el apoyo sin levantar el codo.'
        ),
        'zona_corporal': 'Brazos / Muñeca',
        'dificultad': 'Intermedio',
        'video': 'videos_ejercicios/flexo_extension_excentrica_muneca.mp4',
        'areas': ['Traumatología', 'Rehabilitación General'],
    },
    {
        'nombre': 'Pronosupinación Controlada de Antebrazo',
        'descripcion': (
            'Posición inicial: sentado con el codo pegado al costado del cuerpo flexionado a 90 grados y pulgar apuntando al techo. '
            'Ejecución: gira lentamente el antebrazo para llevar la palma hacia arriba (supinación), vuelve al centro '
            'y gira para orientar la palma hacia el suelo (pronación). '
            'Ritmo y respiración: 2 segundos hacia cada extremo con pausa de 1 segundo, respirando de forma pausada. '
            'Precaución postural: evita separar el codo del tronco o inclinar el cuerpo lateralmente para ganar giro.'
        ),
        'zona_corporal': 'Brazos / Muñeca',
        'dificultad': 'Básico',
        'video': 'videos_ejercicios/pronosupinacion_controlada_antebrazo.mp4',
        'areas': ['Post-Operatorio', 'Traumatología', 'Neurorehabilitación'],
    },
    {
        'nombre': 'Flexión de Bíceps en Sedente con Banda Elástica',
        'descripcion': (
            'Posición inicial: sentado con espalda recta, pisando el centro de una banda elástica y sujetando los extremos '
            'con las palmas mirando hacia adelante. '
            'Ejecución: flexiona ambos codos llevando las manos hacia los hombros de manera controlada y extiende '
            'hasta casi completar el recorrido sin bloquear la articulación. '
            'Ritmo y respiración: exhala al flexionar en 2 segundos e inhala al extender en 3 segundos. '
            'Precaución postural: mantén los codos estables a los costados sin balancear el tronco hacia atrás.'
        ),
        'zona_corporal': 'Brazos / Muñeca',
        'dificultad': 'Intermedio',
        'video': 'videos_ejercicios/flexion_biceps_sedente_progresiva.mp4',
        'areas': ['Inmunología / VIH-SIDA', 'Adulto Mayor / Geriatría', 'Rehabilitación General'],
    },
    {
        'nombre': 'Flexión y Extensión Activa de Muñeca en Mesa',
        'descripcion': (
            'Posición inicial: sentado con el antebrazo apoyado en una mesa y la mano colgando fuera del borde. '
            'Ejecución: sube la mano doblando la muñeca hacia arriba y luego bájala suavemente hacia el suelo. '
            'Ritmo y respiración: 2 segundos arriba, pausa de 1 segundo y 2 segundos abajo respirando normal. '
            'Precaución postural: mantén el antebrazo pegado a la mesa para mover solo la muñeca.'
        ),
        'zona_corporal': 'Brazos / Muñeca',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Traumatología', 'Post-Operatorio', 'Neurorehabilitación'],
    },
    {
        'nombre': 'Desviación Radial y Cubital de Muñeca',
        'descripcion': (
            'Posición inicial: sentado con el antebrazo apoyado en una mesa y el pulgar apuntando hacia el techo. '
            'Ejecución: inclina la muñeca llevando el pulgar hacia arriba y luego hacia abajo en un rango cómodo. '
            'Ritmo y respiración: movimiento lento de 2 segundos en cada dirección sin rebotes. '
            'Precaución postural: evita girar el antebrazo o tensar los dedos durante el movimiento.'
        ),
        'zona_corporal': 'Brazos / Muñeca',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Traumatología', 'Post-Operatorio', 'Rehabilitación General'],
    },
    {
        'nombre': 'Extensión de Codo (Tríceps) con Banda Elástica',
        'descripcion': (
            'Posición inicial: sentado o de pie sujetando una banda con una mano fija en el pecho y la otra empujando hacia abajo. '
            'Ejecución: estira por completo el codo hacia abajo manteniendo la parte superior del brazo quieta. '
            'Ritmo y respiración: estira en 2 segundos exhalando y regresa lento en 3 segundos. '
            'Precaución postural: evita doblar la muñeca o adelantar el hombro al empujar.'
        ),
        'zona_corporal': 'Brazos / Muñeca',
        'dificultad': 'Intermedio',
        'video': '',
        'areas': ['Traumatología', 'Rehabilitación General', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Compresión Suave de Pelota para Fuerza de Agarre',
        'descripcion': (
            'Posición inicial: sentado con el antebrazo descansando sobre el muslo y una pelota blanda o toalla enrollada en la palma. '
            'Ejecución: aprieta la pelota con todos los dedos de forma pareja y luego abre bien la mano. '
            'Ritmo y respiración: mantén el apretón 5 segundos respirando normal y relaja 5 segundos. '
            'Precaución postural: usa presión moderada para evitar calambres o dolor en los nudillos.'
        ),
        'zona_corporal': 'Brazos / Muñeca',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Neurorehabilitación', 'Post-Operatorio', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Estiramiento de Flexores y Extensores de Muñeca',
        'descripcion': (
            'Posición inicial: sentado o de pie con un brazo estirado al frente a la altura del hombro. '
            'Ejecución: con la otra mano lleva suavemente los dedos hacia atrás con la palma al frente y luego hacia abajo con el dorso al frente. '
            'Ritmo y respiración: mantén 20 segundos en cada posición respirando tranquilo. '
            'Precaución postural: estira hasta sentir tensión suave en el antebrazo, nunca dolor agudo.'
        ),
        'zona_corporal': 'Brazos / Muñeca',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Traumatología', 'Rehabilitación General'],
    },
    {
        'nombre': 'Oposición Secuencial de Pulgar y Dedos',
        'descripcion': (
            'Posición inicial: sentado con el antebrazo apoyado sobre una mesa y la palma abierta mirando hacia ti. '
            'Ejecución: toca suavemente la yema del pulgar con cada uno de los otros cuatro dedos en orden formando una O redonda. '
            'Ritmo y respiración: mantén 2 segundos cada contacto con respiración relajada y vuelve a abrir la mano. '
            'Precaución postural: realiza el toque con precisión y sin apretar con fuerza excesiva.'
        ),
        'zona_corporal': 'Brazos / Muñeca',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Neurorehabilitación', 'Post-Operatorio', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Apertura de Dedos con Elástico',
        'descripcion': (
            'Posición inicial: sentado con el antebrazo apoyado y una banda elástica suave rodeando los cinco dedos juntos. '
            'Ejecución: abre todos los dedos separándolos contra la resistencia del elástico y vuelve a juntarlos lento. '
            'Ritmo y respiración: abre en 2 segundos, sostén 2 segundos y cierra controlado en 2 segundos. '
            'Precaución postural: mantén la muñeca recta y usa un elástico liviano para no sobrecargar la mano.'
        ),
        'zona_corporal': 'Brazos / Muñeca',
        'dificultad': 'Intermedio',
        'video': '',
        'areas': ['Traumatología', 'Post-Operatorio', 'Neurorehabilitación'],
    },

    # =========================================================================
    # 4. PECHO (10)
    # =========================================================================
    {
        'nombre': 'Respiración Diafragmática con Expansión Costal',
        'descripcion': (
            'Posición inicial: acostado boca arriba con rodillas flexionadas, una mano sobre el esternón y la otra sobre el abdomen. '
            'Ejecución: inhala profundamente por la nariz dirigiendo el aire hacia la base de los pulmones para expandir '
            'las costillas inferiores y el abdomen, y exhala lentamente con labios fruncidos. '
            'Ritmo y respiración: 4 segundos de inspiración nasal, 2 segundos de pausa y 6 segundos de espiración prolongada. '
            'Precaución postural: evita elevar la parte superior del pecho y los hombros al tomar aire.'
        ),
        'zona_corporal': 'Pecho',
        'dificultad': 'Básico',
        'video': 'videos_ejercicios/respiracion_diafragmatica_expansion_costal.mp4',
        'areas': ['Cardiorrespiratorio', 'Post-Operatorio', 'Inmunología / VIH-SIDA'],
    },
    {
        'nombre': 'Apertura Torácica en Decúbito Lateral (Libro Abierto)',
        'descripcion': (
            'Posición inicial: acostado de lado con caderas y rodillas flexionadas a 90 grados y ambos brazos extendidos '
            'al frente a la altura de los hombros, palma con palma. '
            'Ejecución: eleva el brazo superior describiendo un amplio arco hacia el lado contrario, rotando la caja torácica '
            'y siguiendo la mano con la mirada hasta acercar la escápula al suelo. '
            'Ritmo y respiración: inhala al iniciar el arco, exhala profundamente al abrir el tórax y sostén 4 segundos. '
            'Precaución postural: mantén ambas rodillas juntas y apoyadas en el suelo para aislar la rotación torácica.'
        ),
        'zona_corporal': 'Pecho',
        'dificultad': 'Básico',
        'video': 'videos_ejercicios/apertura_toracica_libro_abierto.mp4',
        'areas': ['Cardiorrespiratorio', 'Rehabilitación General', 'Traumatología'],
    },
    {
        'nombre': 'Estiramiento Pectoral Bilateral en Marco de Puerta',
        'descripcion': (
            'Posición inicial: de pie en el umbral de una puerta, apoya ambos antebrazos sobre los marcos laterales '
            'con los codos ligeramente por debajo de la altura de los hombros y un pie adelantado. '
            'Ejecución: adelanta suavemente el peso del cuerpo hacia el pie delantero hasta sentir una apertura '
            'cómoda en la musculatura anterior del pecho. '
            'Ritmo y respiración: mantén la posición durante 20 a 30 segundos con respiraciones torácicas lentas y profundas. '
            'Precaución postural: mantén el abdomen levemente activo para no hiperextender la columna lumbar.'
        ),
        'zona_corporal': 'Pecho',
        'dificultad': 'Básico',
        'video': 'videos_ejercicios/estiramiento_pectoral_marco_puerta.mp4',
        'areas': ['Rehabilitación General', 'Cardiorrespiratorio', 'Post-Operatorio'],
    },
    {
        'nombre': 'Flexiones de Brazos Inclinadas en Pared (Wall Push-Ups)',
        'descripcion': (
            'Posición inicial: de pie frente a una pared a un brazo de distancia, apoya las palmas a la altura '
            'y ancho de los hombros con el cuerpo formando una línea recta desde la cabeza hasta los talones. '
            'Ejecución: flexiona los codos en un ángulo de 45 grados respecto al torso acercando el pecho a la pared '
            'y empuja con control hasta volver a la posición inicial. '
            'Ritmo y respiración: inhala al descender hacia la pared en 3 segundos y exhala al empujar en 2 segundos. '
            'Precaución postural: evita dejar caer la cadera hacia adelante o abrir los codos completamente en cruz.'
        ),
        'zona_corporal': 'Pecho',
        'dificultad': 'Intermedio',
        'video': 'videos_ejercicios/flexiones_inclinadas_pared.mp4',
        'areas': ['Inmunología / VIH-SIDA', 'Adulto Mayor / Geriatría', 'Rehabilitación General'],
    },
    {
        'nombre': 'Presión Isométrica de Palmas frente al Pecho',
        'descripcion': (
            'Posición inicial: sentado derecho con las palmas juntas frente al pecho y los codos separados. '
            'Ejecución: presiona una palma contra la otra de forma suave y constante activando el pecho. '
            'Ritmo y respiración: sostén 6 segundos exhalando lento y descansa 5 segundos. '
            'Precaución postural: mantén los hombros bajos y evita contener el aire.'
        ),
        'zona_corporal': 'Pecho',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Rehabilitación General', 'Post-Operatorio', 'Cardiorrespiratorio'],
    },
    {
        'nombre': 'Apertura de Brazos Acostado (Ángel de Nieve)',
        'descripcion': (
            'Posición inicial: acostado boca arriba con rodillas dobladas y brazos relajados a los costados con palmas hacia arriba. '
            'Ejecución: desliza los brazos abiertos por el suelo hacia arriba hasta formar una V cómoda y regresa. '
            'Ritmo y respiración: inhala profundo al subir los brazos abriendo el pecho y exhala al bajar. '
            'Precaución postural: mantén la espalda apoyada sin despegar excesivamente las costillas.'
        ),
        'zona_corporal': 'Pecho',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Cardiorrespiratorio', 'Rehabilitación General', 'Post-Operatorio'],
    },
    {
        'nombre': 'Empuje Frontal Sentado con Banda Elástica',
        'descripcion': (
            'Posición inicial: sentado con una banda elástica pasando por detrás de tu espalda alta y sujetando ambos extremos. '
            'Ejecución: empuja ambas manos hacia adelante hasta estirar los brazos frente al pecho y vuelve lento. '
            'Ritmo y respiración: empuja en 2 segundos exhalando y regresa controlado en 3 segundos. '
            'Precaución postural: mantén la espalda firme contra el respaldo sin encorvar los hombros.'
        ),
        'zona_corporal': 'Pecho',
        'dificultad': 'Intermedio',
        'video': '',
        'areas': ['Rehabilitación General', 'Cardiorrespiratorio', 'Inmunología / VIH-SIDA'],
    },
    {
        'nombre': 'Expansión Torácica con Elevación de Brazos',
        'descripcion': (
            'Posición inicial: sentado erguido con pies apoyados en el piso y manos descansando sobre los muslos. '
            'Ejecución: sube ambos brazos abiertos por los costados mientras tomas aire profundo y bájalos despacio al botar el aire. '
            'Ritmo y respiración: inhala en 4 segundos al subir, pausa 2 segundos arriba y exhala en 5 segundos al bajar. '
            'Precaución postural: sube los brazos solo hasta una altura cómoda sin arquear la espalda baja.'
        ),
        'zona_corporal': 'Pecho',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Cardiorrespiratorio', 'Adulto Mayor / Geriatría', 'Inmunología / VIH-SIDA', 'Post-Operatorio'],
    },
    {
        'nombre': 'Estiramiento Pectoral Unilateral en Pared',
        'descripcion': (
            'Posición inicial: de pie de costado a una pared, apoyando la palma y el antebrazo atrás a la altura del hombro. '
            'Ejecución: gira suavemente el pecho alejándolo de la pared hasta notar una apertura cómoda en la parte anterior del hombro y pecho. '
            'Ritmo y respiración: sostén 20 a 30 segundos respirando profundo y luego cambia de lado. '
            'Precaución postural: evita girar de golpe o sentir hormigueo hacia los dedos de la mano.'
        ),
        'zona_corporal': 'Pecho',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Traumatología', 'Rehabilitación General', 'Cardiorrespiratorio'],
    },
    {
        'nombre': 'Empuje Escapular Acostado (Protracción Supina)',
        'descripcion': (
            'Posición inicial: acostado boca arriba con rodillas dobladas y ambos brazos estirados apuntando directo hacia el techo. '
            'Ejecución: empuja las manos hacia el techo despegando suavemente los omóplatos del suelo sin doblar los codos y vuelve a apoyarlos. '
            'Ritmo y respiración: exhala en 2 segundos al empujar arriba e inhala en 3 segundos al bajar controlado. '
            'Precaución postural: mantén la cabeza apoyada en la colchoneta y el cuello totalmente relajado.'
        ),
        'zona_corporal': 'Pecho',
        'dificultad': 'Intermedio',
        'video': '',
        'areas': ['Post-Operatorio', 'Traumatología', 'Rehabilitación General'],
    },

    # =========================================================================
    # 5. ESPALDA (12)
    # =========================================================================
    {
        'nombre': 'Retracción Escapular en Sedente (W-Squeeze)',
        'descripcion': (
            'Posición inicial: sentado con espalda erguida, brazos flexionados a los costados formando una letra "W" '
            'con las palmas mirando hacia adelante. '
            'Ejecución: junta suavemente los omóplatos hacia la columna y hacia abajo como intentando guardarlos '
            'en los bolsillos traseros del pantalón. '
            'Ritmo y respiración: exhala al juntar las escápulas, sostén 5 segundos y relaja lentamente al inhalar. '
            'Precaución postural: evita sacar las costillas inferiores hacia adelante o tensionar el cuello.'
        ),
        'zona_corporal': 'Espalda',
        'dificultad': 'Básico',
        'video': 'videos_ejercicios/retraccion_escapular_sedente.mp4',
        'areas': ['Rehabilitación General', 'Cardiorrespiratorio', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Movilización Segmentaria Gato-Camello (Cat-Cow)',
        'descripcion': (
            'Posición inicial: en cuatro apoyos (cuadrupedia) con manos alineadas bajo los hombros y rodillas bajo las caderas. '
            'Ejecución: redondea lentamente toda la espalda hacia el techo llevando el mentón al pecho (camello), '
            'y luego invierte el movimiento descendiendo el abdomen y abriendo el pecho hacia el frente (gato). '
            'Ritmo y respiración: exhala al redondear la espalda hacia arriba e inhala al extender suavemente. '
            'Precaución postural: realiza la transición vértebra por vértebra sin forzar los extremos del rango lumbar.'
        ),
        'zona_corporal': 'Espalda',
        'dificultad': 'Básico',
        'video': 'videos_ejercicios/movilizacion_toracica_gato_camello.mp4',
        'areas': ['Rehabilitación General', 'Neurorehabilitación', 'Cardiorrespiratorio'],
    },
    {
        'nombre': 'Remo Sentado con Banda Elástica',
        'descripcion': (
            'Posición inicial: sentado con piernas extendidas o levemente flexionadas, pasa una banda elástica '
            'alrededor de la planta de ambos pies y sujeta los extremos con brazos extendidos. '
            'Ejecución: tracciona los codos hacia atrás pegados al tronco juntando las escápulas al final del recorrido '
            'y retorna hacia adelante frenando la tensión de la banda. '
            'Ritmo y respiración: exhala al traccionar en 2 segundos e inhala al extender los brazos en 3 segundos. '
            'Precaución postural: mantén el tronco vertical sin inclinarte hacia atrás para impulsar el movimiento.'
        ),
        'zona_corporal': 'Espalda',
        'dificultad': 'Intermedio',
        'video': 'videos_ejercicios/remo_sentado_banda_elastica.mp4',
        'areas': ['Inmunología / VIH-SIDA', 'Traumatología', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Extensión Torácica en Decúbito Prono (Prone Cobra)',
        'descripcion': (
            'Posición inicial: acostado boca abajo con la frente apoyada sobre una toalla doblada y los brazos '
            'extendidos a los costados con las palmas mirando hacia el suelo. '
            'Ejecución: despega suavemente el pecho y los brazos unos centímetros del suelo mientras rotas las palmas '
            'hacia afuera y juntas las escápulas, manteniendo la mirada hacia la colchoneta. '
            'Ritmo y respiración: inhala al elevar el tórax, sostén 4 segundos respirando corto y exhala al descender. '
            'Precaución postural: mantén los glúteos levemente activos y no extiendas el cuello mirando hacia el frente.'
        ),
        'zona_corporal': 'Espalda',
        'dificultad': 'Avanzado',
        'video': 'videos_ejercicios/extension_toracica_prone_cobra.mp4',
        'areas': ['Traumatología', 'Rehabilitación General', 'Neurorehabilitación'],
    },
    {
        'nombre': 'Postura del Niño (Descarga Lumbar y Dorsal)',
        'descripcion': (
            'Posición inicial: arrodillado sobre una colchoneta o alfombra con las manos apoyadas adelante. '
            'Ejecución: lleva suavemente los glúteos hacia los talones mientras estiras los brazos hacia adelante apoyando la frente. '
            'Ritmo y respiración: mantén 30 segundos respirando profundo hacia la espalda baja. '
            'Precaución postural: si molestan las rodillas, coloca un cojín entre los muslos y las pantorrillas.'
        ),
        'zona_corporal': 'Espalda',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Rehabilitación General', 'Traumatología', 'Cardiorrespiratorio'],
    },
    {
        'nombre': 'Extensión Lumbar Suave en Esfinge',
        'descripcion': (
            'Posición inicial: acostado boca abajo con los antebrazos apoyados en la colchoneta y codos bajo los hombros. '
            'Ejecución: eleva suavemente el pecho apoyándote en los antebrazos mientras mantienes la pelvis relajada en el suelo. '
            'Ritmo y respiración: sostén 15 a 20 segundos respirando tranquilo y baja despacio. '
            'Precaución postural: suspende el ejercicio si aparece dolor que baja hacia el glúteo o la pierna.'
        ),
        'zona_corporal': 'Espalda',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Traumatología', 'Rehabilitación General'],
    },
    {
        'nombre': 'Elevación Alterna de Brazos Boca Abajo',
        'descripcion': (
            'Posición inicial: acostado boca abajo con una toalla doblada bajo la frente y brazos estirados adelante. '
            'Ejecución: levanta ligeramente un brazo del suelo manteniendo el pulgar hacia arriba, baja y alterna. '
            'Ritmo y respiración: sube en 2 segundos exhalando, mantén 2 segundos y baja controlado. '
            'Precaución postural: no levantes la cabeza ni tenses la zona lumbar al elevar el brazo.'
        ),
        'zona_corporal': 'Espalda',
        'dificultad': 'Intermedio',
        'video': '',
        'areas': ['Traumatología', 'Rehabilitación General'],
    },
    {
        'nombre': 'Separación de Banda frente al Pecho (Band Pull-Apart)',
        'descripcion': (
            'Posición inicial: de pie o sentado sujetando una banda elástica al frente a la altura de los hombros con codos casi rectos. '
            'Ejecución: separa ambas manos hacia los costados acercando la banda al pecho mientras juntas los omóplatos. '
            'Ritmo y respiración: abre en 2 segundos exhalando, pausa 1 segundo y cierra lento en 3 segundos. '
            'Precaución postural: mantén los hombros bajos y evita arquear la espalda al abrir los brazos.'
        ),
        'zona_corporal': 'Espalda',
        'dificultad': 'Intermedio',
        'video': '',
        'areas': ['Rehabilitación General', 'Traumatología', 'Inmunología / VIH-SIDA'],
    },
    {
        'nombre': 'Extensión Torácica Sentado sobre Respaldo',
        'descripcion': (
            'Posición inicial: sentado en una silla de respaldo medio con las manos apoyadas suavemente detrás de la cabeza. '
            'Ejecución: inclina suavemente la parte alta de la espalda hacia atrás abriendo el pecho sobre el borde del respaldo. '
            'Ritmo y respiración: inhala al abrir el pecho, sostén 4 segundos y regresa al centro exhalando. '
            'Precaución postural: sujeta bien la cabeza con tus manos para evitar forzar el cuello.'
        ),
        'zona_corporal': 'Espalda',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Cardiorrespiratorio', 'Rehabilitación General', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Enhebrar la Aguja (Rotación Dorsal en Cuadrupedia)',
        'descripcion': (
            'Posición inicial: en cuatro apoyos sobre una colchoneta con manos bajo los hombros y rodillas bajo las caderas. '
            'Ejecución: pasa el brazo derecho por debajo del tronco deslizando el dorso de la mano por el suelo hasta rotar la espalda alta, y vuelve. '
            'Ritmo y respiración: exhala al deslizar y rotar en 3 segundos, sostén 3 segundos e inhala al regresar. '
            'Precaución postural: mantén las caderas estables sobre las rodillas sin caer hacia los costados.'
        ),
        'zona_corporal': 'Espalda',
        'dificultad': 'Intermedio',
        'video': '',
        'areas': ['Traumatología', 'Rehabilitación General', 'Cardiorrespiratorio'],
    },
    {
        'nombre': 'Remo Unilateral de Pie con Banda Elástica',
        'descripcion': (
            'Posición inicial: de pie con un paso adelante, sujetando con una mano una banda anclada al frente a la altura del abdomen. '
            'Ejecución: tira del codo hacia atrás pegado al costado manteniendo el tronco firme sin rotar y regresa despacio. '
            'Ritmo y respiración: tira en 2 segundos exhalando y devuelve controlado en 3 segundos. '
            'Precaución postural: activa suavemente el abdomen para evitar girar los hombros al jalar.'
        ),
        'zona_corporal': 'Espalda',
        'dificultad': 'Intermedio',
        'video': '',
        'areas': ['Traumatología', 'Inmunología / VIH-SIDA', 'Rehabilitación General'],
    },
    {
        'nombre': 'Estiramiento Lateral de Dorsal Sentado',
        'descripcion': (
            'Posición inicial: sentado derecho en una silla con los pies firmes en el piso y una mano apoyada en el asiento. '
            'Ejecución: levanta el otro brazo sobre la cabeza e inclina suavemente el tronco hacia el costado hasta sentir estiramiento en el lateral de la espalda. '
            'Ritmo y respiración: sostén 20 segundos respirando profundo hacia las costillas abiertas y cambia de lado. '
            'Precaución postural: evita despegar el glúteo de la silla o inclinar el pecho hacia adelante.'
        ),
        'zona_corporal': 'Espalda',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Cardiorrespiratorio', 'Rehabilitación General', 'Adulto Mayor / Geriatría'],
    },

    # =========================================================================
    # 6. CORE / LUMBAR (12 - incluyendo Bird Dog)
    # =========================================================================
    {
        'nombre': 'Basculación Pélvica Posterior en Supino',
        'descripcion': (
            'Posición inicial: acostado boca arriba con rodillas flexionadas y plantas de los pies apoyadas al ancho de caderas. '
            'Ejecución: contrae suavemente el abdomen profundo y los glúteos para aplanar la curvatura lumbar contra '
            'la colchoneta (retroversión pélvica) y luego regresa a la posición neutra. '
            'Ritmo y respiración: exhala mientras aplana la zona lumbar en 3 segundos, sostén 3 segundos e inhala al soltar. '
            'Precaución postural: evita empujar con los talones para despegar los glúteos del suelo.'
        ),
        'zona_corporal': 'Core / Lumbar',
        'dificultad': 'Básico',
        'video': 'videos_ejercicios/basculacion_pelvica_supino.mp4',
        'areas': ['Rehabilitación General', 'Post-Operatorio', 'Traumatología'],
    },
    {
        'nombre': 'Bicho Muerto (Dead Bug) Controlado',
        'descripcion': (
            'Posición inicial: acostado boca arriba con brazos extendidos hacia el techo y caderas y rodillas flexionadas a 90 grados. '
            'Ejecución: extiende simultáneamente el brazo derecho hacia atrás y la pierna izquierda hacia adelante sin que '
            'toquen el suelo, manteniendo la zona lumbar estable; regresa al centro y alterna de lado. '
            'Ritmo y respiración: exhala lentamente durante toda la extensión (3 segundos) e inhala al volver al centro. '
            'Precaución postural: si la zona lumbar se arquea despegándose del suelo, reduce la amplitud de descenso de la pierna.'
        ),
        'zona_corporal': 'Core / Lumbar',
        'dificultad': 'Intermedio',
        'video': 'videos_ejercicios/bicho_muerto_dead_bug.mp4',
        'areas': ['Neurorehabilitación', 'Traumatología', 'Rehabilitación General'],
    },
    {
        'nombre': 'Plancha Lateral Modificada sobre Rodillas',
        'descripcion': (
            'Posición inicial: acostado de lado apoyado sobre el antebrazo (codo bajo el hombro) y con ambas rodillas '
            'flexionadas a 90 grados alineadas con el tronco. '
            'Ejecución: eleva la pelvis del suelo formando una línea recta desde la cabeza hasta las rodillas y mantén '
            'la estabilidad lateral del tronco sin rotar. '
            'Ritmo y respiración: sostén de 15 a 25 segundos con respiración diafragmática continua y cambia de lado. '
            'Precaución postural: empuja activamente el suelo con el antebrazo para evitar que el hombro colapse.'
        ),
        'zona_corporal': 'Core / Lumbar',
        'dificultad': 'Intermedio',
        'video': 'videos_ejercicios/plancha_lateral_rodillas.mp4',
        'areas': ['Traumatología', 'Rehabilitación General', 'Inmunología / VIH-SIDA'],
    },
    {
        'nombre': 'Disociación Lumbopélvica en Sedestación sobre Balón',
        'descripcion': (
            'Posición inicial: sentado en el centro de un balón terapéutico (fitball) con pies separados al ancho de hombros '
            'y rodillas a 90 grados. '
            'Ejecución: realiza movimientos lentos de anteversión y retroversión pélvica, seguidos de inclinaciones laterales '
            'de la pelvis manteniendo la parte superior del tronco estable. '
            'Ritmo y respiración: 3 segundos por fase de movimiento acompañando con respiración fluida y continua. '
            'Precaución postural: mantén ambos pies firmes en el suelo y evita compensar el equilibrio con los hombros.'
        ),
        'zona_corporal': 'Core / Lumbar',
        'dificultad': 'Avanzado',
        'video': 'videos_ejercicios/disociacion_lumbopelvica_balon.mp4',
        'areas': ['Neurorehabilitación', 'Rehabilitación General'],
    },
    {
        'nombre': 'Activación de Abdomen Profundo con Respiración',
        'descripcion': (
            'Posición inicial: acostado boca arriba con rodillas dobladas y manos apoyadas a los lados del abdomen bajo. '
            'Ejecución: al botar el aire, mete suavemente el ombligo hacia adentro como si abrocharas un cinturón ligero. '
            'Ritmo y respiración: mantén la tensión suave 6 segundos sin dejar de respirar y suelta. '
            'Precaución postural: no hundas el pecho ni tenses el cuello para activar el abdomen.'
        ),
        'zona_corporal': 'Core / Lumbar',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Post-Operatorio', 'Cardiorrespiratorio', 'Rehabilitación General', 'Inmunología / VIH-SIDA'],
    },
    {
        'nombre': 'Plancha Inclinada en Mesa o Pared',
        'descripcion': (
            'Posición inicial: de pie con las manos o antebrazos apoyados en una mesa firme y pies atrás formando una línea recta. '
            'Ejecución: activa suavemente abdomen y glúteos manteniendo el cuerpo alineado sin moverte. '
            'Ritmo y respiración: sostén 15 a 20 segundos respirando fluido y continuo. '
            'Precaución postural: evita que la cadera se caiga hacia la mesa o subir demasiado los glúteos.'
        ),
        'zona_corporal': 'Core / Lumbar',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Rehabilitación General', 'Inmunología / VIH-SIDA', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Rodillas al Pecho Alternas (Descarga Lumbar)',
        'descripcion': (
            'Posición inicial: acostado boca arriba con ambas piernas dobladas y pies apoyados en la colchoneta. '
            'Ejecución: lleva una rodilla hacia el pecho abrazándola suavemente por detrás del muslo y luego cambia de pierna. '
            'Ritmo y respiración: sostén 15 a 20 segundos exhalando suave para relajar la espalda baja. '
            'Precaución postural: mantén la cabeza y los hombros apoyados; no tires directamente de la rótula.'
        ),
        'zona_corporal': 'Core / Lumbar',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Traumatología', 'Rehabilitación General', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Rotación de Tronco Sentado con Bastón',
        'descripcion': (
            'Posición inicial: sentado firme en una silla sin brazos sosteniendo un bastón cruzado sobre el pecho. '
            'Ejecución: gira suavemente el torso hacia la derecha manteniendo la cadera fija, pasa por el centro y gira a la izquierda. '
            'Ritmo y respiración: exhala al girar en 3 segundos e inhala al volver al centro. '
            'Precaución postural: gira en bloque sin forzar el cuello ni despegar los pies del piso.'
        ),
        'zona_corporal': 'Core / Lumbar',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Adulto Mayor / Geriatría', 'Cardiorrespiratorio', 'Neurorehabilitación'],
    },
    {
        'nombre': 'Rotación Lumbar Suave Acostado (Parabrisas)',
        'descripcion': (
            'Posición inicial: acostado boca arriba con rodillas dobladas juntas y brazos abiertos a los costados para estabilidad. '
            'Ejecución: deja caer suavemente ambas rodillas juntas hacia un lado en un rango cómodo, vuelve al centro y cambia al otro lado. '
            'Ritmo y respiración: exhala al girar en 3 segundos, sostén 2 segundos e inhala al regresar al centro. '
            'Precaución postural: mantén ambos hombros apoyados en el suelo y evita forzar si aparece molestia lumbar.'
        ),
        'zona_corporal': 'Core / Lumbar',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Rehabilitación General', 'Traumatología', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Press Pallof Isométrico con Banda Elástica',
        'descripcion': (
            'Posición inicial: de pie de lado a una banda anclada a la altura del pecho, sujetándola con ambas manos pegadas al esternón. '
            'Ejecución: empuja las manos rectas hacia adelante estirando los codos y resiste sin dejar que la banda te gire el tronco. '
            'Ritmo y respiración: sostén 6 a 10 segundos al frente respirando continuo y vuelve al pecho. '
            'Precaución postural: mantén rodillas destrabadas, glúteos firmes y hombros alineados al frente.'
        ),
        'zona_corporal': 'Core / Lumbar',
        'dificultad': 'Intermedio',
        'video': '',
        'areas': ['Traumatología', 'Neurorehabilitación', 'Rehabilitación General'],
    },
    {
        'nombre': 'Marcha Acostado con Control Lumbar (Heel Taps)',
        'descripcion': (
            'Posición inicial: acostado boca arriba con las rodillas dobladas y los pies apoyados, abdomen suavemente activo. '
            'Ejecución: levanta un pie unos centímetros del suelo doblando la cadera sin que se mueva la espalda baja, apoya y alterna. '
            'Ritmo y respiración: exhala al elevar la pierna en 2 segundos e inhala al apoyar con control. '
            'Precaución postural: mantén las manos sobre la cintura pélvica para comprobar que no se balancee.'
        ),
        'zona_corporal': 'Core / Lumbar',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Post-Operatorio', 'Traumatología', 'Neurorehabilitación'],
    },

    # =========================================================================
    # 7. CADERA / GLÚTEOS (12 - incluyendo Clamshell)
    # =========================================================================
    {
        'nombre': 'Puente Glúteo Supino (Glute Bridge)',
        'descripcion': (
            'Posición inicial: acostado boca arriba con rodillas flexionadas, pies apoyados al ancho de caderas y brazos '
            'a los costados con palmas hacia el suelo. '
            'Ejecución: presiona los talones contra la superficie y contrae los glúteos para elevar la pelvis hasta '
            'alinear rodillas, caderas y hombros; desciende vértebra por vértebra. '
            'Ritmo y respiración: exhala al subir en 2 segundos, sostén 2 segundos arriba e inhala al bajar en 3 segundos. '
            'Precaución postural: evita hiperextender la espalda baja empujando con el abdomen en lugar de los glúteos.'
        ),
        'zona_corporal': 'Cadera / Glúteos',
        'dificultad': 'Básico',
        'video': 'videos_ejercicios/puente_gluteo_supino.mp4',
        'areas': ['Rehabilitación General', 'Traumatología', 'Post-Operatorio', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Abducción de Cadera en Bipedestación con Apoyo',
        'descripcion': (
            'Posición inicial: de pie detrás de una silla firme o mesón, sujetando el respaldo suavemente con ambas manos. '
            'Ejecución: manteniendo la rodilla extendida y el pie apuntando hacia adelante, separa una pierna lateralmente '
            'unos 30 a 40 grados sin inclinar el tronco y regresa con control. '
            'Ritmo y respiración: exhala al abrir la pierna en 2 segundos e inhala al regresar en 3 segundos. '
            'Precaución postural: no inclines el torso hacia el lado contrario ni gires la punta del pie hacia afuera.'
        ),
        'zona_corporal': 'Cadera / Glúteos',
        'dificultad': 'Básico',
        'video': 'videos_ejercicios/abduccion_cadera_bipedestacion.mp4',
        'areas': ['Adulto Mayor / Geriatría', 'Post-Operatorio', 'Inmunología / VIH-SIDA'],
    },
    {
        'nombre': 'Desplazamiento Lateral con Banda (Monster Walk)',
        'descripcion': (
            'Posición inicial: de pie con una banda elástica circular alrededor de los muslos (sobre las rodillas) '
            'y en ligera semiflexión de cadera y rodillas (mini-sentadilla). '
            'Ejecución: da un paso lateral controlado manteniendo la tensión constante de la banda y acompaña con el otro pie '
            'sin juntarlos completamente; completa la serie hacia ambos lados. '
            'Ritmo y respiración: pasos lentos de 2 segundos cada uno manteniendo respiración rítmica constante. '
            'Precaución postural: evita que las rodillas colapsen hacia adentro (valgo) durante cada paso.'
        ),
        'zona_corporal': 'Cadera / Glúteos',
        'dificultad': 'Intermedio',
        'video': 'videos_ejercicios/desplazamiento_lateral_monster_walk.mp4',
        'areas': ['Traumatología', 'Neurorehabilitación', 'Rehabilitación General'],
    },
    {
        'nombre': 'Puente Glúteo Unilateral (Single-Leg Glute Bridge)',
        'descripcion': (
            'Posición inicial: acostado boca arriba con una pierna flexionada con el pie apoyado y la otra pierna '
            'extendida en el aire alineada con el muslo contrario. '
            'Ejecución: empuja con el talón de la pierna de apoyo elevando la pelvis de forma simétrica hasta alinear '
            'el tronco y desciende lentamente sin dejar caer un lado de la cadera. '
            'Ritmo y respiración: exhala al elevar en 2 segundos, pausa 1 segundo arriba e inhala al descender en 3 segundos. '
            'Precaución postural: mantén ambas crestas ilíacas niveladas evitando que la pelvis rote hacia la pierna libre.'
        ),
        'zona_corporal': 'Cadera / Glúteos',
        'dificultad': 'Avanzado',
        'video': 'videos_ejercicios/puente_gluteo_unilateral.mp4',
        'areas': ['Traumatología', 'Neurorehabilitación'],
    },
    {
        'nombre': 'Extensión de Cadera de Pie con Apoyo',
        'descripcion': (
            'Posición inicial: de pie detrás del respaldo de una silla firme, sujetándote con ambas manos. '
            'Ejecución: lleva una pierna estirada suavemente hacia atrás apretando el glúteo sin inclinar el torso. '
            'Ritmo y respiración: 2 segundos atrás exhalando, 1 segundo de pausa y regreso controlado. '
            'Precaución postural: evita doblar el cuerpo hacia adelante para ganar recorrido.'
        ),
        'zona_corporal': 'Cadera / Glúteos',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Adulto Mayor / Geriatría', 'Post-Operatorio', 'Neurorehabilitación'],
    },
    {
        'nombre': 'Marcha en el Lugar con Apoyo en Silla',
        'descripcion': (
            'Posición inicial: de pie al costado de una silla o mesa firme apoyando una mano para equilibrio. '
            'Ejecución: levanta una rodilla hacia adelante a una altura cómoda, apoya el pie y alterna con la otra pierna. '
            'Ritmo y respiración: mantén un ritmo constante y controlado respirando de forma rítmica. '
            'Precaución postural: mira al frente y evita inclinarte hacia los costados en cada paso.'
        ),
        'zona_corporal': 'Cadera / Glúteos',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Cardiorrespiratorio', 'Adulto Mayor / Geriatría', 'Inmunología / VIH-SIDA', 'Neurorehabilitación'],
    },
    {
        'nombre': 'Estiramiento de Glúteo y Piriforme Sentado',
        'descripcion': (
            'Posición inicial: sentado derecho en una silla con el tobillo derecho cruzado sobre la rodilla izquierda. '
            'Ejecución: inclina ligeramente el torso hacia adelante manteniendo la espalda recta hasta sentir estiramiento en el glúteo. '
            'Ritmo y respiración: sostén 20 a 30 segundos respirando suave y cambia de pierna. '
            'Precaución postural: no encorves la espalda ni empujes con fuerza la rodilla hacia abajo.'
        ),
        'zona_corporal': 'Cadera / Glúteos',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Traumatología', 'Rehabilitación General', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Patada de Glúteo en Cuadrupedia',
        'descripcion': (
            'Posición inicial: en cuatro apoyos sobre una colchoneta con espalda recta y abdomen firme. '
            'Ejecución: empuja el talón derecho hacia atrás y ligeramente arriba manteniendo la rodilla doblada a 90 grados. '
            'Ritmo y respiración: sube en 2 segundos exhalando y baja controlado en 3 segundos. '
            'Precaución postural: no arquees la espalda baja al subir la pierna; el movimiento es solo de cadera.'
        ),
        'zona_corporal': 'Cadera / Glúteos',
        'dificultad': 'Intermedio',
        'video': '',
        'areas': ['Traumatología', 'Rehabilitación General'],
    },
    {
        'nombre': 'Estiramiento de Flexores de Cadera (Postura Caballero)',
        'descripcion': (
            'Posición inicial: con una rodilla apoyada sobre un cojín en el suelo y el otro pie apoyado adelante formando ángulos de 90 grados. '
            'Ejecución: aprieta suavemente el glúteo de la pierna trasera y desplaza un poco la cadera hacia adelante hasta sentir estiramiento en la ingle. '
            'Ritmo y respiración: mantén 20 a 30 segundos respirando tranquilo y cambia de lado. '
            'Precaución postural: mantén el torso erguido sin arquear la cintura y apóyate en una silla si necesitas equilibrio.'
        ),
        'zona_corporal': 'Cadera / Glúteos',
        'dificultad': 'Intermedio',
        'video': '',
        'areas': ['Traumatología', 'Rehabilitación General'],
    },
    {
        'nombre': 'Presión Isométrica de Cojín entre Rodillas (Aductores)',
        'descripcion': (
            'Posición inicial: acostado boca arriba o sentado con rodillas dobladas y un cojín firme entre ambos muslos. '
            'Ejecución: aprieta suavemente el cojín juntando las rodillas hacia el centro para activar la cara interna de los muslos. '
            'Ritmo y respiración: sostén 6 segundos exhalando suave y descansa 5 segundos. '
            'Precaución postural: mantén la espalda relajada y usa una fuerza cómoda que no produzca dolor inguinal.'
        ),
        'zona_corporal': 'Cadera / Glúteos',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Post-Operatorio', 'Traumatología', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Bisagra de Cadera de Pie (Hip Hinge Controlado)',
        'descripcion': (
            'Posición inicial: de pie con pies al ancho de las caderas, rodillas levemente destrabadas y manos sobre los muslos. '
            'Ejecución: empuja los glúteos hacia atrás inclinando el torso recto hacia adelante hasta sentir tensión suave atrás de los muslos, y vuelve a erguirte. '
            'Ritmo y respiración: baja en 3 segundos inhalando y sube apretando glúteos en 2 segundos exhalando. '
            'Precaución postural: mantén la espalda recta en todo momento evitando redondear la zona lumbar.'
        ),
        'zona_corporal': 'Cadera / Glúteos',
        'dificultad': 'Intermedio',
        'video': '',
        'areas': ['Rehabilitación General', 'Traumatología', 'Inmunología / VIH-SIDA'],
    },

    # =========================================================================
    # 8. PIERNAS / RODILLA (13)
    # =========================================================================
    {
        'nombre': 'Activación Isométrica de Cuádriceps (Quad Sets)',
        'descripcion': (
            'Posición inicial: sentado o acostado con las piernas extendidas y una toalla enrollada pequeña bajo la rodilla afectada. '
            'Ejecución: contrae firmemente el muslo anterior presionando la parte posterior de la rodilla contra la toalla '
            'mientras llevas los dedos del pie hacia ti. '
            'Ritmo y respiración: mantén la contracción isométrica durante 6 segundos exhalando lento y relaja 4 segundos. '
            'Precaución postural: mantén el talón en contacto con la superficie y la espalda apoyada sin tensión.'
        ),
        'zona_corporal': 'Piernas / Rodilla',
        'dificultad': 'Básico',
        'video': 'videos_ejercicios/isometrico_cuadriceps_quad_sets.mp4',
        'areas': ['Post-Operatorio', 'Traumatología', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Deslizamiento de Talón en Supino (Heel Slides)',
        'descripcion': (
            'Posición inicial: acostado boca arriba con ambas piernas extendidas sobre una superficie lisa (puedes usar un calcetín). '
            'Ejecución: desliza lentamente el talón hacia los glúteos flexionando la rodilla y la cadera hasta alcanzar '
            'una flexión cómoda sin dolor agudo, y desliza de regreso a la extensión. '
            'Ritmo y respiración: inhala al deslizar en flexión (3 segundos), sostén 2 segundos y exhala al extender (3 segundos). '
            'Precaución postural: mantén la pelvis apoyada en el suelo y la rodilla alineada con el segundo dedo del pie.'
        ),
        'zona_corporal': 'Piernas / Rodilla',
        'dificultad': 'Básico',
        'video': 'videos_ejercicios/deslizamiento_talon_heel_slides.mp4',
        'areas': ['Post-Operatorio', 'Traumatología', 'Rehabilitación General'],
    },
    {
        'nombre': 'Transferencia Sedente a Bípedo (Sit-to-Stand)',
        'descripcion': (
            'Posición inicial: sentado en el borde anterior de una silla estable con pies separados al ancho de hombros '
            'y ligeramente retrasados bajo las rodillas. '
            'Ejecución: inclina el tronco levemente hacia adelante, empuja con ambos pies hasta ponerte completamente de pie '
            'y vuelve a sentarte despacio controlando el descenso sin dejarte caer. '
            'Ritmo y respiración: exhala al ponerte de pie en 2 segundos e inhala al descender hacia la silla en 3 segundos. '
            'Precaución postural: mantén las rodillas separadas alineadas con los pies evitando que se junten al levantarte.'
        ),
        'zona_corporal': 'Piernas / Rodilla',
        'dificultad': 'Intermedio',
        'video': 'videos_ejercicios/transferencia_sedente_bipedo.mp4',
        'areas': ['Adulto Mayor / Geriatría', 'Inmunología / VIH-SIDA', 'Cardiorrespiratorio', 'Neurorehabilitación'],
    },
    {
        'nombre': 'Sentadilla Isométrica en Pared (Wall Sit)',
        'descripcion': (
            'Posición inicial: de pie con la espalda y la cabeza apoyadas contra una pared lisa y pies adelantados unos 50 cm. '
            'Ejecución: desliza la espalda hacia abajo flexionando caderas y rodillas hasta alcanzar entre 45 y 75 grados '
            'de flexión, manteniendo las tibias verticales y los muslos activos. '
            'Ritmo y respiración: sostén la posición de 20 a 40 segundos manteniendo una respiración nasal lenta y profunda. '
            'Precaución postural: asegúrate de que las rodillas queden directamente sobre los tobillos sin sobrepasar los dedos.'
        ),
        'zona_corporal': 'Piernas / Rodilla',
        'dificultad': 'Avanzado',
        'video': 'videos_ejercicios/sentadilla_isometrica_pared.mp4',
        'areas': ['Traumatología', 'Inmunología / VIH-SIDA', 'Rehabilitación General'],
    },
    {
        'nombre': 'Extensión Terminal de Rodilla Acostado (Arco Corto)',
        'descripcion': (
            'Posición inicial: acostado boca arriba con un cojín firme o toalla gruesa debajo de la rodilla. '
            'Ejecución: levanta el talón estirando por completo la rodilla sin despegar el muslo del cojín. '
            'Ritmo y respiración: sube en 2 segundos exhalando, mantén 3 segundos estirada y baja lento. '
            'Precaución postural: enfócate en estirar la rodilla al máximo sin girar la pierna hacia afuera.'
        ),
        'zona_corporal': 'Piernas / Rodilla',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Post-Operatorio', 'Traumatología', 'Rehabilitación General'],
    },
    {
        'nombre': 'Elevación de Pierna Recta Acostado (SLR)',
        'descripcion': (
            'Posición inicial: acostado boca arriba con una rodilla doblada con el pie apoyado y la pierna a trabajar estirada. '
            'Ejecución: tensa el muslo y eleva la pierna estirada hasta la altura de la otra rodilla, luego baja lento. '
            'Ritmo y respiración: sube en 2 segundos exhalando y baja controlado en 3 segundos. '
            'Precaución postural: mantén la rodilla completamente estirada y la espalda baja firme en el suelo.'
        ),
        'zona_corporal': 'Piernas / Rodilla',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Post-Operatorio', 'Traumatología', 'Rehabilitación General'],
    },
    {
        'nombre': 'Extensión Activa de Rodilla Sentado',
        'descripcion': (
            'Posición inicial: sentado con la espalda bien apoyada en el respaldo de una silla y ambos pies en el piso. '
            'Ejecución: estira lentamente una pierna hacia adelante hasta poner la rodilla recta y vuelve a bajar. '
            'Ritmo y respiración: sube en 2 segundos exhalando, sostén 3 segundos arriba y baja en 3 segundos. '
            'Precaución postural: no te inclines hacia atrás ni levantes el muslo fuera del asiento.'
        ),
        'zona_corporal': 'Piernas / Rodilla',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Adulto Mayor / Geriatría', 'Post-Operatorio', 'Traumatología', 'Inmunología / VIH-SIDA'],
    },
    {
        'nombre': 'Flexión Activa de Rodilla Sentado con Deslizamiento',
        'descripcion': (
            'Posición inicial: sentado en una silla firme con el pie apoyado sobre un paño deslizante o calcetín. '
            'Ejecución: desliza el pie hacia atrás por debajo de la silla doblando la rodilla lo más que puedas sin dolor. '
            'Ritmo y respiración: mantén 5 segundos en la máxima flexión cómoda y vuelve adelante despacio. '
            'Precaución postural: evita levantar el glúteo de la silla para forzar más ángulo.'
        ),
        'zona_corporal': 'Piernas / Rodilla',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Post-Operatorio', 'Traumatología', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Flexión de Rodilla de Pie con Apoyo',
        'descripcion': (
            'Posición inicial: de pie sujetándote del respaldo de una silla firme con las rodillas juntas. '
            'Ejecución: dobla una rodilla llevando el talón suavemente hacia el glúteo y luego baja con control. '
            'Ritmo y respiración: sube en 2 segundos exhalando y baja en 3 segundos. '
            'Precaución postural: mantén ambos muslos paralelos sin adelantar la rodilla que se mueve.'
        ),
        'zona_corporal': 'Piernas / Rodilla',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Traumatología', 'Rehabilitación General', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Estocada Estática Corta con Apoyo',
        'descripcion': (
            'Posición inicial: de pie dando un paso corto adelante, apoyando una mano en el respaldo de una silla firme. '
            'Ejecución: dobla suavemente ambas rodillas bajando unos centímetros en vertical y vuelve a subir. '
            'Ritmo y respiración: baja en 2 segundos inhalando y sube en 2 segundos exhalando. '
            'Precaución postural: mantén el torso erguido y el peso repartido en el pie delantero.'
        ),
        'zona_corporal': 'Piernas / Rodilla',
        'dificultad': 'Intermedio',
        'video': '',
        'areas': ['Traumatología', 'Rehabilitación General', 'Neurorehabilitación'],
    },
    {
        'nombre': 'Estiramiento Suave de Isquiotibiales Sentado',
        'descripcion': (
            'Posición inicial: sentado en el borde de una silla firme con una pierna estirada adelante y el talón apoyado. '
            'Ejecución: inclina el pecho hacia adelante con la espalda recta hasta sentir tensión suave detrás del muslo. '
            'Ritmo y respiración: mantén 20 a 30 segundos respirando pausado y cambia de pierna. '
            'Precaución postural: evita doblar la espalda baja como una C; inclínate desde la cadera.'
        ),
        'zona_corporal': 'Piernas / Rodilla',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Rehabilitación General', 'Traumatología', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Subida a Escalón Bajo (Step-Up Controlado)',
        'descripcion': (
            'Posición inicial: de pie frente a un escalón bajo y seguro, cerca de una baranda o pared. '
            'Ejecución: apoya todo el pie derecho sobre el escalón, sube extendiendo la pierna y baja despacio con control. '
            'Ritmo y respiración: sube en 2 segundos exhalando y baja en 3 segundos sin golpear el talón. '
            'Precaución postural: controla que la rodilla que sube se mantenga alineada sobre el pie.'
        ),
        'zona_corporal': 'Piernas / Rodilla',
        'dificultad': 'Intermedio',
        'video': '',
        'areas': ['Traumatología', 'Post-Operatorio', 'Cardiorrespiratorio', 'Inmunología / VIH-SIDA'],
    },
    {
        'nombre': 'Bajada Controlada desde Escalón (Step-Down)',
        'descripcion': (
            'Posición inicial: de pie sobre un escalón bajo y estable, cerca de un apoyo lateral, dejando un pie libre al borde. '
            'Ejecución: dobla lentamente la rodilla de apoyo hasta rozar el suelo con el talón libre y vuelve a subir sin impulsarte. '
            'Ritmo y respiración: baja controlado en 3 segundos inhalando y sube en 2 segundos exhalando. '
            'Precaución postural: evita que la rodilla de apoyo se venza hacia adentro o que caiga la cadera.'
        ),
        'zona_corporal': 'Piernas / Rodilla',
        'dificultad': 'Avanzado',
        'video': '',
        'areas': ['Traumatología', 'Post-Operatorio', 'Rehabilitación General'],
    },

    # =========================================================================
    # 9. TOBILLO / PIE (11 - incluyendo Abecedario de Tobillo)
    # =========================================================================
    {
        'nombre': 'Bombeo Tibiotarsiano (Ankle Pumps)',
        'descripcion': (
            'Posición inicial: acostado boca arriba o sentado con las piernas extendidas y los tobillos libres. '
            'Ejecución: lleva activamente la punta de ambos pies hacia las espinillas (dorsiflexión) y luego empújalas '
            'hacia adelante como presionando un pedal (flexión plantar) en todo el rango disponible. '
            'Ritmo y respiración: movimiento rítmico y continuo de 2 segundos por dirección mientras respiras pausadamente. '
            'Precaución postural: realiza el movimiento exclusivamente desde los tobillos manteniendo las rodillas relajadas.'
        ),
        'zona_corporal': 'Tobillo / Pie',
        'dificultad': 'Básico',
        'video': 'videos_ejercicios/bombeo_tibiotarsiano_ankle_pumps.mp4',
        'areas': ['Post-Operatorio', 'Cardiorrespiratorio', 'Adulto Mayor / Geriatría', 'Inmunología / VIH-SIDA'],
    },
    {
        'nombre': 'Elevación de Talones en Bipedestación (Heel Raises)',
        'descripcion': (
            'Posición inicial: de pie frente a una pared o respaldo de silla apoyando suavemente las yemas de los dedos '
            'para mantener el equilibrio, con los pies separados al ancho de caderas. '
            'Ejecución: eleva ambos talones del suelo subiendo sobre la base de los dedos y desciende con lentitud '
            'hasta apoyar los talones completamente. '
            'Ritmo y respiración: exhala al elevar en 2 segundos, pausa 1 segundo arriba e inhala al bajar en 3 segundos. '
            'Precaución postural: distribuye el peso de forma uniforme entre el dedo gordo y el quinto metatarsiano sin volcar el tobillo.'
        ),
        'zona_corporal': 'Tobillo / Pie',
        'dificultad': 'Intermedio',
        'video': 'videos_ejercicios/elevacion_talones_bipedestacion.mp4',
        'areas': ['Adulto Mayor / Geriatría', 'Traumatología', 'Inmunología / VIH-SIDA'],
    },
    {
        'nombre': 'Equilibrio Unipodal Progresivo (Apoyo Monopodal)',
        'descripcion': (
            'Posición inicial: de pie cerca de una pared o silla de seguridad con la mirada fija en un punto estable al frente. '
            'Ejecución: levanta un pie unos centímetros del suelo flexionando ligeramente la rodilla y mantén el equilibrio '
            'sobre la pierna de apoyo activando la musculatura intrínseca del pie y el glúteo medio. '
            'Ritmo y respiración: sostén de 15 a 30 segundos por pierna manteniendo una respiración tranquila y constante. '
            'Precaución postural: evita apoyar el pie elevado contra la pierna de soporte o inclinar el tronco lateralmente.'
        ),
        'zona_corporal': 'Tobillo / Pie',
        'dificultad': 'Intermedio',
        'video': 'videos_ejercicios/equilibrio_unipodal_progresivo.mp4',
        'areas': ['Neurorehabilitación', 'Adulto Mayor / Geriatría', 'Traumatología', 'Inmunología / VIH-SIDA'],
    },
    {
        'nombre': 'Marcha en Tándem (Talón-Punta)',
        'descripcion': (
            'Posición inicial: de pie junto a un pasillo o pared de referencia con postura erguida y mirada al frente. '
            'Ejecución: camina en línea recta colocando el talón del pie que avanza justo delante y en contacto con '
            'la punta de los dedos del pie trasero en cada paso. '
            'Ritmo y respiración: avanza lentamente dando 8 a 10 pasos controlados con pausa de 1 segundo por apoyo. '
            'Precaución postural: mantén los brazos relajados a los costados y la vista al horizonte (sin mirar el suelo).'
        ),
        'zona_corporal': 'Tobillo / Pie',
        'dificultad': 'Avanzado',
        'video': 'videos_ejercicios/marcha_tandem_talon_punta.mp4',
        'areas': ['Neurorehabilitación', 'Adulto Mayor / Geriatría', 'Inmunología / VIH-SIDA'],
    },
    {
        'nombre': 'Elevación de Puntas de Pie (Tibial Anterior)',
        'descripcion': (
            'Posición inicial: sentado con ambos pies apoyados en el piso o de pie con la espalda apoyada en la pared. '
            'Ejecución: levanta las puntas de los pies hacia arriba manteniendo los talones firmes en el suelo. '
            'Ritmo y respiración: sube en 2 segundos, mantén 2 segundos arriba y baja despacio. '
            'Precaución postural: controla la bajada para que las plantas no golpeen el suelo.'
        ),
        'zona_corporal': 'Tobillo / Pie',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Neurorehabilitación', 'Adulto Mayor / Geriatría', 'Traumatología'],
    },
    {
        'nombre': 'Inversión y Eversión Controlada de Tobillo',
        'descripcion': (
            'Posición inicial: sentado con la pierna estirada apoyada sobre un cojín dejando el tobillo libre. '
            'Ejecución: gira lentamente la planta del pie hacia adentro y luego suavemente hacia afuera. '
            'Ritmo y respiración: 2 segundos hacia cada lado con una pausa breve en el centro. '
            'Precaución postural: mantén la rodilla quieta; el giro debe ocurrir solo en el tobillo.'
        ),
        'zona_corporal': 'Tobillo / Pie',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Traumatología', 'Post-Operatorio', 'Rehabilitación General'],
    },
    {
        'nombre': 'Arrugar Toalla con los Dedos del Pie',
        'descripcion': (
            'Posición inicial: sentado descalzo con una toalla pequeña extendida en el piso bajo tu pie. '
            'Ejecución: intenta acercar la toalla hacia ti arrugándola usando solo los dedos del pie. '
            'Ritmo y respiración: trabaja de forma pausada durante 30 segundos respirando relajado. '
            'Precaución postural: mantén el talón apoyado en el suelo; si sientes calambre en la planta, detente y estira.'
        ),
        'zona_corporal': 'Tobillo / Pie',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Traumatología', 'Neurorehabilitación', 'Rehabilitación General'],
    },
    {
        'nombre': 'Estiramiento de Pantorrilla contra la Pared',
        'descripcion': (
            'Posición inicial: de pie frente a una pared con las palmas apoyadas, una pierna adelante y la otra estirada atrás. '
            'Ejecución: dobla la rodilla delantera acercándote a la pared sin despegar el talón de la pierna trasera. '
            'Ritmo y respiración: mantén 20 a 30 segundos respirando lento y luego cambia de lado. '
            'Precaución postural: asegúrate de que ambos pies apunten derecho hacia la pared.'
        ),
        'zona_corporal': 'Tobillo / Pie',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Traumatología', 'Rehabilitación General', 'Adulto Mayor / Geriatría'],
    },
    {
        'nombre': 'Movilidad de Tobillo contra Pared (Rodilla a Pared)',
        'descripcion': (
            'Posición inicial: de pie frente a una pared con un pie adelantado a unos 10 cm del zócalo y manos apoyadas. '
            'Ejecución: lleva lentamente la rodilla delantera hacia la pared intentando tocarla sin despegar el talón del piso y regresa. '
            'Ritmo y respiración: avanza en 2 segundos exhalando, sostén 2 segundos y vuelve despacio. '
            'Precaución postural: mantén la rodilla alineada sobre el segundo dedo del pie sin que se caiga hacia adentro.'
        ),
        'zona_corporal': 'Tobillo / Pie',
        'dificultad': 'Intermedio',
        'video': '',
        'areas': ['Traumatología', 'Post-Operatorio', 'Rehabilitación General'],
    },
    {
        'nombre': 'Liberación Plantar Suave con Pelota',
        'descripcion': (
            'Posición inicial: sentado en una silla con una pelota de tenis o masaje debajo de la planta del pie descalzo. '
            'Ejecución: haz rodar lentamente la pelota desde el talón hasta la base de los dedos aplicando una presión cómoda. '
            'Ritmo y respiración: desliza de forma continua durante 30 a 45 segundos respirando profundo. '
            'Precaución postural: evita presionar directo sobre zonas inflamadas o con dolor punzante.'
        ),
        'zona_corporal': 'Tobillo / Pie',
        'dificultad': 'Básico',
        'video': '',
        'areas': ['Rehabilitación General', 'Traumatología', 'Adulto Mayor / Geriatría'],
    },
]


class Command(BaseCommand):
    help = 'Pobla o actualiza las áreas clínicas y el catálogo de ejercicios terapéuticos en KineConnect.'

    @transaction.atomic
    def handle(self, *args, **options):
        campos_ejercicio = {f.name: f for f in Ejercicio._meta.get_fields()}

        # 1. Detectar campo de nombre y descripción en Ejercicio
        campo_nombre_ej = 'nombre' if 'nombre' in campos_ejercicio else 'titulo'
        campo_desc_ej = 'descripcion' if 'descripcion' in campos_ejercicio else None

        # 2. Detectar campo de zona anatómica (zona_cuerpo, grupo_muscular, zona_corporal, etc.)
        campo_zona_ej = next(
            (
                c for c in ('zona_cuerpo', 'grupo_muscular', 'zona_corporal', 'zona', 'region_corporal')
                if c in campos_ejercicio
            ),
            None,
        )
        es_zona_fk = False
        if campo_zona_ej:
            zona_field = campos_ejercicio[campo_zona_ej]
            es_zona_fk = isinstance(zona_field, models.ForeignKey)
            if es_zona_fk:
                ZonaModel = zona_field.related_model
                campo_nombre_zona = next(
                    (f.name for f in ZonaModel._meta.fields if f.name in ('nombre', 'name', 'titulo')),
                    'nombre',
                )

        # 3. Detectar campo opcional de dificultad y video
        campo_dificultad_ej = next(
            (c for c in ('dificultad', 'nivel', 'nivel_dificultad') if c in campos_ejercicio),
            None,
        )
        campo_video_ej = next(
            (c for c in ('video', 'archivo_video', 'video_url') if c in campos_ejercicio),
            None,
        )

        # 4. Detectar campo relacional de áreas clínicas
        m2m_fields = [f for f in Ejercicio._meta.get_fields() if f.many_to_many]
        fk_fields = [
            f for f in Ejercicio._meta.get_fields()
            if isinstance(f, models.ForeignKey)
            and any(k in f.name.lower() for k in ('area', 'condicion', 'categoria', 'especialidad'))
        ]

        if m2m_fields:
            area_field = next(
                (
                    f for f in m2m_fields
                    if any(
                        k in f.name.lower() or k in f.related_model.__name__.lower()
                        for k in ('area', 'condicion', 'categoria', 'clinica', 'especialidad')
                    )
                ),
                m2m_fields[0],
            )
            es_m2m = True
        elif fk_fields:
            area_field = fk_fields[0]
            es_m2m = False
        else:
            raise CommandError(
                f"No se encontró relación de áreas en Ejercicio. Campos: {list(campos_ejercicio.keys())}"
            )

        AreaModel = area_field.related_model
        campo_nombre_area = next(
            (f.name for f in AreaModel._meta.fields if f.name in ('nombre', 'name', 'titulo')),
            None,
        )
        if not campo_nombre_area:
            raise CommandError(
                f"No se encontró campo de nombre en {AreaModel.__name__}: "
                f"{[f.name for f in AreaModel._meta.fields]}"
            )

        # 5. Asegurar las 7 áreas clínicas en la base de datos
        areas_map = {}
        for nombre_area in AREAS_CLINICAS:
            area_obj, _ = AreaModel.objects.get_or_create(**{campo_nombre_area: nombre_area})
            areas_map[nombre_area] = area_obj

        # 6. Poblar o actualizar ejercicios
        creados = 0
        actualizados = 0

        for item in ejercicios_data:
            defaults = {}

            if campo_desc_ej:
                defaults[campo_desc_ej] = item['descripcion']

            if campo_zona_ej:
                if es_zona_fk:
                    zona_val, _ = ZonaModel.objects.get_or_create(
                        **{campo_nombre_zona: item['zona_corporal']}
                    )
                else:
                    zona_val = item['zona_corporal']
                defaults[campo_zona_ej] = zona_val

            if campo_dificultad_ej:
                defaults[campo_dificultad_ej] = item['dificultad']

            if campo_video_ej:
                ruta_relativa = item.get('video', '')
                if ruta_relativa in VIDEOS_CONFIRMADOS:
                    defaults[campo_video_ej] = ruta_relativa
                else:
                    defaults[campo_video_ej] = ''

            if not es_m2m:
                defaults[area_field.name] = areas_map[item['areas'][0]]

            ejercicio, creado = Ejercicio.objects.update_or_create(
                **{campo_nombre_ej: item['nombre']},
                defaults=defaults,
            )

            if es_m2m:
                accessor = area_field.get_accessor_name() if area_field.auto_created else area_field.name
                getattr(ejercicio, accessor).set([areas_map[a] for a in item['areas']])

            if creado:
                creados += 1
            else:
                actualizados += 1

        self.stdout.write(
            self.style.SUCCESS(
                f'Catálogo cargado ({campo_zona_ej} | {area_field.name} -> {AreaModel.__name__}): '
                f'{creados} creados, {actualizados} actualizados (total en script: {len(ejercicios_data)}).'
            )
        )
        from django.contrib.auth.models import User

        eliminados, _ = User.objects.filter(
            username__in=['194528103', '16834920K', '184529108', '125489032']
        ).delete()
        if eliminados:
            self.stdout.write(self.style.WARNING(f'Registros demo eliminados (usuarios y relaciones): {eliminados}'))
