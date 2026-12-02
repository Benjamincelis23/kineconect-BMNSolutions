import re
import secrets
import string
from datetime import timedelta
from django.conf import settings
from django.contrib.auth.models import User
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from .models import Perfil, Ejercicio, Pauta, PautaEjercicio, RegistroFeedback
from .emails import enviar_credenciales_en_segundo_plano


def _resolver_url_cloudinary_video(valor_campo, request=None):
    """Convierte cualquier ruta de video (relativa o de Cloudinary) en una URL .mp4 reproducible."""
    if not valor_campo:
        return None
    url = getattr(valor_campo, 'url', None) or str(valor_campo)
    if not url:
        return None

    cloud_name = getattr(settings, 'CLOUDINARY_STORAGE', {}).get('CLOUD_NAME') or ''

    if not url.startswith('http://') and not url.startswith('https://'):
        limpio = url.lstrip('/')
        if cloud_name:
            if not limpio.lower().endswith(('.mp4', '.webm', '.mov')):
                limpio = f"{limpio}.mp4"
            return f"https://res.cloudinary.com/{cloud_name}/video/upload/{limpio}"
        return request.build_absolute_uri(url) if request else url

    if 'res.cloudinary.com' in url:
        url = url.replace('/image/upload/', '/video/upload/').replace('/raw/upload/', '/video/upload/')
        if not url.lower().endswith(('.mp4', '.webm', '.mov')):
            url = f"{url}.mp4"
    return url


def _calcular_dv_modulo11(cuerpo_numerico: str) -> str:
    """Calcula el dígito verificador de un RUT chileno usando Módulo 11."""
    multiplicadores = [2, 3, 4, 5, 6, 7]
    suma = 0
    idx_mult = 0
    for digito in reversed(cuerpo_numerico):
        suma += int(digito) * multiplicadores[idx_mult]
        idx_mult = (idx_mult + 1) % len(multiplicadores)

    resto = 11 - (suma % 11)
    if resto == 11:
        return '0'
    if resto == 10:
        return 'K'
    return str(resto)


def validar_rut_chileno(rut: str) -> str:
    """Valida y normaliza un RUT chileno con formato XX.XXX.XXX-Y usando Módulo 11."""
    if not isinstance(rut, str):
        raise serializers.ValidationError("El RUT debe ser un texto válido.")

    limpio = re.sub(r'[.\s-]', '', rut).strip().upper()
    if not limpio:
        raise serializers.ValidationError("El RUT no puede estar vacío.")

    if len(limpio) < 2 or len(limpio) > 9:
        raise serializers.ValidationError("El RUT ingresado no tiene un largo válido.")

    cuerpo, dv = limpio[:-1], limpio[-1]
    if not cuerpo.isdigit() or not re.match(r'^[0-9K]$', dv):
        raise serializers.ValidationError("El RUT debe contener solo dígitos y un dígito verificador válido (0-9 o K).")

    numero = int(cuerpo)
    if numero < 1000000:
        raise serializers.ValidationError("El número de RUT debe ser mayor o igual a 1.000.000.")

    dv_esperado = _calcular_dv_modulo11(cuerpo)
    if dv != dv_esperado:
        raise serializers.ValidationError("El dígito verificador del RUT no es válido (Módulo 11).")

    return f"{numero}-{dv}"


