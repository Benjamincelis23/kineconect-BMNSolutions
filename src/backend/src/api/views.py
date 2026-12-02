import logging
import secrets
import string
from datetime import timedelta
from zoneinfo import ZoneInfo

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core import signing
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Max, Q
from django.http import HttpResponse
from django.middleware.csrf import get_token
from django.utils import timezone
from django.utils.html import escape

from rest_framework import generics, permissions, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError as DRFValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView

from .emails import enviar_email, enviar_email_en_segundo_plano
from .models import Ejercicio, Pauta, Perfil, RegistroFeedback, SolicitudRegistro
from .serializers import (
    EjercicioSerializer,
    PacienteRegistroSerializer,
    PautaCreateSerializer,
    PautaDetailSerializer,
    PautaListSerializer,
    PerfilSerializer,
    RegistroFeedbackSerializer,
    validar_rut_chileno,
)

logger = logging.getLogger(__name__)

SALT = 'aprobacion-registro'
CHILE_TZ = ZoneInfo('America/Santiago')


# =========================================================
# UTILIDADES
# =========================================================

def _realizada_hoy_chile(pauta):
    """Devuelve True si el paciente ya completó una sesión de esta pauta hoy (corte 00:00 hora Chile)."""
    ahora_cl = timezone.now().astimezone(CHILE_TZ)
    inicio_dia_cl = ahora_cl.replace(hour=0, minute=0, second=0, microsecond=0)
    return RegistroFeedback.objects.filter(
        pauta=pauta,
        completado=True,
        fecha_ejecucion__gte=inicio_dia_cl,
    ).exists()


def _es_admin(user):
    return user.is_staff or user.is_superuser


def _rol(user):
    """Devuelve 'PACIENTE', 'KINE' o None si el usuario no tiene perfil."""
    perfil = getattr(user, 'perfil', None)
    return perfil.rol if perfil else None


def _pacientes_visibles(user):
    """Perfiles de pacientes que el usuario puede ver."""
    if _es_admin(user):
        return Perfil.objects.filter(rol='PACIENTE')
    return Perfil.objects.filter(rol='PACIENTE', kinesiologo_asignado=user)


def _inicio_ciclo_pauta(pauta):
    """Determina desde qué fecha se cuentan las sesiones semanales de una pauta
    sin reiniciar el progreso al editar una indicación o dosificación."""
    desde = timezone.now() - timedelta(days=7)
    creado = getattr(pauta, 'creado_en', None)
    if creado and creado > desde:
        desde = creado
    return desde


class SoloLecturaParaPacientes(permissions.BasePermission):
    """Los pacientes pueden consultar pautas, pero no crearlas, editarlas ni borrarlas."""

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if request.method in permissions.SAFE_METHODS:
            return True
        return _es_admin(user) or _rol(user) != 'PACIENTE'


class EsKinesiologo(permissions.BasePermission):
    """Solo kinesiólogos (Perfil.rol == 'KINE') o administradores."""
    message = 'Esta acción está reservada para kinesiólogos.'

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and (_es_admin(user) or _rol(user) == 'KINE'))


# =========================================================
# AUTENTICACIÓN JWT PERSONALIZADA
# =========================================================

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        raw_username = attrs.get(self.username_field, '')
        if isinstance(raw_username, str):
            limpio = raw_username.replace('.', '').replace('-', '').strip()
            User = get_user_model()
            user_obj = (
                User.objects.filter(username__iexact=raw_username.strip()).first()
                or User.objects.filter(username__iexact=limpio).first()
            )
            if user_obj:
                attrs[self.username_field] = user_obj.get_username()

        data = super().validate(attrs)
        perfil = getattr(self.user, 'perfil', None)
        rol_actual = perfil.rol if perfil else ('ADMIN' if _es_admin(self.user) else 'KINE')
        nombre_actual = f'{self.user.first_name} {self.user.last_name}'.strip() or self.user.username
        debe_cambiar = bool(getattr(perfil, 'debe_cambiar_password', False))

        data['username'] = self.user.username
        data['nombre'] = nombre_actual
        data['rol'] = rol_actual
        data['debe_cambiar_password'] = debe_cambiar
        data['user'] = {
            'id': self.user.id,
            'username': self.user.username,
            'nombre_completo': nombre_actual,
            'rol': rol_actual,
            'debe_cambiar_password': debe_cambiar,
        }
        return data


