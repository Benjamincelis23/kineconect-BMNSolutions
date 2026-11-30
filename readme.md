# KineConnect — Plataforma Web y Móvil de Rehabilitación Kinésica

**Proyecto de Título (APT / Capstone) — Ingeniería en Informática | Duoc UC — Sede Alameda**  
**Equipo de Desarrollo:** BMN Solutions (Grupo 7)  
**Estado:** En Producción | Django REST Framework | Vite + JS | React Native + Expo | PostgreSQL (Neon SSL)

**KineConnect** es un ecosistema HealthTech diseñado para digitalizar la prescripción de ejercicios terapéuticos, reemplazar las pautas estáticas en papel y entregar trazabilidad clínica en tiempo real entre el kinesiólogo y el paciente en rehabilitación domiciliaria.

---

## 1. Arquitectura del Sistema

El proyecto utiliza una arquitectura desacoplada cliente-servidor orientada a seguridad por roles, integridad relacional y operación resiliente sin conexión:

```text
[ Portal Web Clínico (Vite) ]   ──┐
                                  ├──► HTTPS / JSON + JWT ──► [ API REST Django (Render) ] ──► SSL ──► [ PostgreSQL (Neon) ]
[ App Android (Expo Offline) ]  ──┘
```

| Capa | Tecnologías Principales | Despliegue / Servicio |
| :--- | :--- | :--- |
| **Portal Web (Kinesiólogo)** | HTML5, CSS3, JavaScript (ES6+), Vite, Boxicons, SVG interactivo | Render Static Site |
| **App Móvil (Paciente)** | React Native, Expo (`expo-video`, `expo-haptics`), React Native Paper, AsyncStorage | Android (Expo / APK) |
| **Backend & API REST** | Python, Django, Django REST Framework, SimpleJWT, drf-spectacular | Render Web Service |
| **Base de Datos** | PostgreSQL (conexión cifrada SSL) | Neon Cloud |
| **Media & Notificaciones** | Cloudinary, WhiteNoise, Resend API | Cloud (SaaS) |

---

## 2. Funcionalidades Principales

### Portal Web Clínico (Rol Kinesiólogo)
* **Centro de Control Clínico (`inicio.html`):** KPIs en tiempo real, gráfico de los últimos 6 reportes EVA, adherencia semanal y bandeja de atención prioritaria.
* **Prescripción Biomecánica Interactiva (`crear_pauta.html`):** Mapa anatómico SVG interactivo (vista frontal y posterior), filtros por 7 áreas clínicas (*Rehabilitación General, Traumatología, Inmunología, Neurorehabilitación, Post-Operatorio, Cardiorrespiratorio y Adulto Mayor*), catálogo de 104 ejercicios terapéuticos, dosificación por repeticiones o segundos y modal dedicado de dosificación.
* **Pautas y Plantillas Maestras (`pautas.html`):** Gestión por pestañas (*Asignadas*, *Plantillas Maestras*, *Archivadas*), edición de protocolos reutilizables sin requerir paciente y archivado lógico que preserva el historial clínico.
* **Bandeja de Reportes y Triage (`mensajes.html`):** Priorización automática de alertas $\text{EVA} \ge 6$, visualización de esfuerzo Borg, síntomas reportados, respuestas clínicas rápidas y ajuste directo de pautas.
* **Gestión de Pacientes y Ficha PDF (`pacientes.html`):** Registro con validación de RUT chileno (Módulo 11) y Pasaporte, semáforo de inactividad ($> 3$ días sin sesiones), generación de credenciales temporales enviadas por correo (Resend) y exportación de Ficha de Evolución Clínica en PDF.
* **Accesibilidad Visual y Temas (`accesibilidad.js`):** Modo Oscuro/Claro persistente y panel de accesibilidad (tamaño de texto, alto contraste, botones amplios y reducción de animaciones).

### Aplicación Móvil Android (Rol Paciente)
* **Sesión Guiada:** Videos demostrativos alojados en Cloudinary, instrucciones posturales estructuradas, temporizador de sostén con cuenta previa (`3-2-1`) y cronómetro de descanso entre series con retroalimentación háptica.
* **Evaluación Post-Sesión y Seguridad Clínica (`EvaModal.js`):** Registro guiado en 3 pasos de dolor EVA (0–10), esfuerzo percibido Borg y síntomas, además de botón de detención por dolor agudo con alerta prioritaria y aviso de seguimiento asincrónico.
* **Adherencia y Modo Solo Consulta:** Seguimiento de meta semanal, paso automático a *Modo Solo Consulta* al cumplir la meta para repasar técnica sin sobreentrenamiento, y gráfico de evolución de dolor.
* **Arquitectura Offline-First:** Caché local y cola persistente en `AsyncStorage` que guarda reportes sin internet y sincroniza automáticamente al recuperar conexión.

---

## 3. Estructura del Repositorio