class PacienteRegistroSerializer(serializers.ModelSerializer):
    """Serializador para HU-001: Registro y vinculación de Paciente por el Kinesiólogo."""
    first_name = serializers.CharField(max_length=150, required=True)
    last_name = serializers.CharField(max_length=150, required=True)
    email = serializers.EmailField(required=False, allow_blank=True)
    rut = serializers.CharField(max_length=12, required=True)
    genero = serializers.ChoiceField(
        choices=Perfil.GENERO_CHOICES,
        required=False,
        default='PREFIERO_NO_DECIR',
    )
    edad = serializers.IntegerField(
        required=False,
        allow_null=True,
        min_value=0,
        max_value=120,
    )

    class Meta:
        model = User
        fields = ('id', 'first_name', 'last_name', 'email', 'rut', 'genero', 'edad')

    def to_internal_value(self, data):
        if hasattr(data, 'copy'):
            data = data.copy()
        if data.get('edad') == '':
            data['edad'] = None
        return super().to_internal_value(data)

    def validate_rut(self, value):
        rut_valido = validar_rut_chileno(value)
        if Perfil.objects.filter(rut=rut_valido).exists():
            raise serializers.ValidationError("Este RUT ya se encuentra registrado en el sistema.")
        username = rut_valido.replace('-', '').replace('.', '').upper()
        if User.objects.filter(username=username).exists():
            raise serializers.ValidationError("Ya existe una cuenta de usuario asociada a este RUT.")
        return rut_valido

    def create(self, validated_data):
        rut = validated_data.pop('rut')
        genero = validated_data.pop('genero', 'PREFIERO_NO_DECIR')
        edad = validated_data.pop('edad', None)
        kinesiologo = self.context['request'].user

        username = rut.replace('-', '').replace('.', '').upper()
        alfabeto = string.ascii_letters + string.digits
        password_temporal = ''.join(secrets.choice(alfabeto) for _ in range(10))
        correo_paciente = validated_data.get('email', '')

        with transaction.atomic():
            user = User.objects.create_user(
                username=username,
                first_name=validated_data.get('first_name', ''),
                last_name=validated_data.get('last_name', ''),
                email=correo_paciente,
                password=password_temporal,
            )
            Perfil.objects.update_or_create(
                user=user,
                defaults={
                    'rut': rut,
                    'rol': 'PACIENTE',
                    'genero': genero,
                    'edad': edad,
                    'kinesiologo_asignado': kinesiologo,
                    'debe_cambiar_password': True,
                },
            )
        user._password_temporal = password_temporal

        if correo_paciente:
            enviar_credenciales_en_segundo_plano(
                correo_paciente, user.get_full_name(), username, password_temporal
            )

        return user
        
class PerfilSerializer(serializers.ModelSerializer):
    user = serializers.SerializerMethodField()
    nombre_completo = serializers.CharField(source='user.get_full_name', read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)
    user_id = serializers.IntegerField(source='user.id', read_only=True)
    genero_display = serializers.CharField(source='get_genero_display', read_only=True)

    class Meta:
        model = Perfil
        fields = (
            'id', 'user_id', 'user', 'rut', 'rol', 'genero', 'genero_display',
            'edad', 'nombre_completo', 'email', 'kinesiologo_asignado',
        )
        read_only_fields = ('rut', 'rol', 'kinesiologo_asignado')

    def get_user(self, obj):
        return {
            'first_name': obj.user.first_name,
            'last_name': obj.user.last_name,
            'email': obj.user.email,
        }

class EjercicioSerializer(serializers.ModelSerializer):
    area_clinica = serializers.SlugRelatedField(
        many=True,
        read_only=True,
        slug_field='nombre',
    )

    class Meta:
        model = Ejercicio
        fields = '__all__'

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        if instance.video:
            data['video'] = _resolver_url_cloudinary_video(instance.video, request)
        return data


# ==========================================
# SERIALIZADORES Y ANALÍTICA DE PAUTAS
# ==========================================

class PautaEjercicioSerializer(serializers.ModelSerializer):
    ejercicio_id = serializers.IntegerField(read_only=True)
    nombre = serializers.CharField(source='ejercicio.nombre', read_only=True)
    zona = serializers.CharField(source='ejercicio.zona_cuerpo', read_only=True)
    media_url = serializers.SerializerMethodField()
    descanso_seg = serializers.IntegerField(source='tiempo_descanso_segundos', read_only=True)
    tiempo_descanso_segundos = serializers.IntegerField(read_only=True)
    unidad_medida = serializers.CharField(read_only=True)

    class Meta:
        model = PautaEjercicio
        fields = [
            'id', 'ejercicio_id', 'nombre', 'zona', 'series', 'repeticiones',
            'unidad_medida', 'descanso_seg', 'tiempo_descanso_segundos', 'media_url',
        ]

    def get_media_url(self, obj):
        request = self.context.get('request')
        if obj.ejercicio and getattr(obj.ejercicio, 'video', None):
            return _resolver_url_cloudinary_video(obj.ejercicio.video, request)
        return getattr(obj.ejercicio, 'video_url', None)