class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer
    throttle_scope = 'login'


# =========================================================
# SOLICITUD DE REGISTRO Y APROBACIÓN POR CORREO
# =========================================================

class SolicitudSerializer(serializers.ModelSerializer):
    class Meta:
        model = SolicitudRegistro
        fields = ['rut', 'nombre', 'apellido', 'email', 'telefono']

    def validate_rut(self, value):
        rut_valido = validar_rut_chileno(value)
        if Perfil.objects.filter(rut=rut_valido).exists():
            raise serializers.ValidationError("Este RUT ya se encuentra registrado en el sistema.")
        return rut_valido


class RegistroView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = 'registro'

    def post(self, request):
        ser = SolicitudSerializer(data=request.data)
        ser.is_valid(raise_exception=True)

        try:
            with transaction.atomic():
                s = ser.save()
                token = signing.dumps(s.id, salt=SALT)
                link = f'{settings.PUBLIC_BASE_URL}/api/v1/registro/aprobar/{token}/'
                enviar_email(
                    settings.ADMIN_EMAIL,
                    f'Nueva solicitud de paciente: {escape(s.nombre)} {escape(s.apellido)}',
                    f'<p>RUT: {escape(s.rut)}<br>Correo: {escape(s.email)}<br>Tel: {escape(s.telefono or "")}</p>'
                    f'<p><a href="{link}">Haga clic aquí para revisar y aprobar la solicitud</a></p>',
                )
        except Exception:
            logger.exception('No se pudo enviar el correo de aprobación')
            return Response(
                {'detail': 'No pudimos procesar tu solicitud en este momento. Inténtalo más tarde.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            {'detail': 'Solicitud enviada, pendiente de aprobación.'},
            status=status.HTTP_201_CREATED,
        )


def _generar_password(n=12):
    alfabeto = string.ascii_letters + string.digits
    return ''.join(secrets.choice(alfabeto) for _ in range(n))


def aprobar_view(request, token):
    try:
        sid = signing.loads(token, salt=SALT, max_age=60 * 60 * 72)
        s = SolicitudRegistro.objects.get(id=sid)
    except (signing.BadSignature, SolicitudRegistro.DoesNotExist):
        return HttpResponse('El enlace de aprobación es inválido o ha expirado.', status=400)

    if s.estado != 'PENDIENTE':
        return HttpResponse(f'Esta solicitud ya fue {escape(s.estado.lower())}.')

    if request.method == 'GET':
        csrf_token = get_token(request)
        return HttpResponse(
            f'<h3>Aprobar paciente: {escape(s.nombre)} {escape(s.apellido)} ({escape(s.rut)})</h3>'
            f'<p>Email: {escape(s.email)}</p>'
            '<form method="post">'
            f'<input type="hidden" name="csrfmiddlewaretoken" value="{escape(csrf_token)}">'
            '<button name="accion" value="aprobar" style="background-color: green; color: white; padding: 10px; margin-right: 10px;">Aprobar Paciente</button>'
            '<button name="accion" value="rechazar" style="background-color: red; color: white; padding: 10px;">Rechazar</button>'
            '</form>'
        )

    if request.method != 'POST':
        return HttpResponse('Método no permitido.', status=405)

    if request.POST.get('accion') == 'rechazar':
        s.estado = 'RECHAZADA'
        s.save()
        return HttpResponse('Solicitud rechazada correctamente.')

    User = get_user_model()
    username_limpio = s.rut.replace('.', '').replace('-', '').strip().upper()

    if User.objects.filter(username=username_limpio).exists():
        return HttpResponse('Ya existe un usuario con ese RUT. Revisa el panel de administración.', status=409)

    password = _generar_password()

    try:
        with transaction.atomic():
            user = User.objects.create_user(
                username=username_limpio,
                email=s.email,
                first_name=s.nombre,
                last_name=s.apellido,
                password=password,
            )
            Perfil.objects.create(
                user=user,
                rut=s.rut,
                rol='PACIENTE',
                debe_cambiar_password=True,
            )
            s.estado = 'APROBADA'
            s.save()

            enviar_email(
                s.email,
                'Tus credenciales de acceso a Kineconect',
                f'<p>Hola {escape(s.nombre)}, tu solicitud fue aprobada por el kinesiólogo.</p>'
                f'<p>Descarga la app e ingresa con los siguientes datos:</p>'
                f'<p><b>Usuario (RUT sin puntos ni guion):</b> {escape(username_limpio)}<br>'
                f'<b>Contraseña temporal:</b> {escape(password)}</p>'
                '<p>Te recomendamos cambiarla una vez que ingreses a la plataforma.</p>',
            )
    except Exception:
        logger.exception('Fallo al aprobar la solicitud %s', s.id)
        return HttpResponse(
            'No se pudo completar la aprobación. No se creó nada; puedes volver a intentarlo.',
            status=500,
        )

    return HttpResponse('Paciente aprobado. Las credenciales temporales fueron enviadas a su correo.')


# =========================================================
# VISTAS PARA LA APP MÓVIL Y VALIDACIÓN DE SESIÓN
# =========================================================

class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        u = request.user
        perfil = getattr(u, 'perfil', None)
        rol_actual = _rol(u) or ('ADMIN' if _es_admin(u) else 'KINE')
        kine_user = getattr(perfil, 'kinesiologo_asignado', None)

        pautas_activas = list(
            Pauta.objects.filter(paciente=u, activo=True, es_plantilla=False)
            .select_related('kinesiologo')
            .order_by('-creado_en')
        )

        if not kine_user and pautas_activas and pautas_activas[0].kinesiologo:
            kine_user = pautas_activas[0].kinesiologo

        kine = None
        if kine_user:
            nombre = f'{kine_user.first_name} {kine_user.last_name}'.strip() or kine_user.username
            kine = {'nombre': nombre, 'email': kine_user.email}

        semana = 0
        meta_total = 0

        for p in pautas_activas:
            meta_pauta = getattr(p, 'frecuencia_semanal', None) or 3
            meta_total += meta_pauta

            desde_pauta = _inicio_ciclo_pauta(p)
            hechas_pauta = RegistroFeedback.objects.filter(
                pauta=p,
                completado=True,
                fecha_ejecucion__gte=desde_pauta,
            ).count()
            semana += min(hechas_pauta, meta_pauta)

        return Response({
            'id': u.id,
            'username': u.username,
            'nombre': u.first_name,
            'apellido': u.last_name,
            'nombre_completo': f'{u.first_name} {u.last_name}'.strip() or u.username,
            'rut': getattr(perfil, 'rut', u.username),
            'genero': getattr(perfil, 'genero', 'PREFIERO_NO_DECIR'),
            'genero_display': perfil.get_genero_display() if perfil else 'Prefiero no decir',
            'edad': getattr(perfil, 'edad', None),
            'email': u.email,
            'rol': rol_actual,
            'debe_cambiar_password': bool(getattr(perfil, 'debe_cambiar_password', False)),
            'kinesiologo': kine,
            'sesiones_semana': semana,
            'meta_semanal': meta_total or 3,
        })

class PautaListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = PautaListSerializer

    def get_queryset(self):
        return (
            Pauta.objects.filter(paciente=self.request.user, activo=True, es_plantilla=False)
            .prefetch_related('ejercicios_detalle')
            .order_by('-creado_en')
        )


class PautaDetailView(generics.RetrieveAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = PautaDetailSerializer

    def get_queryset(self):
        return (
            Pauta.objects.filter(paciente=self.request.user, es_plantilla=False)
            .prefetch_related('ejercicios_detalle', 'ejercicios_detalle__ejercicio')
        )


def _validar_limite_sesiones(pauta):
    """Valida tanto el bloqueo diario (hasta las 00:00) como la meta semanal prescrita."""
    if _realizada_hoy_chile(pauta):
        raise DRFValidationError(
            'Ya completaste tu sesión de esta pauta por hoy. '
            'Se desbloqueará automáticamente a las 00:00 hrs de mañana.'
        )

    desde_fecha = _inicio_ciclo_pauta(pauta)
    sesiones_semana = RegistroFeedback.objects.filter(
        pauta=pauta,
        completado=True,
        fecha_ejecucion__gte=desde_fecha,
    ).count()

    meta_semanal = getattr(pauta, 'frecuencia_semanal', None) or 3
    if sesiones_semana >= meta_semanal:
        raise DRFValidationError(
            f'Ya cumpliste las {meta_semanal} sesiones prescritas para esta pauta esta semana. '
            'Descansa y espera el siguiente ciclo o una nueva indicación de tu kinesiólogo.'
        )


def _notificar_alerta_dolor(feedback):
    eva = int(
        getattr(feedback, 'nivel_dolor', None)
        or getattr(feedback, 'escala_dolor', None)
        or getattr(feedback, 'dolor_eva', 0)
        or 0
    )
    if eva < 6:
        return

    pauta = feedback.pauta
    kine = getattr(pauta, 'kinesiologo', None)
    admin_email = getattr(settings, 'ADMIN_EMAIL', 'benj.celis@duocuc.cl')
    destino_kine = (getattr(kine, 'email', '') or '').strip() or admin_email

    paciente = pauta.paciente
    nombre_pac = f"{paciente.first_name} {paciente.last_name}".strip() or paciente.username
    observacion = (
        getattr(feedback, 'comentario', '')
        or getattr(feedback, 'notas', '')
        or 'Sin observaciones adicionales'
    )

    cuerpo = (
        f"<p><strong>Alerta Clínica KineConnect:</strong> El paciente <b>{escape(nombre_pac)}</b> "
        f"reportó dolor <b>EVA {eva}/10</b> en la pauta <i>{escape(pauta.titulo)}</i>.</p>"
        f"<p><b>Sensación / Observación:</b> {escape(observacion)}</p>"
        f"<p>Ingresa al portal web para revisar su evolución o ajustar su pauta.</p>"
    )
    html_relay = f"<p>PARA: {escape(destino_kine)}</p><p>KC-INICIO</p>{cuerpo}<p>KC-FIN</p>"

    enviar_email_en_segundo_plano(
        admin_email,
        f"[KC-ENVIAR] Alerta Dolor EVA {eva}/10 - {nombre_pac}",
        html_relay,
    )


def _notificar_respuesta_kinesiologo(feedback):
    """Notifica al correo del paciente cuando el kinesiólogo responde su reporte clínico."""
    pauta = getattr(feedback, 'pauta', None)
    paciente = getattr(pauta, 'paciente', None)
    correo_paciente = (getattr(paciente, 'email', '') or '').strip()
    if not correo_paciente:
        return

    kine = getattr(pauta, 'kinesiologo', None)
    nombre_kine = (
        f"{kine.first_name} {kine.last_name}".strip() if kine else "Tu Kinesiólogo"
    ) or "Tu Kinesiólogo"
    nombre_pac = f"{paciente.first_name} {paciente.last_name}".strip() or paciente.username

    cuerpo = (
        f"<p>Hola <b>{escape(nombre_pac)}</b>,</p>"
        f"<p><b>{escape(nombre_kine)}</b> revisó tu reporte de sesión en la pauta "
        f"<i>{escape(pauta.titulo)}</i> (Dolor EVA: <b>{feedback.nivel_dolor}/10</b>) y te dejó la siguiente indicación clínica:</p>"
        f"<blockquote style='border-left: 4px solid #0284c7; padding: 10px 14px; background: #f0f9ff; color: #0f172a;'>"
        f"{escape(feedback.respuesta_kinesiologo)}"
        f"</blockquote>"
        f"<p>Revisa los detalles directamente en tu aplicación móvil <strong>KineConnect</strong>.</p>"
    )

    enviar_email_en_segundo_plano(
        correo_paciente,
        f"Nueva indicación de tu kinesiólogo - {pauta.titulo}",
        cuerpo,
    )


class FeedbackCreateView(generics.CreateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = RegistroFeedbackSerializer

    def perform_create(self, serializer):
        pauta = serializer.validated_data['pauta']
        if pauta.paciente_id != self.request.user.id:
            raise PermissionDenied('Esa pauta no es tuya.')

        completado = bool(serializer.validated_data.get('completado', False))
        nivel_dolor = int(serializer.validated_data.get('nivel_dolor', 0) or 0)

        if completado or nivel_dolor < 6:
            _validar_limite_sesiones(pauta)

        feedback = serializer.save(revisado=False)
        _notificar_alerta_dolor(feedback)


class CambiarPasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        actual = request.data.get('actual', '')
        nueva = request.data.get('nueva', '')
        if not request.user.check_password(actual):
            return Response({'detail': 'La contraseña actual no es correcta.'}, status=400)
        if actual == nueva:
            return Response(
                {'detail': 'La nueva contraseña debe ser diferente a la temporal.'},
                status=400,
            )
        try:
            validate_password(nueva, request.user)
        except ValidationError as e:
            return Response({'detail': ' '.join(e.messages)}, status=400)

        request.user.set_password(nueva)
        request.user.save()

        perfil = getattr(request.user, 'perfil', None)
        if perfil and perfil.debe_cambiar_password:
            perfil.debe_cambiar_password = False
            perfil.save(update_fields=['debe_cambiar_password'])

        return Response({'detail': 'Contraseña actualizada.', 'debe_cambiar_password': False})


# =========================================================
# ALERTAS DE ABANDONO Y ANALÍTICA CLÍNICA
# =========================================================

def _calcular_alertas_abandono(user):
    ahora = timezone.now()
    umbral_dias = 3
    fecha_limite = ahora - timedelta(days=umbral_dias)

    pacientes_qs = _pacientes_visibles(user).select_related('user')

    alertas = []
    for perfil in pacientes_qs:
        paciente_user = perfil.user
        ultimo_feedback = RegistroFeedback.objects.filter(
            pauta__paciente=paciente_user
        ).aggregate(ultima_fecha=Max('fecha_ejecucion'))['ultima_fecha']

        if ultimo_feedback:
            dias_inactivo = (ahora - ultimo_feedback).days
            en_riesgo = ultimo_feedback < fecha_limite
            ultima_fecha_str = ultimo_feedback.strftime('%d/%m/%Y %H:%M')
        else:
            dias_inactivo = (ahora - paciente_user.date_joined).days
            en_riesgo = True
            ultima_fecha_str = "Sin registros"

        if en_riesgo:
            estado_alerta = 'peligro'
        elif dias_inactivo >= 2:
            estado_alerta = 'advertencia'
        else:
            estado_alerta = 'activo'

        nombre_completo = (
            f"{paciente_user.first_name} {paciente_user.last_name}".strip() or paciente_user.username
        )

        alertas.append({
            'paciente_id': paciente_user.id,
            'rut': perfil.rut,
            'nombre_completo': nombre_completo,
            'email': paciente_user.email,
            'ultima_sesion': ultima_fecha_str,
            'dias_inactivo': dias_inactivo,
            'en_riesgo_abandono': en_riesgo,
            'estado_alerta': estado_alerta,
        })

    alertas.sort(key=lambda x: x['dias_inactivo'], reverse=True)

    return {
        'total_pacientes': len(alertas),
        'pacientes_en_riesgo': sum(1 for p in alertas if p['en_riesgo_abandono']),
        'pacientes': alertas,
    }


def _construir_resumen_clinico(user, pautas_qs):
    """Construye KPIs clínicos y bandeja priorizada de atención Kine <-> Paciente."""
    pacientes_qs = _pacientes_visibles(user).select_related('user')
    total_pacientes = pacientes_qs.count()

    pautas_activas = pautas_qs.filter(activo=True, es_plantilla=False)
    alertas_dolor = []
    total_sesiones_ciclo = 0
    total_meta_ciclo = 0

    for pauta in pautas_activas:
        meta = getattr(pauta, 'frecuencia_semanal', None) or 3
        hechas = RegistroFeedback.objects.filter(
            pauta=pauta,
            completado=True,
            fecha_ejecucion__gte=_inicio_ciclo_pauta(pauta),
        ).count()
        total_sesiones_ciclo += min(hechas, meta)
        total_meta_ciclo += meta

        ultimo_fb = RegistroFeedback.objects.filter(pauta=pauta).order_by('-fecha_ejecucion').first()
        if ultimo_fb and (ultimo_fb.nivel_dolor or 0) >= 6:
            if (ultimo_fb.respuesta_kinesiologo or '').strip():
                continue
            actualizada = getattr(pauta, 'actualizado_en', None)
            if actualizada and actualizada > ultimo_fb.fecha_ejecucion:
                continue

            pac = pauta.paciente
            rut_pac = pac.perfil.rut if (pac and hasattr(pac, 'perfil')) else ''
            alertas_dolor.append({
                'id': ultimo_fb.id,
                'feedback_id': ultimo_fb.id,
                'pauta_id': pauta.id,
                'pauta_titulo': pauta.titulo,
                'paciente_id': pac.id if pac else None,
                'paciente_nombre': f"{pac.first_name} {pac.last_name}".strip() if pac else "Paciente",
                'paciente_rut': rut_pac,
                'nivel_dolor': ultimo_fb.nivel_dolor,
                'comentario': ultimo_fb.comentario or 'Dolor elevado reportado en sesión',
                'fecha': ultimo_fb.fecha_ejecucion.strftime('%d/%m/%Y %H:%M'),
            })

    alertas_dolor.sort(key=lambda x: x['nivel_dolor'], reverse=True)
    abandono_data = _calcular_alertas_abandono(user)
    adherencia_pct = round((total_sesiones_ciclo / total_meta_ciclo) * 100) if total_meta_ciclo else 0

    return {
        'kpis': {
            'pacientes_activos': total_pacientes,
            'alertas_dolor_hoy': len(alertas_dolor),
            'riesgo_abandono': abandono_data['pacientes_en_riesgo'],
            'adherencia_global_pct': adherencia_pct,
        },
        'bandeja_prioritaria': alertas_dolor,
        'inactivos': [p for p in abandono_data['pacientes'] if p['en_riesgo_abandono']],
    }


# =========================================================
# VIEWSETS PRINCIPALES (WEB Y API REST)
# =========================================================

class PerfilViewSet(viewsets.ReadOnlyModelViewSet):
    """Perfil propio en solo lectura. Rol, RUT y kinesiólogo asignado los gestiona un admin."""
    serializer_class = PerfilSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Perfil.objects.filter(user=self.request.user)

    @action(detail=False, methods=['get'], url_path='mis-pacientes', permission_classes=[EsKinesiologo])
    def mis_pacientes(self, request):
        pacientes = _pacientes_visibles(request.user).select_related('user')
        serializer = self.get_serializer(pacientes, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['post'], url_path='registrar-paciente', permission_classes=[EsKinesiologo])
    def registrar_paciente(self, request):
        serializer = PacienteRegistroSerializer(data=request.data, context={'request': request})
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        user = serializer.save()
        password_temporal = getattr(user, '_password_temporal', '')

        return Response({
            "mensaje": "Paciente registrado con éxito directamente.",
            "usuario_id": user.id,
            "rut": user.perfil.rut,
            "username": user.username,
            "password_temporal": password_temporal,
        }, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['patch'], url_path='editar-paciente', permission_classes=[EsKinesiologo])
    def editar_paciente(self, request, pk=None):
        perfil = _pacientes_visibles(request.user).filter(pk=pk).first()
        if not perfil:
            raise PermissionDenied('No tienes permiso para editar este paciente.')

        genero = request.data.get('genero')
        if genero is not None:
            opciones_validas = {clave for clave, _ in Perfil.GENERO_CHOICES}
            if genero not in opciones_validas:
                raise DRFValidationError({'genero': 'Opción de género no válida.'})
            perfil.genero = genero
            perfil.save(update_fields=['genero'])

        user = perfil.user
        actualizado_user = False
        for campo in ('first_name', 'last_name', 'email'):
            if campo in request.data and request.data[campo] is not None:
                setattr(user, campo, str(request.data[campo]).strip())
                actualizado_user = True
        if actualizado_user:
            user.save()

        return Response(PerfilSerializer(perfil).data, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='alertas-abandono', permission_classes=[EsKinesiologo])
    def alertas_abandono(self, request):
        return Response(_calcular_alertas_abandono(request.user), status=status.HTTP_200_OK)


class EjercicioViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Ejercicio.objects.all().order_by('id')
    serializer_class = EjercicioSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        queryset = super().get_queryset()
        zona = self.request.query_params.get("zona_cuerpo", None)
        if zona:
            queryset = queryset.filter(zona_cuerpo__iexact=zona)
        return queryset


class PautaViewSet(viewsets.ModelViewSet):
    permission_classes = [SoloLecturaParaPacientes]

    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            return PautaCreateSerializer
        if self.action == 'list':
            return PautaListSerializer
        return PautaDetailSerializer

    def get_queryset(self):
        user = self.request.user
        base_qs = Pauta.objects.select_related('paciente', 'kinesiologo').prefetch_related(
            'ejercicios_detalle', 'ejercicios_detalle__ejercicio'
        ).order_by('-creado_en')

        if _es_admin(user):
            qs = base_qs
        else:
            rol = _rol(user)
            if rol == 'PACIENTE':
                qs = base_qs.filter(paciente=user, activo=True, es_plantilla=False)
            elif rol == 'KINE':
                qs = base_qs.filter(
                    Q(kinesiologo=user)
                    | Q(paciente__perfil__kinesiologo_asignado=user)
                    | Q(es_plantilla=True, kinesiologo=user)
                ).distinct()
            else:
                qs = base_qs.none()

        es_plantilla_param = self.request.query_params.get('es_plantilla')
        if es_plantilla_param is not None:
            qs = qs.filter(es_plantilla=es_plantilla_param.lower() in ['true', '1'])

        return qs

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        user = request.user
        if not _es_admin(user) and instance.kinesiologo_id and instance.kinesiologo_id != user.id:
            raise PermissionDenied('Solo el kinesiólogo que creó esta pauta puede modificarla.')

        if partial and set(request.data.keys()) <= {'activo'}:
            nuevo_estado = bool(request.data.get('activo', True))
            Pauta.objects.filter(pk=instance.pk).update(activo=nuevo_estado, actualizado_en=timezone.now())
            instance.refresh_from_db()
            return Response(PautaDetailSerializer(instance, context={'request': request}).data)

        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()

        return Response(PautaDetailSerializer(instance, context={'request': request}).data)

    def perform_destroy(self, instance):
        user = self.request.user
        if not _es_admin(user) and instance.kinesiologo_id and instance.kinesiologo_id != user.id:
            raise PermissionDenied('Solo el kinesiólogo que creó esta pauta puede eliminarla.')

        forzar = self.request.query_params.get('forzar', '').lower() in ('true', '1', 'yes')

        if forzar or not instance.activo:
            RegistroFeedback.objects.filter(pauta=instance).delete()
            instance.delete()
        elif RegistroFeedback.objects.filter(pauta=instance).exists():
            instance.activo = False
            instance.save(update_fields=['activo'])
        else:
            instance.delete()

    @action(detail=False, methods=['get'], url_path='alertas-abandono')
    def alertas_abandono(self, request):
        return Response(_calcular_alertas_abandono(request.user), status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='resumen-clinico')
    def resumen_clinico(self, request):
        return Response(_construir_resumen_clinico(request.user, self.get_queryset()), status=status.HTTP_200_OK)


class RegistroFeedbackViewSet(viewsets.ModelViewSet):
    serializer_class = RegistroFeedbackSerializer
    permission_classes = [permissions.IsAuthenticated]

    def _verificar_propiedad_kine(self, user, feedback):
        if _es_admin(user):
            return
        pauta = feedback.pauta
        es_su_kine = (
            pauta.kinesiologo_id == user.id
            or getattr(getattr(pauta.paciente, 'perfil', None), 'kinesiologo_asignado_id', None) == user.id
        )
        if not es_su_kine:
            raise PermissionDenied('No tienes permiso para modificar reportes de este paciente.')

    def destroy(self, request, *args, **kwargs):
        if not _es_admin(request.user):
            raise PermissionDenied('Los reportes clínicos no pueden eliminarse para preservar la trazabilidad médica.')
        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=['patch'], url_path='responder')
    def responder(self, request, pk=None):
        user = request.user
        if not _es_admin(user) and _rol(user) == 'PACIENTE':
            raise PermissionDenied('Solo un kinesiólogo o administrador puede responder reportes clínicos.')

        feedback = self.get_object()
        self._verificar_propiedad_kine(user, feedback)

        texto = request.data.get('respuesta_kinesiologo', '')
        if not isinstance(texto, str) or not texto.strip():
            raise DRFValidationError({'respuesta_kinesiologo': 'Debes proporcionar una respuesta clínica válida.'})

        feedback.respuesta_kinesiologo = texto.strip()
        feedback.fecha_respuesta = timezone.now()
        feedback.save(update_fields=['respuesta_kinesiologo', 'fecha_respuesta'])
        _notificar_respuesta_kinesiologo(feedback)

        serializer = self.get_serializer(feedback)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def partial_update(self, request, *args, **kwargs):
        user = request.user
        if not _es_admin(user) and _rol(user) == 'PACIENTE':
            raise PermissionDenied('Los reportes clínicos enviados no pueden editarse.')

        instance = self.get_object()
        self._verificar_propiedad_kine(user, instance)

        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
        if 'respuesta_kinesiologo' in data:
            texto = data.get('respuesta_kinesiologo')
            if texto is not None and not str(texto).strip():
                raise DRFValidationError({'respuesta_kinesiologo': 'La respuesta clínica no puede estar vacía.'})

        serializer = self.get_serializer(instance, data=data, partial=True)
        serializer.is_valid(raise_exception=True)
        if 'respuesta_kinesiologo' in data:
            instance.respuesta_kinesiologo = (
                str(data['respuesta_kinesiologo']).strip() if data['respuesta_kinesiologo'] else None
            )
            instance.fecha_respuesta = timezone.now() if instance.respuesta_kinesiologo else None
            instance.save(update_fields=['respuesta_kinesiologo', 'fecha_respuesta'])
            if instance.respuesta_kinesiologo:
                _notificar_respuesta_kinesiologo(instance)
            return Response(self.get_serializer(instance).data, status=status.HTTP_200_OK)

        serializer.save()
        return Response(serializer.data, status=status.HTTP_200_OK)

    def get_queryset(self):
        user = self.request.user
        base = RegistroFeedback.objects.select_related('pauta').order_by('-fecha_ejecucion')

        if _es_admin(user):
            return base

        rol = _rol(user)
        if rol == 'PACIENTE':
            return base.filter(pauta__paciente=user)

        if rol == 'KINE':
            return base.filter(
                Q(pauta__kinesiologo=user) | Q(pauta__paciente__perfil__kinesiologo_asignado=user)
            ).distinct()

        return base.none()

    def perform_create(self, serializer):
        user = self.request.user
        pauta = serializer.validated_data['pauta']
        if _rol(user) == 'PACIENTE' and not _es_admin(user) and pauta.paciente_id != user.id:
            raise PermissionDenied('Esa pauta no es tuya.')

        completado = bool(serializer.validated_data.get('completado', False))
        nivel_dolor = int(serializer.validated_data.get('nivel_dolor', 0) or 0)

        if completado or nivel_dolor < 6:
            _validar_limite_sesiones(pauta)

        feedback = serializer.save()
        _notificar_alerta_dolor(feedback)