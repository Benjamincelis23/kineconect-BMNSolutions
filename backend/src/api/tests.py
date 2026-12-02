from unittest.mock import patch

from django.contrib.auth.models import User
from django.core import signing
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from api.models import Ejercicio, Pauta, PautaEjercicio, Perfil, RegistroFeedback, SolicitudRegistro
from api.views import SALT

class KineconectSecurityTests(APITestCase):
    
    def setUp(self):
        # Este método se ejecuta antes de cada prueba.
        # Creamos un usuario de prueba ("kinesiologo")
        self.kinesiologo = User.objects.create_user(
            username='kine_prueba',
            password='password123'
        )
        # Definimos una URL protegida para intentar acceder (ej. pautas)
        self.pautas_url = '/api/v1/pautas/'

    def test_acceso_anonimo_bloqueado(self):
        """
        Prueba 1: Un usuario sin token intenta ver las pautas.
        El servidor DEBE responder con un 401 Unauthorized.
        """
        respuesta = self.client.get(self.pautas_url)
        
        # Validamos el bloqueo confirmando el código 401
        self.assertEqual(respuesta.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_acceso_kinesiologo_permitido(self):
        """
        Prueba 2: Un usuario con token válido intenta ver las pautas.
        El servidor DEBE dejarlo pasar y responder con 200 OK.
        """
        # Simulamos que el kinesiólogo inicia sesión y le inyectamos su token
        self.client.force_authenticate(user=self.kinesiologo)
        
        respuesta = self.client.get(self.pautas_url)

        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)