def _nombre_o_username(u):
    return f'{u.first_name} {u.last_name}'.strip() or u.username


def _contar_sesiones_pauta(obj):
    desde = timezone.now() - timedelta(days=7)
    creado = getattr(obj, 'creado_en', None)
    if creado and creado > desde:
        desde = creado
    return RegistroFeedback.objects.filter(
        pauta=obj,
        completado=True,
        fecha_ejecucion__gte=desde,
    ).count()


def _contar_sesiones_interrumpidas_pauta(obj):
    desde = timezone.now() - timedelta(days=7)
    creado = getattr(obj, 'creado_en', None)
    if creado and creado > desde:
        desde = creado
    return RegistroFeedback.objects.filter(
        pauta=obj,
        completado=False,
        fecha_ejecucion__gte=desde,
    ).count()


def _obtener_ultima_respuesta_kine(obj):
    fb = (
        RegistroFeedback.objects.filter(pauta=obj)
        .exclude(respuesta_kinesiologo__isnull=True)
        .exclude(respuesta_kinesiologo__exact='')
        .order_by('-fecha_respuesta', '-fecha_ejecucion')
        .first()
    )
    if not fb:
        return None
    return {
        'feedback_id': fb.id,
        'respuesta': fb.respuesta_kinesiologo,
        'fecha_respuesta': fb.fecha_respuesta,
        'nivel_dolor_reportado': fb.nivel_dolor,
    }


def _calcular_evolucion_clinica(obj):
    """Analiza la evolución del dolor EVA y genera recomendación clínica automática."""
    if getattr(obj, 'es_plantilla', False):
        return None

    feedbacks = list(
        RegistroFeedback.objects.filter(pauta=obj)
        .order_by('-fecha_ejecucion')[:6]
    )
    feedbacks_crono = list(reversed(feedbacks))

    historial = [
        {
            'id': fb.id,
            'fecha': fb.fecha_ejecucion.strftime('%d/%m %H:%M'),
            'nivel_dolor': fb.nivel_dolor if fb.nivel_dolor is not None else 0,
            'comentario': fb.comentario or '',
            'respuesta_kinesiologo': fb.respuesta_kinesiologo or None,
            'fecha_respuesta': fb.fecha_respuesta.strftime('%d/%m %H:%M') if fb.fecha_respuesta else None,
        }
        for fb in feedbacks_crono
    ]

    if not historial:
        return {
            'estado': 'SIN_SESIONES',
            'etiqueta': 'Pendiente de inicio',
            'recomendacion': 'Aún no registra sesiones ejecutadas desde la aplicación móvil.',
            'ultimo_eva': None,
            'delta_eva': 0,
            'historial_eva': [],
        }

    ultimo = historial[-1]['nivel_dolor']
    anterior = historial[-2]['nivel_dolor'] if len(historial) >= 2 else ultimo
    delta = ultimo - anterior
    sesiones_ciclo = _contar_sesiones_pauta(obj)
    meta = getattr(obj, 'frecuencia_semanal', None) or 3

    if ultimo >= 6:
        estado = 'ALERTA_DOLOR'
        etiqueta = f'Alerta Dolor Elevado (EVA {ultimo}/10)'
        recomendacion = 'Se sugiere reducir series/carga o modificar ejercicios con impacto en la zona.'
    elif delta >= 3:
        estado = 'AUMENTO_BRUSCO'
        etiqueta = f'Aumento brusco (+{delta} pts EVA)'
        recomendacion = 'Evaluar tolerancia biomecánica antes de progresar intensidad.'
    elif sesiones_ciclo >= meta and ultimo <= 2:
        estado = 'PROGRESION_OPTIMA'
        etiqueta = 'Tolerancia óptima (Meta cumplida)'
        recomendacion = 'Paciente completó el ciclo sin dolor significativo; apto para progresar carga.'
    else:
        estado = 'EN_SEGUIMIENTO'
        etiqueta = f'Evolución estable (EVA {ultimo}/10)'
        recomendacion = 'Continuar con la dosificación actual y monitorear siguiente sesión.'

    return {
        'estado': estado,
        'etiqueta': etiqueta,
        'recomendacion': recomendacion,
        'ultimo_eva': ultimo,
        'delta_eva': delta,
        'historial_eva': historial,
    }