```text
kineconect-BMNSolutions/
├── backend/                     # API REST en Django + DRF
│   └── src/
│       ├── config/              # Configuración principal (settings, urls, wsgi)
│       ├── api/                 # Modelos, serializers, viewsets y management commands
│       ├── manage.py
│       └── requirements.txt
├── frontend/                    # Portal Web Clínico (Vite + Vanilla JS)
│   ├── public/
│   │   ├── css/style.css
│   │   └── js/
│   │       ├── accesibilidad.js
│   │       ├── api.js
│   │       ├── auth_guard.js
│   │       ├── crear_pautas.js
│   │       ├── layout.js
│   │       ├── paciente.js
│   │       └── pautas.js
│   ├── index.html               # Login JWT
│   ├── inicio.html              # Centro de Control Clínico
│   ├── crear_pauta.html         # Prescripción + Mapa Anatómico SVG
│   ├── ejercicios.html          # Catálogo de 104 ejercicios
│   ├── mensajes.html            # Bandeja de Reportes (Triage EVA)
│   ├── pautas.html              # Pautas y Plantillas Maestras
│   ├── pacientes.html           # Directorio y Ficha Clínica PDF
│   ├── package.json
│   └── vite.config.js
├── kineconect-mobile/           # App Móvil Android (React Native + Expo)
│   ├── src/
│   │   ├── components/          # EvaModal.js y componentes reutilizables
│   │   ├── context/             # AuthContext, AccessibilityContext
│   │   ├── screens/             # Home, PautaDetail, Progreso, Profile
│   │   └── services/            # Cliente API y cola offline
│   ├── App.js
│   └── package.json
├── Fase 1/                      # Documentación inicial y levantamiento de requerimientos
├── Fase 2/                      # Diseño arquitectónico y modelamiento UML
├── Fase 3/                      # Evidencias de pruebas, control de avance y cierre
└── README.md
```

---

## 4. Instalación y Ejecución en Local

### Requisitos Previos
* Python 3.11+
* Node.js 18+ y npm
* PostgreSQL (local o instancia en Neon)
* Expo Go (en dispositivo Android) o Android Studio Emulator

### 4.1 Clonar el repositorio
```bash
git clone https://github.com/Benjamincelis23/kineconect-BMNSolutions.git
cd kineconect-BMNSolutions
```

### 4.2 Backend (Django REST Framework)
```bash
cd backend/src
python -m venv venv

# Activar entorno virtual (Windows PowerShell)
.\venv\Scripts\Activate.ps1
# En Linux/macOS:
# source venv/bin/activate

pip install -r requirements.txt
```

Crea un archivo `.env` dentro de `backend/src/` con las siguientes variables:
```env
SECRET_KEY=tu_secret_key_segura
DEBUG=True
DATABASE_URL=postgresql://usuario:password@host/dbname?sslmode=require
ALLOWED_HOSTS=127.0.0.1,localhost
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
RESEND_API_KEY=re_xxxxxxxxx
CLOUDINARY_URL=cloudinary://api_key:api_secret@cloud_name
```

Aplica migraciones, carga el catálogo inicial de ejercicios y levanta el servidor:
```bash
python manage.py migrate
python manage.py poblar_datos
python manage.py runserver
```

La API quedará disponible en `http://127.0.0.1:8000/api/` y la documentación Swagger en `http://127.0.0.1:8000/api/docs/`.

### 4.3 Frontend Web Clínico (Vite)
En una nueva terminal desde la raíz del proyecto:
```bash
cd frontend
npm install
npm run dev
```

Abre `http://localhost:5173` en tu navegador. El cliente `api.js` detecta automáticamente `localhost` y apunta a `http://127.0.0.1:8000`.

### 4.4 Aplicación Móvil (React Native + Expo)
En una nueva terminal desde la raíz del proyecto:
```bash
cd kineconect-mobile
npm install
npx expo start
```

Escanea el código QR con **Expo Go** en Android o presiona `a` para abrir en el emulador.

---

## 5. Endpoints Principales de la API (`/api/`)

| Método | Endpoint | Descripción |
| :--- | :--- | :--- |
| `POST` | `/auth/login/` | Autenticación JWT y validación de rol (`KINE` / `PACIENTE`). |
| `POST` | `/token/refresh/` | Renovación automática del token de acceso. |
| `GET` | `/me/` | Datos del perfil autenticado. |
| `GET` | `/perfiles/mis-pacientes/` | Listado de pacientes vinculados al kinesiólogo. |
| `POST` | `/perfiles/registrar-paciente/` | Alta de paciente (RUT/Pasaporte) con clave temporal. |
| `GET` | `/ejercicios/` | Catálogo de 104 ejercicios terapéuticos y áreas clínicas. |
| `CRUD` | `/pautas/` | Gestión de pautas asignadas y plantillas maestras (con archivado lógico). |
| `GET` | `/pautas/resumen-clinico/` | KPIs consolidados e indicadores de inactividad. |
| `GET / POST` | `/feedback/` | Registro y consulta de reportes EVA, Borg y cumplimiento. |
| `PATCH` | `/feedback/{id}/responder/` | Envío de retroalimentación clínica del kinesiólogo al paciente. |

---

## 6. Equipo de Desarrollo — BMN Solutions (Grupo 7)

| Integrante | Rol en el Proyecto | Responsabilidades Principales |
| :--- | :--- | :--- |
| **Benjamín Celis** | Product Owner / Backend & Cloud | Arquitectura API REST, seguridad JWT, base de datos PostgreSQL, integración Resend/Cloudinary y despliegue productivo. |
| **Nicolás Mella** | Frontend Developer & UI/UX | Diseño de interfaces responsivas, mapa anatómico SVG interactivo, portal clínico, accesibilidad y generación de reportes PDF. |
| **Matías Sáez** | Mobile Developer & QA | Desarrollo multiplataforma en React Native/Expo, reproducción multimedia, cola offline, análisis 