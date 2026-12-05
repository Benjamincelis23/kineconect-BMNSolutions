# KineConnect

 Plataforma Web y Móvil de Rehabilitación Kinésica  
**Descripción:** Plataforma HealthTech desarrollada para el proceso de Título (APT / Capstone) de Ingeniería en Informática, Duoc UC Sede Alameda (Equipo BMN Solutions — Grupo 7 | Profesor Guía: Felipe Krauss). Digitaliza la prescripción de ejercicios terapéuticos y el seguimiento clínico en rehabilitación kinésica ambulatoria, conectando a kinesiólogos y pacientes en tiempo real.

---
Plataforma Web y Móvil de Rehabilitación Kinésica  
**Descripción:** Plataforma HealthTech desarrollada para el proceso de Título (APT / Capstone) de Ingeniería en Informática, Duoc UC Sede Alameda (Equipo BMN Solutions — Grupo 7 | Profesor Guía: Felipe Krauss). Digitaliza la prescripción de ejercicios terapéuticos y el seguimiento clínico en rehabilitación kinésica ambulatoria, conectando a kinesiólogos y pacientes en tiempo real.

---

## Descripción General

**KineConnect** resuelve la brecha de seguimiento entre sesiones kinésicas mediante un ecosistema sincronizado de dos aplicaciones conectadas a una API centralizada:

* **Portal Web Clínico (`frontend/`):** Herramienta para el profesional kinesiólogo que permite gestionar fichas de pacientes, filtrar un catálogo terapéutico por 9 zonas anatómicas y 7 áreas clínicas, prescribir pautas personalizadas o reutilizar Plantillas Maestras, y monitorear alertas de dolor (Escala Visual Análoga —EVA—), esfuerzo percibido (Escala de Borg) y adherencia al tratamiento.
* **Aplicación Móvil del Paciente (`kineconnect-mobile/`):** Herramienta móvil que permite al paciente consultar sus pautas asignadas, ejecutar rutinas guiadas con apoyo audiovisual y funciones de accesibilidad adaptativa (lectura en voz alta, alto contraste y escalado de fuente), y reportar su sintomatología al finalizar cada sesión.

---

## Tecnologías Utilizadas

* **Lenguajes de programación:** Python 3, JavaScript (ES6+), TypeScript, HTML5, CSS3, SQL.
* **Frameworks y librerías:**
  * *Backend:* Django, Django REST Framework (DRF), SimpleJWT (autenticación mediante tokens Bearer), WhiteNoise, drf-spectacular (OpenAPI / Swagger).
  * *Frontend Web:* Vite, arquitectura modular en Vanilla JS, SVG anatómico interactivo, Web Speech API (TTS).
  * *Aplicación Móvil:* React Native, Expo, AsyncStorage (persistencia local y continuidad offline).
* **Base de datos:** PostgreSQL (instancia administrada en la nube con cifrado SSL).
* **Infraestructura Cloud y servicios externos:**
  * *Neon:* Alojamiento Serverless de PostgreSQL.
  * *Render:* Despliegue continuo del backend API REST y del portal web.
  * *Resend API:* Envío automatizado de correos transaccionales y credenciales temporales.
* **Control de versiones y herramientas:** Git, GitHub, Postman, Swagger UI.

---
## Instrucciones para Ejecutar el Proyecto Localmente

Para levantar el sistema completo en un entorno local se deben ejecutar los tres módulos de forma independiente (puedes revisar la configuración detallada de variables de entorno y solución de errores en [`GUIA_EJECUCION.md`](./GUIA_EJECUCION.md)):



```bash
### 1. Clonar el repositorio
git clone https://github.com/Benjamincelis23/kineconnect-BMNSolutions.git
cd kineconnect-BMNSolutions

2. Ejecutar Backend (backend/)
Bash
cd backend
python -m venv venv
# En Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# En Linux / macOS:
# source venv/bin/activate

pip install -r requirements.txt
python manage.py migrate
python manage.py poblar_datos
python manage.py runserver 0.0.0.0:8000
Disponible en [http://127.0.0.1:8000/](http://127.0.0.1:8000/).

3. Ejecutar Portal Web (frontend/)
En una segunda terminal desde la raíz del proyecto:

Bash
cd frontend
npm install
npm run dev
Disponible en http://localhost:5173/.

4. Ejecutar Aplicación Móvil (kineconnect-mobile/)
En una tercera terminal desde la raíz del proyecto:

Bash
cd kineconnect-mobile
npm install
npx expo start
Escanea el código QR con Expo Go en un dispositivo Android/iOS conectado a la misma red local, o presiona a / w para abrir en emulador o navegador.


kineconnect-BMNSolutions/
├── Fase 1/                  # Documentación inicial, levantamiento y requerimientos
├── Fase 2/                  # Diseño arquitectónico, modelado de datos y prototipos
├── Fase 3/                  # Evidencias de desarrollo, pruebas e informes finales
├── src-backend/             # API REST en Django + DRF, modelos clínicos y poblar_datos.py
├── src-frontend/            # Portal web del kinesiólogo (Vite + HTML/CSS/JS)
├── src-kineconnect-mobile/  # Aplicación móvil del paciente (React Native / Expo)
├── .gitignore               # Exclusión de entornos virtuales, node_modules y variables sensibles
└── readme.md                # Documentación principal del proyecto