class PautaListSerializer(serializers.ModelSerializer):
    total_ejercicios = serializers.IntegerField(source='ejercicios_detalle.count', read_only=True)
    cantidad_ejercicios = serializers.IntegerField(source='ejercicios_detalle.count', read_only=True)
    fecha_creacion = serializers.DateTimeField(source='creado_en', read_only=True)
    paciente_nombre = serializers.SerializerMethodField()
    paciente_rut = serializers.SerializerMethodField()
    kinesiologo_nombre = serializers.SerializerMethodField()
    ejercicios_detalle = PautaEjercicioSerializer(many=True, read_only=True)
    sesiones_semana = serializers.SerializerMethodField()
    sesiones_interrumpidas = serializers.SerializerMethodField()
    meta_semanal = serializers.SerializerMethodField()
    evolucion_clinica = serializers.SerializerMethodField()
    frecuencia_semanal = serializers.IntegerField(read_only=True)
    completada_hoy = serializers.SerializerMethodField()
    ultima_respuesta_kine = serializers.SerializerMethodField()

    def get_completada_hoy(self, obj):
        if getattr(obj, 'es_plantilla', False):
            return False
        try:
            from zoneinfo import ZoneInfo
            ahora_cl = timezone.now().astimezone(ZoneInfo('America/Santiago'))
            inicio_dia_cl = ahora_cl.replace(hour=0, minute=0, second=0, microsecond=0)
            return RegistroFeedback.objects.filter(
                pauta=obj,
                completado=True,
                fecha_ejecucion__gte=inicio_dia_cl,
            ).exists()
        except Exception:
            return False

    class Meta:
        model = Pauta
        fields = [
            'id', 'titulo', 'notas', 'paciente', 'paciente_nombre', 'paciente_rut',
            'kinesiologo_nombre', 'creado_en', 'actualizado_en', 'fecha_creacion', 'activo',
            'total_ejercicios', 'cantidad_ejercicios', 'es_plantilla',
            'sesiones_semana', 'sesiones_interrumpidas', 'meta_semanal', 'evolucion_clinica',
            'ultima_respuesta_kine', 'ejercicios_detalle', 'frecuencia_semanal', 'completada_hoy',
        ]

    def get_paciente_nombre(self, obj):
        return _nombre_o_username(obj.paciente) if obj.paciente else "Plantilla General"

    def get_paciente_rut(self, obj):
        if obj.paciente and hasattr(obj.paciente, 'perfil'):
            return obj.paciente.perfil.rut
        return ""

    def get_kinesiologo_nombre(self, obj):
        return _nombre_o_username(obj.kinesiologo) if obj.kinesiologo else "KineConnect"

    def get_meta_semanal(self, obj):
        return getattr(obj, 'frecuencia_semanal', None) or 3

    def get_sesiones_semana(self, obj):
        return _contar_sesiones_pauta(obj)

    def get_sesiones_interrumpidas(self, obj):
        return _contar_sesiones_interrumpidas_pauta(obj)

    def get_evolucion_clinica(self, obj):
        return _calcular_evolucion_clinica(obj)

    def get_ultima_respuesta_kine(self, obj):
        return _obtener_ultima_respuesta_kine(obj)


