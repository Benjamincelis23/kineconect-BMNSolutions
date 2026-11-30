# KineConnect - Plataforma Web y Movil de Rehabilitacion Kinesica

Proyecto de Titulo (APT / Capstone) - Ingenieria en Informatica | Duoc UC - Sede Alameda
Equipo de Desarrollo: BMN Solutions (Grupo 7)
Estado: En Produccion | Django REST Framework | Vite + JS | React Native + Expo | PostgreSQL (Neon SSL)

KineConnect es un ecosistema HealthTech disenado para digitalizar la prescripcion de ejercicios terapeuticos, reemplazar las pautas estaticas en papel y entregar trazabilidad clinica en tiempo real entre el kinesiologo y el paciente en rehabilitacion domiciliaria.

---

## 1. Arquitectura del Sistema

El proyecto utiliza una arquitectura desacoplada cliente-servidor orientada a seguridad por roles, integridad relacional y operacion resiliente sin conexion:

```text
[ Portal Web Clinico (Vite) ]   --+
                                  +--> HTTPS / JSON + JWT --> [ API REST Django (Render) ] --> SSL --> [ PostgreSQL (Neon) ]
[ App Android (Expo Offline) ]  --+
```

| Capa | Tecnologias Principales | Despliegue / Servicio |
| :--- | :--- | :--- |
| Portal Web (Kinesiologo) | HTML5, CSS3, JavaScript (ES6+), Vite, Boxicons, SVG interactivo | Render Static Site |
| App Movil (Paciente) | React Native, Expo (expo-video, expo-haptics), React Native Paper, AsyncStorage | Android (Expo / APK) |
| Backend & API REST | Python, Django, Django REST Framework, SimpleJWT, drf-spectacular | Render Web Service |
| Base de Datos | PostgreSQL (conexion cifrada SSL) | Neon Cloud |
| Media & Notificaciones | Cloudinary, WhiteNoise, Resend API | Cloud (SaaS) |

---

## 2. Funcionalidades Principales

### Portal Web Clinico (Rol Kinesiologo)
- **Centro de Control Clinico (inicio.html):** KPIs en tiempo real, grafico de los ultimos 6 reportes EVA, adherencia semanal y bandeja de atencion prioritaria.
- **Prescripcion Biomecanica Interactiva (crear_pauta.html):** Mapa anatomico SVG interactivo (vista frontal y posterior), filtros por 7 areas clinicas, catalogo de 104 ejercicios terapeuticos, dosificacion por repeticiones o segundos y modal dedicado de dosificacion.
- **Pautas y Plantillas Maestras (pautas.html):** Gestion por pestanas (Asignadas, Plantillas Maestras, Archivadas), edicion de protocolos reutilizables sin requerir paciente y archivado logico que preserva el historial clinico.
- **Bandeja de Reportes y Triage (mensajes.html):** Priorizacion automatica de alertas EVA mayor o igual a 6, visualizacion de esfuerzo Borg, sintomas reportados, respuestas clinicas rapidas y ajuste directo de pautas.
- **Gestion de Pacientes y Ficha PDF (pacientes.html):** Registro con validacion de RUT chileno (Modulo 11) y Pasaporte, semaforo de inactividad (mayor a 3 dias sin sesiones), generacion de credenciales temporales enviadas por correo (Resend) y exportacion de Ficha de Evolucion Clinica en PDF.
- **Accesibilidad Visual y Temas (ccesibilidad.js):** Modo Oscuro/Claro persistente y panel de accesibilidad (tamano de texto, alto contraste, botones amplios y reduccion de animaciones).

### Aplicacion Movil Android (Rol Paciente)
- **Sesion Guiada:** Videos demostrativos alojados en Cloudinary, instrucciones posturales estructuradas, temporizador de sosten y cronometro de descanso entre series con retroalimentacion haptica.
- **Evaluacion Post-Sesion y Seguridad Clinica (EvaModal.js):** Registro guiado de dolor EVA (0-10), esfuerzo percibido Borg y sintomas, ademas de boton de detencion por dolor agudo con alerta prioritaria y aviso de seguimiento asincronico.
- **Adherencia y Modo Solo Consulta:** Seguimiento de meta semanal, paso automatico a Modo Solo Consulta al cumplir la meta o sesion diaria para repasar tecnica sin sobreentrenamiento, y grafico de evolucion de dolor.
- **Arquitectura Offline-First:** Cache local y cola persistente en AsyncStorage que guarda reportes sin internet y sincroniza automaticamente al recuperar conexion.

---

## 3. Estructura del Repositorio