class PerfilEscalamientoRolTests(APITestCase):
    """H-20: un paciente no puede modificar su rol, RUT ni kinesiólogo asignado."""

    def setUp(self):
        self.kine = User.objects.create_user(username='kine_h20', password='x-no-usar-1')
        Perfil.objects.create(user=self.kine, rut='11111111-1', rol='KINE')
        self.paciente = User.objects.create_user(username='pac_h20', password='x-no-usar-2')
        self.perfil = Perfil.objects.create(user=self.paciente, rut='22222222-2', rol='PACIENTE')
        self.url = f'/api/v1/perfiles/{self.perfil.id}/'
        self.client.force_authenticate(user=self.paciente)

    def test_paciente_no_puede_promoverse_a_kine(self):
        resp = self.client.patch(self.url, {'rol': 'KINE'}, format='json')
        self.perfil.refresh_from_db()
        self.assertEqual(self.perfil.rol, 'PACIENTE')
        self.assertEqual(resp.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

    def test_paciente_no_puede_cambiar_rut_ni_kine_asignado(self):
        resp = self.client.put(
            self.url,
            {'rut': '33333333-3', 'rol': 'PACIENTE', 'kinesiologo_asignado': self.kine.id},
            format='json',
        )
        self.perfil.refresh_from_db()
        self.assertEqual(self.perfil.rut, '22222222-2')
        self.assertIsNone(self.perfil.kinesiologo_asignado)
        self.assertEqual(resp.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

    def test_paciente_no_puede_borrar_su_perfil(self):
        resp = self.client.delete(self.url)
        self.assertTrue(Perfil.objects.filter(pk=self.perfil.pk).exists())
        self.assertEqual(resp.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

    def test_paciente_sigue_viendo_su_perfil(self):
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['rol'], 'PACIENTE')


class AccionesKinesiologoTests(APITestCase):
    """H-21: las acciones de kinesiólogo de /perfiles/ no están disponibles para pacientes."""

    def setUp(self):
        self.kine = User.objects.create_user(username='kine_h21', password='x-no-usar-3')
        Perfil.objects.create(user=self.kine, rut='44444444-4', rol='KINE')
        self.paciente = User.objects.create_user(username='pac_h21', password='x-no-usar-4')
        Perfil.objects.create(user=self.paciente, rut='55555555-5', rol='PACIENTE', kinesiologo_asignado=self.kine)
        self.url_registrar = '/api/v1/perfiles/registrar-paciente/'
        self.datos_nuevo = {'first_name': 'Nuevo', 'last_name': 'Paciente', 'rut': '66666666-6'}  # sin email: no envía correo

    def test_paciente_no_puede_registrar_pacientes(self):
        self.client.force_authenticate(user=self.paciente)
        resp = self.client.post(self.url_registrar, self.datos_nuevo, format='json')
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)
        self.assertFalse(Perfil.objects.filter(rut='66666666-6').exists())
        self.assertFalse(User.objects.filter(username='666666666').exists())

    def test_paciente_no_accede_a_listados_de_kinesiologo(self):
        self.client.force_authenticate(user=self.paciente)
        for url in ('/api/v1/perfiles/mis-pacientes/', '/api/v1/perfiles/alertas-abandono/'):
            with self.subTest(url=url):
                self.assertEqual(self.client.get(url).status_code, status.HTTP_403_FORBIDDEN)

    def test_kinesiologo_registra_paciente_asignado_a_el(self):
        self.client.force_authenticate(user=self.kine)
        resp = self.client.post(self.url_registrar, self.datos_nuevo, format='json')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        perfil = Perfil.objects.get(rut='66666666-6')
        self.assertEqual(perfil.rol, 'PACIENTE')
        self.assertEqual(perfil.kinesiologo_asignado, self.kine)

    def test_kinesiologo_ve_sus_pacientes(self):
        self.client.force_authenticate(user=self.kine)
        resp = self.client.get('/api/v1/perfiles/mis-pacientes/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual([p['rut'] for p in resp.data], ['55555555-5'])

    def test_username_existente_devuelve_400_y_no_500(self):
        User.objects.create_user(username='666666666', password='x-no-usar-5')  # cuenta sin Perfil con ese RUT
        self.client.force_authenticate(user=self.kine)
        resp = self.client.post(self.url_registrar, self.datos_nuevo, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('rut', resp.data)


class EdicionPautaTests(APITestCase):
    """H-27: editar una pauta (no solo archivarla) no debe responder 500."""

    def setUp(self):
        self.kine = User.objects.create_user(username='kine_h27', password='x-no-usar-6')
        Perfil.objects.create(user=self.kine, rut='88888888-8', rol='KINE')
        self.paciente = User.objects.create_user(username='pac_h27', password='x-no-usar-7')
        Perfil.objects.create(user=self.paciente, rut='99999999-9', rol='PACIENTE', kinesiologo_asignado=self.kine)
        self.ej = Ejercicio.objects.create(nombre='Puente', descripcion='-', zona_cuerpo='Cadera')
        self.pauta = Pauta.objects.create(titulo='Original', kinesiologo=self.kine, paciente=self.paciente)
        PautaEjercicio.objects.create(pauta=self.pauta, ejercicio=self.ej, series=3, repeticiones=10)
        self.url = f'/api/v1/pautas/{self.pauta.id}/'
        self.client.force_authenticate(user=self.kine)
        self.cambios = {
            'titulo': 'Editada',
            'ejercicios': [{'ejercicio_id': self.ej.id, 'series': 4, 'repeticiones': 8}],
        }

    def _assert_editada(self, resp):
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.pauta.refresh_from_db()
        self.assertEqual(self.pauta.titulo, 'Editada')
        detalle = self.pauta.ejercicios_detalle.get()
        self.assertEqual((detalle.series, detalle.repeticiones), (4, 8))

    def test_editar_pauta_sin_sesiones(self):
        self._assert_editada(self.client.patch(self.url, self.cambios, format='json'))

    def test_editar_pauta_con_ciclo_incompleto(self):
        RegistroFeedback.objects.create(pauta=self.pauta, completado=True, nivel_dolor=2)  # 1 de 3
        self._assert_editada(self.client.patch(self.url, self.cambios, format='json'))

    def test_archivar_sigue_funcionando(self):
        resp = self.client.patch(self.url, {'activo': False}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.pauta.refresh_from_db()
        self.assertFalse(self.pauta.activo)


@override_settings(DEBUG=True)
class SinFallbacksDebugTests(APITestCase):
    """H-29: con DEBUG=True, un kine sin asignados o un usuario sin perfil no ve datos ajenos."""

    def setUp(self):
        self.kine_a = User.objects.create_user(username='kine_a_h29', password='x-no-usar-8')
        Perfil.objects.create(user=self.kine_a, rut='10101010-1', rol='KINE')
        pac = User.objects.create_user(username='pac_h29', password='x-no-usar-9')
        Perfil.objects.create(user=pac, rut='12121212-1', rol='PACIENTE', kinesiologo_asignado=self.kine_a)
        pauta = Pauta.objects.create(titulo='Ajena', kinesiologo=self.kine_a, paciente=pac)
        RegistroFeedback.objects.create(pauta=pauta, completado=True, nivel_dolor=7)
        # kine sin pacientes asignados ni pautas propias, y usuario sin Perfil
        self.kine_b = User.objects.create_user(username='kine_b_h29', password='x-no-usar-10')
        Perfil.objects.create(user=self.kine_b, rut='13131313-1', rol='KINE')
        self.sin_perfil = User.objects.create_user(username='sinperfil_h29', password='x-no-usar-11')

    def _lista(self, resp):
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        return resp.data['results'] if isinstance(resp.data, dict) else resp.data

    def test_kine_sin_asignados_no_ve_pacientes_pautas_ni_feedback_ajenos(self):
        self.client.force_authenticate(user=self.kine_b)
        for url in ('/api/v1/perfiles/mis-pacientes/', '/api/v1/pautas/', '/api/v1/feedback/'):
            with self.subTest(url=url):
                self.assertEqual(self._lista(self.client.get(url)), [])

    def test_usuario_sin_perfil_no_ve_pautas_ni_feedback(self):
        self.client.force_authenticate(user=self.sin_perfil)
        for url in ('/api/v1/pautas/', '/api/v1/feedback/'):
            with self.subTest(url=url):
                self.assertEqual(self._lista(self.client.get(url)), [])

    def test_kine_con_asignados_sigue_viendo_lo_suyo(self):
        self.client.force_authenticate(user=self.kine_a)
        self.assertEqual(len(self._lista(self.client.get('/api/v1/pautas/'))), 1)
        self.assertEqual(len(self._lista(self.client.get('/api/v1/feedback/'))), 1)


class CambioPasswordObligatorioTests(APITestCase):
    """Cambio obligatorio de contraseña temporal en el primer ingreso."""

    def setUp(self):
        self.kine = User.objects.create_user(username='kine_pw', password='PasswordSegura1!')
        Perfil.objects.create(user=self.kine, rut='14141414-1', rol='KINE')

    def test_perfil_existente_por_defecto_no_fuerza_cambio(self):
        pac = User.objects.create_user(username='151515151', password='PasswordSegura2!')
        perfil = Perfil.objects.create(user=pac, rut='15151515-1', rol='PACIENTE')
        self.assertFalse(perfil.debe_cambiar_password)

        login_resp = self.client.post(
            '/api/v1/auth/login/',
            {'username': '15.151.515-1', 'password': 'PasswordSegura2!'},
            format='json',
        )
        self.assertEqual(login_resp.status_code, status.HTTP_200_OK, login_resp.data)
        self.assertFalse(login_resp.data['debe_cambiar_password'])
        self.assertFalse(login_resp.data['user']['debe_cambiar_password'])

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_resp.data['access']}")
        me_resp = self.client.get('/api/me/')
        self.assertEqual(me_resp.status_code, status.HTTP_200_OK)
        self.assertFalse(me_resp.data['debe_cambiar_password'])

    def test_paciente_registrado_por_kine_debe_cambiar_password_hasta_actualizarla(self):
        self.client.force_authenticate(user=self.kine)
        reg_resp = self.client.post(
            '/api/v1/perfiles/registrar-paciente/',
            {'first_name': 'Ana', 'last_name': 'Pérez', 'rut': '77777777-7'},
            format='json',
        )
        self.assertEqual(reg_resp.status_code, status.HTTP_201_CREATED, reg_resp.data)
        clave_temporal = reg_resp.data['password_temporal']

        perfil = Perfil.objects.get(rut='77777777-7')
        self.assertTrue(perfil.debe_cambiar_password)

        self.client.force_authenticate(user=None)
        login_resp = self.client.post(
            '/api/v1/auth/login/',
            {'username': '77777777-7', 'password': clave_temporal},
            format='json',
        )
        self.assertEqual(login_resp.status_code, status.HTTP_200_OK, login_resp.data)
        self.assertTrue(login_resp.data['debe_cambiar_password'])
        self.assertTrue(login_resp.data['user']['debe_cambiar_password'])

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_resp.data['access']}")
        me_antes = self.client.get('/api/me/')
        self.assertEqual(me_antes.status_code, status.HTTP_200_OK)
        self.assertTrue(me_antes.data['debe_cambiar_password'])

        misma_resp = self.client.post(
            '/api/cambiar-password/',
            {'actual': clave_temporal, 'nueva': clave_temporal},
            format='json',
        )
        self.assertEqual(misma_resp.status_code, status.HTTP_400_BAD_REQUEST)
        perfil.refresh_from_db()
        self.assertTrue(perfil.debe_cambiar_password)

        cambio_resp = self.client.post(
            '/api/cambiar-password/',
            {'actual': clave_temporal, 'nueva': 'NuevaClaveSegura99!'},
            format='json',
        )
        self.assertEqual(cambio_resp.status_code, status.HTTP_200_OK)
        self.assertFalse(cambio_resp.data['debe_cambiar_password'])

        perfil.refresh_from_db()
        self.assertFalse(perfil.debe_cambiar_password)

        me_despues = self.client.get('/api/me/')
        self.assertEqual(me_despues.status_code, status.HTTP_200_OK)
        self.assertFalse(me_despues.data['debe_cambiar_password'])

    @patch('api.views.enviar_email')
    def test_aprobar_solicitud_activa_cambio_password_obligatorio(self, mock_email):
        solicitud = SolicitudRegistro.objects.create(
            rut='17171717-1',
            nombre='Luis',
            apellido='Soto',
            email='luis.soto@example.com',
        )
        token = signing.dumps(solicitud.id, salt=SALT)
        resp = self.client.post(
            f'/api/v1/registro/aprobar/{token}/',
            {'accion': 'aprobar'},
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        mock_email.assert_called_once()
        perfil = Perfil.objects.get(rut='17171717-1')
        self.assertTrue(perfil.debe_cambiar_password)