class PautaDetailSerializer(serializers.ModelSerializer):
    ejercicios = PautaEjercicioSerializer(source='ejercicios_detalle', many=True, read_only=True)
    ejercicios_detalle = PautaEjercicioSerializer(many=True, read_only=True)
    fecha_creacion = serializers.DateTimeField(source='creado_en', read_only=True)
    paciente_nombre = serializers.SerializerMethodField()
    paciente_rut = serializers.SerializerMethodField()
    kinesiologo_nombre = serializers.SerializerMethodField()
    sesiones_semana = serializers.SerializerMethodField()
    sesiones_interrumpidas = serializers.SerializerMethodField()
    meta_semanal = serializers.SerializerMethodField()
    frecuencia_semanal = serializers.IntegerField(read_only=True)
    completada_hoy = serializers.SerializerMethodField()
    evolucion_clinica = serializers.SerializerMethodField()
    ultima_respuesta_kine = serializers.SerializerMethodField()

    def get_completada_hoy(self, obj):
        if getattr(obj, 'es_plantilla', False):
            return False
        from zoneinfo import ZoneInfo
        ahora_cl = timezone.now().astimezone(ZoneInfo('America/Santiago'))
        inicio_dia_cl = ahora_cl.replace(hour=0, minute=0, second=0, microsecond=0)
        return RegistroFeedback.objects.filter(
            pauta=obj,
            completado=True,
            fecha_ejecucion__gte=inicio_dia_cl,
        ).exists()

    class Meta:
        model = Pauta
        fields = [
            'id', 'titulo', 'notas', 'paciente', 'paciente_nombre', 'paciente_rut',
            'kinesiologo_nombre', 'es_plantilla', 'activo', 'frecuencia_semanal', 'completada_hoy',
            'creado_en', 'actualizado_en', 'fecha_creacion',
            'sesiones_semana', 'sesiones_interrumpidas', 'meta_semanal', 'evolucion_clinica',
            'ultima_respuesta_kine', 'ejercicios', 'ejercicios_detalle',
        ]

    def get_paciente_nombre(self, obj):
        return _nombre_o_username(obj.paciente) if obj.paciente else "Plantilla General"

    def get_paciente_rut(self, obj):
        if obj.paciente and hasattr(obj.paciente, 'perfil'):
            return obj.paciente.perfil.rut
        return ""

    def get_kinesiologo_nombre(self, obj):
        return _nombre_o_username(obj.kinesiologo) if obj.kinesiologo else "KineConnect"

    def get_meta_semanal(self, obj):
        return getattr(obj, 'frecuencia_semanal', None) or 3

    def get_sesiones_semana(self, obj):
        return _contar_sesiones_pauta(obj)

    def get_sesiones_interrumpidas(self, obj):
        return _contar_sesiones_interrumpidas_pauta(obj)

    def get_evolucion_clinica(self, obj):
        return _calcular_evolucion_clinica(obj)

    def get_ultima_respuesta_kine(self, obj):
        return _obtener_ultima_respuesta_kine(obj)


PautaReadSerializer = PautaDetailSerializer


def _extraer_ejercicio_id(detalle):
    for clave in ('ejercicio_id', 'id_ejercicio', 'ejercicio'):
        valor = detalle.get(clave)
        if isinstance(valor, dict):
            valor = valor.get('id')
        if valor not in (None, ''):
            return valor
    return detalle.get('id')


def _a_entero(valor, defecto):
    try:
        return int(valor)
    except (TypeError, ValueError):
        return defecto


