# KineConnect — Plataforma Web y Móvil de Rehabilitación Kinésica

> **Proyecto de Título (APT / Capstone)** — Ingeniería en Informática | Duoc UC (Sede Alameda)  
> **Equipo de Desarrollo:** BMN Solutions (Grupo 7)  
> **Profesor Guía:** Felipe Krauss  

---

## Descripción del Proyecto

**KineConnect** es una plataforma HealthTech diseñada para digitalizar la prescripción de ejercicios terapéuticos y el seguimiento clínico en rehabilitación kinésica ambulatoria. El sistema conecta a los profesionales kinesiólogos con sus pacientes mediante dos interfaces sincronizadas a una API central:

1. **Portal Web Clínico (`frontend/`):** Permite al kinesiólogo gestionar fichas de pacientes, explorar un catálogo terapéutico filtrado por 9 zonas anatómicas y 7 áreas clínicas, prescribir pautas personalizadas (o reutilizar Plantillas Maestras) y monitorear en tiempo real alertas de dolor (EVA), esfuerzo percibido (Escala de Borg) y adherencia al tratamiento.
2. **Aplicación Móvil del Paciente (`kineconnect-mobile/`):** Permite al paciente visualizar sus rutinas prescritas, ejecutar ejercicios guiados con apoyo multimedia y accesibilidad adaptativa (lectura por voz, contraste, escalado tipográfico), y reportar su sintomatología tras cada sesión.

---

## Tecnologías Utilizadas

| Capa / Ámbito | Tecnologías |
| :--- | :--- |
| **Backend & API REST** | Python 3, Django, Django REST Framework (DRF), SimpleJWT (Autenticación Bearer), WhiteNoise, drf-spectacular / Swagger (OpenAPI) |
| **Frontend Web** | HTML5, CSS3, JavaScript (ES6+), Vite, SVG Anatómico Interactivo, Web Speech API (TTS) |
| **Aplicación Móvil** | React Native, Expo, JavaScript / TypeScript, AsyncStorage (soporte offline) |
| **Base de Datos** | PostgreSQL (Alojada en Neon Cloud con conexión SSL) |
| **Cloud, Despliegue y Servicios** | Render (Hosting Backend y Web), Neon (PostgreSQL Serverless), Resend API (Notificaciones transaccionales y credenciales temporales por correo) |
| **Control de Versiones** | Git y GitHub |

---

## Arquitectura de la Solución

**KineConnect** implementa una **arquitectura cliente-servidor desacoplada de tres capas (Presentación, Lógica de Negocio y Persistencia)**, articulada mediante una **API RESTful centralizada** sobre protocolo HTTPS. Este diseño permite que dos clientes independientes —el portal web clínico y la aplicación móvil del paciente— compartan un único núcleo transaccional, reglas de negocio unificadas y una fuente de verdad centralizada en la nube.

### 1. Capa de Presentación (Clientes Desacoplados)
* **Portal Web Clínico (`frontend/`):** Desarrollado en HTML5, CSS3 y JavaScript modular (ES6+) empaquetado con Vite. Está orientado al kinesiólogo y consume los endpoints de la API mediante peticiones asíncronas (`fetch`) autenticadas. Incorpora visualización interactiva basada en SVG anatómico para el filtrado terapéutico, generación dinámica de pautas y un motor transversal de accesibilidad web (síntesis de voz mediante Web Speech API, perfiles de contraste y navegación por teclado).
* **Aplicación Móvil del Paciente (`kineconnect-mobile/`):** Desarrollada en React Native con Expo. Está orientada al paciente ambulatorio y consume los mismos endpoints REST que el portal web, adaptando la presentación a dispositivos móviles. Incluye persistencia local ligera mediante `AsyncStorage` para resguardar preferencias de accesibilidad, sesión y continuidad operativa ante intermitencias de conectividad, además de guías interactivas y captura estructurada de sintomatología (Escala Visual Análoga de dolor —EVA— y escala de esfuerzo percibido de Borg).

### 2. Capa de Lógica de Negocio y Servicios (`backend/`)
* **API REST Centralizada:** Construida en Python utilizando **Django** y **Django REST Framework (DRF)**, desplegada en la nube sobre **Render** con servicio optimizado de archivos estáticos mediante **WhiteNoise**.
* **Seguridad y Control de Acceso:** La autenticación se gestiona sin estado (*stateless*) mediante **JSON Web Tokens (SimpleJWT)** con esquema de autorización `Bearer`, aplicando permisos basados en roles para separar las operaciones clínicas del kinesiólogo (gestión de pacientes, catálogo y prescripción) de las acciones del paciente (consulta de pautas activas y registro de ejecuciones).
* **Documentación y Contratos de Interfaz:** Los endpoints están documentados bajo el estándar **OpenAPI / Swagger**, asegurando contratos de datos predecibles en formato JSON entre el backend y ambos clientes.
* **Integración de Mensajería Transaccional:** El backend se comunica vía API externa con **Resend** para el envío automatizado de notificaciones clínicas, credenciales temporales y alertas operativas por correo electrónico.

### 3. Capa de Persistencia de Datos (Cloud Database)
* **Motor Relacional:** Base de datos **PostgreSQL** alojada de forma administrada en **Neon Cloud** bajo conexiones cifradas con SSL (`sslmode=require`).
* **Modelado Clínico:** Centraliza las entidades del dominio —usuarios y perfiles clínicos, catálogo terapéutico categorizado por 9 zonas anatómicas y 7 áreas clínicas, pautas prescritas, dosificaciones (series, repeticiones, tiempos) y reportes de adherencia/dolor—, garantizando integridad referencial y trazabilidad histórica en tiempo real.

### Flujo de Comunicación de Extremo a Extremo
1. El **kinesiólogo** inicia sesión en el **Portal Web**, recibe su token JWT y prescribe una pauta terapéutica asociada a un paciente; el **Backend** valida las reglas de negocio y persiste la prescripción en **PostgreSQL (Neon)**.
2. El **paciente** accede desde la **App Móvil**, consulta sus rutinas vigentes desde la misma **API REST**, ejecuta los ejercicios y envía su reporte de sesión (dolor EVA, esfuerzo Borg y observaciones).
3. El **Backend** almacena el registro clínico y lo deja disponible de forma inmediata en la bandeja de monitoreo y triaje del **Portal Web**, cerrando el ciclo de seguimiento terapéutico en tiempo real.

---

## Estructura del Repositorio

```text
kineconnect-BMNSolutions/
├── Fase 1/                  # Documentación inicial, levantamiento y requerimientos
├── Fase 2/                  # Diseño arquitectónico, modelado de datos y prototipos
├── Fase 3/                  # Evidencias de desarrollo, pruebas e informes finales
├── backend/                 # API REST en Django + DRF, modelos clínicos y poblar_datos.py
├── frontend/                # Portal web del kinesiólogo (Vite + HTML/CSS/JS)
├── kineconnect-mobile/      # Aplicación móvil del paciente (React Native / Expo)
├── GUIA_EJECUCION.md        # Guía detallada para levantar Back, Front y Mobile localmente
└── README.md                # Documentación principal del proyecto