```text
kineconect-BMNSolutions/
|-- src/
|   |-- backend/                 # API REST en Django + DRF
|   |   -- src/
|   |       |-- config/          # Configuracion principal (settings, urls, wsgi)
|   |       |-- api/             # Modelos, serializers, viewsets y management commands
|   |       |-- manage.py
|   |       -- requirements.txt
|   |-- frontend/                # Portal Web Clinico (Vite + Vanilla JS)
|   |   |-- public/
|   |   |   |-- css/style.css
|   |   |   -- js/
|   |   |       |-- accesibilidad.js
|   |   |       |-- api.js
|   |   |       |-- auth_guard.js
|   |   |       |-- crear_pautas.js
|   |   |       |-- layout.js
|   |   |       |-- paciente.js
|   |   |       -- pautas.js
|   |   |-- index.html           # Login JWT
|   |   |-- inicio.html          # Centro de Control Clinico
|   |   |-- crear_pauta.html     # Prescripcion + Mapa Anatomico SVG
|   |   |-- ejercicios.html      # Catalogo de 104 ejercicios
|   |   |-- mensajes.html        # Bandeja de Reportes (Triage EVA)
|   |   |-- pautas.html          # Pautas y Plantillas Maestras
|   |   |-- pacientes.html       # Directorio y Ficha Clinica PDF
|   |   |-- package.json
|   |   -- vite.config.js
|   -- kineconect-mobile/       # App Movil Android (React Native + Expo)
|       |-- src/
|       |   |-- components/      # EvaModal.js y componentes reutilizables
|       |   |-- context/         # AuthContext, AccessibilityContext, ThemeContext
|       |   |-- navigation/      # MainTabNavigator.js
|       |   |-- screens/         # Home, Login, Register, PautaDetail, Progreso, Profile
|       |   -- services/        # Cliente API y cola offline
|       |-- App.js
|       -- package.json
|-- Fase 1/                      # Documentacion inicial y levantamiento de requerimientos
|-- Fase 2/                      # Diseno arquitectonico y modelamiento UML
|-- Fase 3/                      # Evidencias de pruebas, control de avance y cierre
-- readme.md
```

---

## 4. Instalacion y Ejecucion en Local

### Requisitos Previos
- Python 3.11+
- Node.js 18+ y npm
- PostgreSQL (local o instancia en Neon)
- Expo Go (en dispositivo Android) o Android Studio Emulator

### 4.1 Clonar el repositorio
```bash
git clone [https://github.com/Benjamincelis23/kineconect-BMNSolutions.git](https://github.com/Benjamincelis23/kineconect-BMNSolutions.git)
cd kineconect-BMNSolutions
```

### 4.2 Backend (Django REST Framework)
```bash
cd src/backend/src
python -m venv venv
.\\venv\\Scripts\\Activate.ps1
pip install -r requirements.txt
```

Crea un archivo .env dentro de src/backend/src/ con las siguientes variables:
```env
SECRET_KEY=tu_secret_key_segura
DEBUG=True
DATABASE_URL=postgresql://usuario:password@host/dbname?sslmode=require
ALLOWED_HOSTS=127.0.0.1,localhost
CORS_ALLOWED_ORIGINS=http://localhost:5173,[http://127.0.0.1:5173](http://127.0.0.1:5173)
RESEND_API_KEY=re_xxxxxxxxx
CLOUDINARY_URL=cloudinary://api_key:api_secret@cloud_name
```

Aplica migraciones, carga el catalogo inicial de ejercicios y levanta el servidor:
```bash
python manage.py migrate
python manage.py poblar_datos
python manage.py runserver
```

La API quedara disponible en http://127.0.0.1:8000/api/ y la documentacion Swagger en http://127.0.0.1:8000/api/docs/.

### 4.3 Frontend Web Clinico (Vite)
En una nueva terminal desde la raiz del proyecto:
```bash
cd src/frontend
npm install
npm run dev
```

Abre http://localhost:5173 en tu navegador. El cliente pi.js detecta automaticamente localhost y apunta a http://127.0.0.1:8000.

### 4.4 Aplicacion Movil (React Native + Expo)
En una nueva terminal desde la raiz del proyecto:
```bash
cd src/kineconect-mobile
npm install
npx expo start
```

Escanea el codigo QR con Expo Go en Android o presiona  para abrir en el emulador.

---

## 5. Endpoints Principales de la API (/api/)

| Metodo | Endpoint | Descripcion |
| :--- | :--- | :--- |
| POST | /auth/login/ | Autenticacion JWT y validacion de rol (KINE / PACIENTE). |
| POST | /token/refresh/ | Renovacion automatica del token de acceso. |
| GET | /me/ | Datos del perfil autenticado. |
| GET | /perfiles/mis-pacientes/ | Listado de pacientes vinculados al kinesiologo. |
| POST | /perfiles/registrar-paciente/ | Alta de paciente (RUT/Pasaporte) con clave temporal. |
| GET | /ejercicios/ | Catalogo de 104 ejercicios terapeuticos y areas clinicas. |
| CRUD | /pautas/ | Gestion de pautas asignadas y plantillas maestras (con archivado logico). |
| GET | /pautas/resumen-clinico/ | KPIs consolidados e indicadores de inactividad. |
| GET / POST | /feedback/ | Registro y consulta de reportes EVA, Borg y cumplimiento. |
| PATCH | /feedback/{id}/responder/ | Envio de retroalimentacion clinica del kinesiologo al paciente. |

---

## 6. Equipo de Desarrollo - BMN Solutions (Grupo 7)

| Integrante | Rol en el Proyecto | Responsabilidades Principales |
| :--- | :--- | :--- |
| Benjamin Celis | Product Owner / Backend & Cloud | Arquitectura API REST, seguridad JWT, base de datos PostgreSQL, integracion Resend/Cloudinary y despliegue productivo. |
| Nicolas Mella | Frontend Developer & UI/UX | Diseno de interfaces responsivas, mapa anatomico SVG interactivo, portal clinico, accesibilidad y generacion de reportes PDF. |
| Matias Saez | Mobile Developer & QA | Desarrollo multiplataforma en React Native/Expo, reproduccion multimedia, cola offline, analisis de datos y validacion E2E. |
