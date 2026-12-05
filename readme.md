# KineConnect

**Nombre del proyecto:** KineConnect — Plataforma Web y Móvil de Rehabilitación Kinésica  
**Descripción:** Plataforma HealthTech desarrollada para el proceso de Título (APT / Capstone) de Ingeniería en Informática, Duoc UC Sede Alameda (Equipo BMN Solutions — Grupo 7 | Profesor Guía: Felipe Krauss). Digitaliza la prescripción de ejercicios terapéuticos y el seguimiento clínico en rehabilitación kinésica ambulatoria, conectando a kinesiólogos y pacientes en tiempo real.

---

## Descripción General

**KineConnect** resuelve la brecha de seguimiento entre sesiones kinésicas mediante un ecosistema sincronizado de dos aplicaciones conectadas a una API centralizada:

* **Portal Web Clínico (`src-frontend/`):** Herramienta para el profesional kinesiólogo que permite gestionar fichas de pacientes, filtrar un catálogo terapéutico por 9 zonas anatómicas y 7 áreas clínicas, prescribir pautas personalizadas o reutilizar Plantillas Maestras, y monitorear alertas de dolor (Escala Visual Análoga —EVA—), esfuerzo percibido (Escala de Borg) y adherencia al tratamiento.
* **Aplicación Móvil del Paciente (`src-kineconnect-mobile/`):** Herramienta móvil que permite al paciente consultar sus pautas asignadas, ejecutar rutinas guiadas con apoyo audiovisual y funciones de accesibilidad adaptativa (lectura en voz alta, alto contraste y escalado de fuente), y reportar su sintomatología al finalizar cada sesión.

---

## Tecnologías Utilizadas

* **Lenguajes de programación:** Python 3, JavaScript (ES6+), TypeScript, HTML5, CSS3, SQL.
* **Frameworks y librerías:**
  * *Backend:* Django, Django REST Framework (DRF), SimpleJWT (autenticación mediante tokens Bearer), WhiteNoise, drf-spectacular (OpenAPI / Swagger).
  * *Frontend Web:* Vite, arquitectura modular en Vanilla JS, SVG anatómico interactivo, Web Speech API (TTS).
  * *Aplicación Móvil:* React Native, Expo, `expo-video`, `expo-haptics`, `AsyncStorage` (persistencia local y continuidad offline).
* **Base de datos:** PostgreSQL (instancia administrada en la nube con cifrado SSL).
* **Infraestructura Cloud y servicios externos:**
  * *Neon:* Alojamiento Serverless de PostgreSQL.
  * *Render:* Despliegue continuo del backend API REST y del portal web.
  * *Resend API:* Envío automatizado de correos transaccionales y credenciales temporales.
* **Control de versiones y herramientas:** Git, GitHub, Postman, Swagger UI.

---

## Instrucciones para Ejecutar el Proyecto Localmente

Para levantar el sistema completo en un entorno local se deben ejecutar los tres módulos de forma independiente (puedes revisar la configuración detallada de variables de entorno y solución de errores en [`GUIA_EJECUCION.md`](./GUIA_EJECUCION.md)):

### 1. Clonar el repositorio

```bash
git clone https://github.com/Benjamincelis23/kineconnect-BMNSolutions.git
cd kineconnect-BMNSolutions
```

### 2. Ejecutar Backend (`src-backend/src/`)

```bash
cd src-backend/src
python -m venv venv
# En Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# En Linux / macOS:
# source venv/bin/activate

pip install -r requirements.txt
python manage.py migrate
python manage.py poblar_datos
python manage.py runserver 0.0.0.0:8000
```

Disponible en `http://127.0.0.1:8000/`.

### 3. Ejecutar Portal Web (`src-frontend/`)

En una segunda terminal desde la raíz del proyecto:

```bash
cd src-frontend
npm install
npm run dev
```

Disponible en `http://localhost:5173/`.

### 4. Ejecutar Aplicación Móvil (`src-kineconnect-mobile/`)

En una tercera terminal desde la raíz del proyecto:

```bash
cd src-kineconnect-mobile
npm install
npx expo start
```

Escanea el código QR con **Expo Go** en un dispositivo Android/iOS conectado a la misma red local, o presiona `a` / `w` para abrir en emulador o navegador.

---

## Integrantes del Equipo con sus Roles

| Integrante | Rol en el Proyecto | Responsabilidades Principales |
| :--- | :--- | :--- |
| **Benjamín Celis** | Product Owner & Full Stack Developer | Definición de alcance y arquitectura del sistema, desarrollo del Backend (Django/DRF), integración de servicios cloud (Neon, Render, Resend), accesibilidad transversal y gestión técnica del equipo. |
| **Nicolás Mella** | Frontend Developer & UI/UX Lead | Diseño de interfaz y experiencia de usuario (UI/UX) del portal web, implementación de vistas clínicas, selector anatómico interactivo y adaptación de modelos de datos en vista. |
| **Matías Sáez** | Mobile Developer & Data Lead | Desarrollo de la aplicación móvil en React Native/Expo, implementación de flujos de ejecución de ejercicios, almacenamiento local/offline y estructuración de datos. |

---

## Metodología de Trabajo del Equipo

El equipo organizó el desarrollo bajo el marco ágil **Scrum**, complementado con prácticas de **Kanban** y flujo continuo sobre **GitHub**:

* **Iteraciones y Entregables:** Trabajo dividido en sprints incrementales alineados con los hitos académicos del proceso de título (`Fase 1` de levantamiento, `Fase 2` de diseño y arquitectura, y `Fase 3` de implementación, pruebas y cierre).
* **Gestión Visual (Kanban):** Uso de tablero de tareas para priorizar el *Product Backlog*, desglosar historias de usuario con criterios de aceptación clínicos y controlar deuda técnica entre entregas.
* **Control de Versiones y Flujo Colaborativo:** Repositorio centralizado en GitHub (`main`) utilizando convenciones de commits semánticos (`feat`, `fix`, `chore`, `refactor`, `docs`), revisión cruzada entre los módulos Backend, Web y Mobile, y despliegue automatizado hacia Render.

---

## Arquitectura de la Solución

**KineConnect** implementa una **arquitectura cliente-servidor desacoplada de tres capas (Presentación, Lógica de Negocio y Persistencia)**, articulada mediante una **API RESTful centralizada** sobre protocolo HTTPS. Este diseño permite que el portal web clínico y la aplicación móvil del paciente operen de forma independiente mientras comparten un único núcleo transaccional, reglas de negocio unificadas y una fuente de verdad centralizada en la nube.

### 1. Capa de Presentación (Clientes Desacoplados)

* **Portal Web Clínico (`src-frontend/`):** Desarrollado en HTML5, CSS3 y JavaScript modular empaquetado con Vite. Está orientado al kinesiólogo y se comunica con el servidor mediante peticiones HTTP asíncronas autenticadas. Integra filtrado terapéutico mediante un modelo anatómico vectorial (SVG), gestión dinámica de pautas clínicas y un módulo transversal de accesibilidad web (síntesis de voz con Web Speech API, ajuste de contraste, escalado tipográfico y navegación completa por teclado).
* **Aplicación Móvil del Paciente (`src-kineconnect-mobile/`):** Desarrollada en React Native con Expo. Está orientada al paciente ambulatorio y consume los mismos endpoints REST que el portal web, adaptando la experiencia a dispositivos móviles. Incorpora almacenamiento local mediante `AsyncStorage` para preservar la sesión, preferencias de accesibilidad y continuidad operativa ante cortes breves de conectividad, además de guías paso a paso y registro estructurado de dolor (EVA) y esfuerzo percibido (Borg).

### 2. Capa de Lógica de Negocio y Servicios (`src-backend/`)

* **API REST Centralizada:** Construida en Python con **Django** y **Django REST Framework (DRF)**, desplegada en la nube sobre **Render** con servicio optimizado de archivos estáticos mediante **WhiteNoise**.
* **Autenticación y Seguridad:** Implementa seguridad sin estado (*stateless*) mediante **JSON Web Tokens (SimpleJWT)** con esquema `Bearer`, aplicando control de acceso basado en roles para aislar las operaciones clínicas del kinesiólogo (gestión de pacientes, catálogo y prescripción) de las operaciones del paciente (consulta de pautas vigentes y envío de reportes).
* **Contratos de Interfaz y Notificaciones:** Expone documentación estandarizada bajo **OpenAPI / Swagger** para asegurar contratos JSON consistentes con ambos clientes, e integra la API externa de **Resend** para el envío automatizado de notificaciones y credenciales temporales por correo electrónico.

### 3. Capa de Persistencia de Datos (Cloud Database)

* **Base de Datos Relacional:** Motor **PostgreSQL** administrado en **Neon Cloud** bajo conexiones cifradas con SSL (`sslmode=require`).
* **Modelado del Dominio Clínico:** Centraliza las entidades de usuarios, perfiles clínicos, catálogo terapéutico categorizado por 9 zonas anatómicas y 7 áreas clínicas, pautas prescritas, dosificaciones (series, repeticiones, tiempos de ejecución) y reportes de adherencia y sintomatología, asegurando integridad referencial y trazabilidad histórica en tiempo real.

### Flujo de Comunicación de Extremo a Extremo

1. El **kinesiólogo** inicia sesión en el **Portal Web**, obtiene su token JWT y prescribe una pauta terapéutica asociada a un paciente; el **Backend** valida las reglas clínicas y almacena la prescripción en **PostgreSQL (Neon)**.
2. El **paciente** ingresa desde la **Aplicación Móvil**, consulta sus rutinas activas desde la misma **API REST**, ejecuta los ejercicios y envía su reporte de sesión (dolor EVA, esfuerzo Borg y observaciones).
3. El **Backend** persiste el reporte y lo expone inmediatamente en la bandeja de monitoreo y triaje del **Portal Web**, cerrando el ciclo de seguimiento terapéutico en tiempo real.

---

## Estructura del Repositorio

```text
kineconnect-BMNSolutions/
├── Fase 1/                  # Documentación inicial, levantamiento y requerimientos
├── Fase 2/                  # Diseño arquitectónico, modelado de datos y prototipos
├── Fase 3/                  # Evidencias de desarrollo, pruebas e informes finales
├── src-backend/             # API REST en Django + DRF, modelos clínicos y poblar_datos.py
├── src-frontend/            # Portal web del kinesiólogo (Vite + HTML/CSS/JS)
├── src-kineconnect-mobile/  # Aplicación móvil del paciente (React Native / Expo)
├── .gitignore               # Exclusión de entornos virtuales, node_modules y variables sensibles
├── GUIA_EJECUCION.md        # Configuración de entorno, ejecución y solución de errores
└── readme.md                # Documentación principal del proyecto
```