class PautaCreateSerializer(serializers.ModelSerializer):
    """Serializador transaccional para crear o editar Pautas o Plantillas y su detalle."""

    ejercicios = serializers.ListField(child=serializers.DictField(), required=False, write_only=True)
    ejercicios_detalle = serializers.ListField(child=serializers.DictField(), required=False, write_only=True)

    paciente = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(), required=False, allow_null=True,
    )
    notas = serializers.CharField(required=False, allow_blank=True, default='')
    frecuencia_semanal = serializers.IntegerField(required=False, default=3, min_value=1, max_value=7)
    es_plantilla = serializers.BooleanField(required=False, default=False)
    guardar_como_plantilla = serializers.BooleanField(required=False, default=False, write_only=True)

    class Meta:
        model = Pauta
        fields = [
            'id', 'titulo', 'notas', 'paciente', 'frecuencia_semanal', 'activo', 'es_plantilla',
            'guardar_como_plantilla', 'ejercicios', 'ejercicios_detalle',
        ]
        read_only_fields = ('id',)

    def to_internal_value(self, data):
        if hasattr(data, 'copy'):
            data = data.copy()
        if not data.get('notas'):
            for alias in ('instrucciones', 'objetivo', 'indicaciones', 'descripcion'):
                if data.get(alias):
                    data['notas'] = data[alias]
                    break
        return super().to_internal_value(data)

    def validate_paciente(self, value):
        if value:
            if not hasattr(value, 'perfil') or value.perfil.rol != 'PACIENTE':
                raise serializers.ValidationError("El usuario seleccionado no tiene rol de PACIENTE.")
        return value

    def validate(self, attrs):
        is_partial = getattr(self, 'partial', False)
        es_plantilla = attrs.get('es_plantilla', getattr(self.instance, 'es_plantilla', False))
        paciente = attrs.get('paciente', getattr(self.instance, 'paciente', None))

        if not is_partial:
            if not es_plantilla and not paciente:
                raise serializers.ValidationError({"paciente": "Debe asignar un paciente si no es una plantilla."})
            if es_plantilla:
                attrs['paciente'] = None

        ejercicios_raw = attrs.get('ejercicios_detalle')
        if ejercicios_raw is None:
            ejercicios_raw = attrs.get('ejercicios')

        if not is_partial and not ejercicios_raw:
            raise serializers.ValidationError({"ejercicios": "Debe incluir al menos un ejercicio."})

        if ejercicios_raw is not None:
            if len(ejercicios_raw) == 0:
                raise serializers.ValidationError({"ejercicios": "La pauta debe tener al menos un ejercicio."})
            detalles_limpios = []
            for idx, item in enumerate(ejercicios_raw):
                ej_id = _extraer_ejercicio_id(item)
                if not ej_id or not Ejercicio.objects.filter(id=ej_id).exists():
                    raise serializers.ValidationError({
                        "ejercicios": f"El ejercicio en la posición {idx + 1} no es válido o no existe."
                    })
                dunidad = str(item.get('unidad_medida', 'REPS')).upper()
                detalles_limpios.append({
                    'ejercicio_id': int(ej_id),
                    'series': max(1, _a_entero(item.get('series'), 3)),
                    'repeticiones': max(1, _a_entero(item.get('repeticiones'), 10)),
                    'unidad_medida': dunidad if dunidad in ('REPS', 'SEG') else 'REPS',
                    'tiempo_descanso_segundos': max(0, _a_entero(
                        item.get('tiempo_descanso_segundos', item.get('descanso_seg')), 60)),
                })
            attrs['_detalles_limpios'] = detalles_limpios

        return attrs

    def create(self, validated_data):
        detalles_limpios = validated_data.pop('_detalles_limpios', [])
        validated_data.pop('ejercicios_detalle', None)
        validated_data.pop('ejercicios', None)
        guardar_como_plantilla = validated_data.pop('guardar_como_plantilla', False)
        kinesiologo = self.context['request'].user
        validated_data['kinesiologo'] = kinesiologo

        with transaction.atomic():
            pauta = Pauta.objects.create(**validated_data)
            PautaEjercicio.objects.bulk_create([
                PautaEjercicio(pauta=pauta, **d) for d in detalles_limpios
            ])

            if guardar_como_plantilla and not pauta.es_plantilla:
                plantilla = Pauta.objects.create(
                    titulo=f"[Protocolo] {pauta.titulo}",
                    kinesiologo=kinesiologo,
                    paciente=None,
                    notas=pauta.notas,
                    es_plantilla=True,
                    activo=True,
                )
                PautaEjercicio.objects.bulk_create([
                    PautaEjercicio(pauta=plantilla, **d) for d in detalles_limpios
                ])

        return pauta

    def update(self, instance, validated_data):
        detalles_limpios = validated_data.pop('_detalles_limpios', None)
        validated_data.pop('ejercicios_detalle', None)
        validated_data.pop('ejercicios', None)
        validated_data.pop('guardar_como_plantilla', None)

        with transaction.atomic():
            for attr, value in validated_data.items():
                setattr(instance, attr, value)
            instance.save()

            if detalles_limpios is not None:
                instance.ejercicios_detalle.all().delete()
                PautaEjercicio.objects.bulk_create([
                    PautaEjercicio(pauta=instance, **d) for d in detalles_limpios
                ])

        return instance


