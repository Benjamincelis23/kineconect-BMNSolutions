# Guía de Ejecución y Despliegue — KineConnect

Esta guía detalla la configuración de variables de entorno, la ejecución paso a paso de los tres módulos de **KineConnect** y la solución de errores frecuentes en entorno local.

---

## 1. Requisitos Previos

* **Python 3.11+** (para `src-backend/`)
* **Node.js 18+** y **npm** (para `src-frontend/` y `src-kineconnect-mobile/`)
* **PostgreSQL** local o acceso a la instancia cloud en **Neon**
* **Expo Go** instalado en un dispositivo Android/iOS (o emulador Android Studio)

---

## 2. Variables de Entorno

### Backend (`src-backend/src/.env`)
Crea un archivo `.env` dentro de `src-backend/src/` con las siguientes claves:

```env
SECRET_KEY=clave-secreta-django-kineconnect
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1,0.0.0.0
DATABASE_URL=postgresql://usuario:password@host-neon.aws.neon.tech/kineconnect?sslmode=require
RESEND_API_KEY=re_tu_api_key_de_resend
DEFAULT_FROM_EMAIL=onboarding@resend.dev
```

### Aplicación Móvil (`src-kineconnect-mobile/src/constants/config.js`)
Verifica que `API_URL` apunte a tu servidor en Render o a la IP local de tu PC en la misma red Wi-Fi (ej. `http://192.168.1.X:8000/api`).

---

## 3. Ejecución Paso a Paso

### Paso 1: Backend API REST (`src-backend/src/`)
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
* **API Base:** `http://127.0.0.1:8000/api/`
* **Documentación Swagger:** `http://127.0.0.1:8000/api/schema/swagger-ui/`
* **Panel Administrativo:** `http://127.0.0.1:8000/admin/`

### Paso 2: Portal Web Clínico (`src-frontend/`)
```bash
cd src-frontend
npm install
npm run dev
```
* **Portal Web:** `http://localhost:5173/`

### Paso 3: Aplicación Móvil (`src-kineconnect-mobile/`)
```bash
cd src-kineconnect-mobile
npm install
npx expo start
```

---

## 4. Solución de Problemas Frecuentes

* **Error de conexión desde Expo Go:** Asegúrate de iniciar Django con `0.0.0.0:8000` (no solo `localhost`) y que el teléfono y el PC estén en la misma red Wi-Fi.
* **Error SSL en PostgreSQL (Neon):** Verifica que la cadena `DATABASE_URL` incluya el parámetro `?sslmode=require` al final.
* **Archivos multimedia no cargan en producción:** Ejecuta `python manage.py collectstatic --noinput` para que WhiteNoise sirva los videos y recursos estáticos.