class RegistroFeedbackSerializer(serializers.ModelSerializer):
    """Serializador para pantalla de feedback y registro EVA con validación 0-10."""
    escala_dolor = serializers.IntegerField(source='nivel_dolor', required=False, allow_null=True)
    pauta_titulo = serializers.CharField(source='pauta.titulo', read_only=True)
    paciente_nombre = serializers.SerializerMethodField(read_only=True)
    kinesiologo_nombre = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = RegistroFeedback
        fields = (
            'id',
            'pauta',
            'pauta_titulo',
            'paciente_nombre',
            'kinesiologo_nombre',
            'completado',
            'nivel_dolor',
            'escala_dolor',
            'comentario',
            'fecha_ejecucion',
            'respuesta_kinesiologo',
            'fecha_respuesta',
        )
        read_only_fields = ('fecha_ejecucion', 'fecha_respuesta')

    def get_paciente_nombre(self, obj):
        paciente = getattr(obj.pauta, 'paciente', None)
        if not paciente:
            return 'Paciente'
        return _nombre_o_username(paciente)

    def get_kinesiologo_nombre(self, obj):
        kine = getattr(obj.pauta, 'kinesiologo', None)
        if not kine and getattr(obj.pauta, 'paciente', None):
            perfil = getattr(obj.pauta.paciente, 'perfil', None)
            kine = getattr(perfil, 'kinesiologo_asignado', None)
        if not kine:
            return 'Tu Kinesiólogo'
        return _nombre_o_username(kine)

    def validate_nivel_dolor(self, value):
        if value is not None and not (0 <= int(value) <= 10):
            raise serializers.ValidationError("El nivel de dolor (escala EVA) debe estar entre 0 y 10.")
        return value

    def validate_escala_dolor(self, value):
        if value is not None and not (0 <= int(value) <= 10):
            raise serializers.ValidationError("El nivel de dolor (escala EVA) debe estar entre 0 y 10.")
        return value

    def validate_pauta(self, value):
        if value.es_plantilla:
            raise serializers.ValidationError("No puedes registrar feedback sobre una plantilla genérica.")
        return value


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        raw_username = attrs.get('username', '')
        rut_sin_formato = raw_username.replace('.', '').replace('-', '').strip().upper()

        if User.objects.filter(username=rut_sin_formato).exists():
            attrs['username'] = rut_sin_formato
        elif User.objects.filter(username__iexact=raw_username.strip()).exists():
            user = User.objects.get(username__iexact=raw_username.strip())
            attrs['username'] = user.username

        data = super().validate(attrs)
        perfil = getattr(self.user, 'perfil', None)
        debe_cambiar = bool(getattr(perfil, 'debe_cambiar_password', False))

        data['token'] = data['access']
        data['access_token'] = data['access']
        data['refresh_token'] = data['refresh']
        data['debe_cambiar_password'] = debe_cambiar
        data['user'] = {
            'id': self.user.id,
            'username': self.user.username,
            'first_name': self.user.first_name,
            'last_name': self.user.last_name,
            'nombre_completo': self.user.get_full_name() or self.user.username,
            'email': self.user.email,
            'rol': getattr(perfil, 'rol', 'PACIENTE') if perfil else 'PACIENTE',
            'debe_cambiar_password': debe_cambiar,
        }
        return data