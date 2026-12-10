# 🏉 Encuesta de Nutrición Deportiva Juvenil (Rugby y Deportes)

Aplicación web completa dirigida a deportistas adolescentes y sus familias, construida con **Node.js + Express + SQLite** y frontend en **HTML, CSS y JavaScript puro modular** (sin frameworks pesados ni `localStorage`).

Cuenta con **3 ventanas independientes** conectadas al servidor:

1. **`/encuesta`** — Interfaz *mobile-first* para jugadores/as y padres/madres.
   - Título dinámico tipo slideshow con frases de llamado a la acción.
   - Sorteo en servidor de **6 preguntas** (exactamente 1 por atributo de un banco de 18) con orden de preguntas y opciones mezclados.
   - El teléfono **nunca recibe cuál es la opción correcta**; toda la validación ocurre en el servidor.
   - Control anti-duplicado del lado del servidor mediante cookie `HttpOnly` firmada y registro en SQLite.
   - Pantalla final positiva y educativa sin exponer puntaje individual ni errores.

2. **`/admin`** — Panel de gestión responsive protegido con contraseña (`ADMIN_PASSWORD`).
   - Banco de **18 preguntas** agrupadas por los 6 atributos: `Energía`, `Fuerza`, `Velocidad`, `Resistencia`, `Recuperación` y `Concentración`.
   - Editor completo: texto, 4 opciones, selección visual en verde (`★`) de la respuesta correcta, porcentaje de peso (`%`), atributo asociado y estado activa/inactiva.
   - Alerta automática si algún atributo queda con menos de 1 pregunta activa.
   - Estadísticas por pregunta: **veces sorteada** y **% de acierto**.
   - Vista previa móvil de cada pregunta.
   - Listado de participantes con buscador, filtro por perfil, detalle de las **6 preguntas recibidas y sus respuestas**, y **exportación a CSV** compatible con Excel.
   - Reinicio de datos con **doble confirmación** (mantiene intacto el banco de preguntas).

3. **`/presentacion`** — Pantalla apaisada para TV o proyector (solo lectura, 100% anónima) con **todas las escenas unificadas en la portada**.
   - Se actualiza automáticamente **cada 5 segundos** (polling) y también en vivo mediante **SSE (Server-Sent Events)**.
   - Cabecera con título dinámico tipo slideshow y botones de control / pantalla completa (`F`).
   - **2 jóvenes deportistas en SVG animado lado a lado**: uno alimentado con las **respuestas correctas** (alto rendimiento, energía y medalla) y otro afectado por las **respuestas incorrectas** (fatiga, deshidratación y baja energía), acompañados por las 6 barras compactas tipo videojuego ponderadas desde `/admin`.
   - **Ranking de atributos**, mensaje educativo dinámico con consejos nutricionales breves y **gráficas con pelota de rugby** por pregunta (con rotación automática de bloques).
   - Barra inferior compacta con **Participantes en vivo**, **Jugadores/as**, **Padres/Madres** y **Nivel del Personaje**.

---

## 📁 Estructura del Proyecto

```text
sistema/
├── package.json
├── .env.example
├── .gitignore
├── README.md
├── data/                         # Base de datos SQLite generada automáticamente
├── src/
│   ├── server.js                 # Arranque del servidor, schema + seed inicial y cierre limpio
│   ├── app.js                    # Configuración de Express, estáticos y montaje de rutas
│   ├── config/
│   │   ├── env.js                # Variables de entorno (PORT, ADMIN_PASSWORD, SESSION_SECRET, DB_PATH)
│   │   └── attributes.js         # Metadatos, colores y consejos de los 6 atributos
│   ├── db/
│   │   ├── connection.js         # Conexión singleton SQLite (modo WAL + foreign_keys)
│   │   ├── schema.js             # Tablas: preguntas, sesiones, sesion_preguntas, respuestas
│   │   └── seed.js               # Banco inicial de 18 preguntas (3 por atributo)
│   ├── middleware/
│   │   ├── auth.js               # Cookies HttpOnly firmadas (admin y control de dispositivo)
│   │   ├── rateLimit.js          # Protección básica contra abuso en login y envíos
│   │   └── errorHandler.js       # Manejo centralizado de errores y 404
│   ├── repositories/
│   │   ├── preguntasRepo.js      # Consultas CRUD y estadísticas de preguntas
│   │   ├── sesionesRepo.js       # Sesiones, sorteo guardado y reinicio de datos
│   │   └── respuestasRepo.js     # Participantes con detalle y agregados anónimos
│   ├── services/
│   │   ├── encuestaService.js    # Sorteo 1-por-atributo, mezcla, validación y anti-duplicado
│   │   ├── adminService.js       # Gestión del banco, alertas, filtros y CSV
│   │   ├── presentacionService.js# Cálculo ponderado del personaje, niveles y consejos
│   │   └── sseService.js         # Difusión en tiempo real por Server-Sent Events
│   ├── routes/
│   │   ├── pagesRoutes.js        # /encuesta, /admin, /presentacion
│   │   ├── encuestaRoutes.js     # /api/encuesta/*
│   │   ├── adminRoutes.js        # /api/admin/*
│   │   └── presentacionRoutes.js # /api/presentacion/*
│   └── utils/
│       ├── shuffle.js            # Mezcla criptográfica Fisher-Yates
│       ├── validators.js         # Validación y sanitización en servidor
│       └── csv.js                # Generación CSV segura con BOM UTF-8
└── public/
    ├── css/                      # base.css, encuesta.css, admin.css, presentacion.css
    ├── js/
    │   ├── shared/               # api.js, slideshow.js, rugbyIcons.js
    │   ├── encuesta/             # main.js, ui.js, confetti.js
    │   ├── admin/                # main.js, preguntasTab.js, participantesTab.js, resetModal.js
    │   └── presentacion/         # main.js, characterSvg.js, charts.js, slides.js
    └── views/                    # encuesta.html, admin.html, presentacion.html
```

---

## ⚙️ Instalación Local

### Requisitos
- **Node.js 18 o superior** (probado con Node 22).

### Pasos
1. Ingresar a la carpeta del sistema e instalar dependencias:
   ```bash
   cd sistema
   npm install
   ```
2. Configurar variables de entorno copiando `.env.example` a `.env`:
   ```bash
   cp .env.example .env
   ```
   Editá `.env` y definí tu contraseña de administrador y una clave secreta larga:
   ```env
   PORT=3000
   ADMIN_PASSWORD=tu-clave-segura
   SESSION_SECRET=una-cadena-aleatoria-muy-larga-de-32-o-mas-caracteres
   DB_PATH=./data/nutricion_rugby.db
   NODE_ENV=development
   ```
3. Iniciar el servidor:
   ```bash
   npm start
   ```
   Al arrancar por primera vez, se crea automáticamente la base SQLite en `data/nutricion_rugby.db` con las 4 tablas (`preguntas`, `sesiones`, `sesion_preguntas`, `respuestas`) y el banco inicial de **18 preguntas**.

4. Abrir en el navegador:
   - Encuesta móvil: `http://localhost:3000/encuesta`
   - Panel admin: `http://localhost:3000/admin`
   - Presentación TV: `http://localhost:3000/presentacion`

---

## 🚀 Despliegue en Hosting

> **Importante sobre SQLite y HTTPS en producción:**
> - Guardá `DB_PATH` en una ruta persistente (`./data/nutricion_rugby.db` en Hostinger/VPS o `/data/nutricion_rugby.db` en discos montados).
> - Cambiá `SESSION_SECRET` por una cadena larga aleatoria en producción.

### Opción 1: Hostinger (Node.js Web App conectado a GitHub — Recomendado)
1. En **hPanel de Hostinger**, andá a **Sitios web → Agregar sitio web → Aplicación web Node.js** (o desde el panel de tu dominio).
2. Elegí **Importar repositorio Git** y conectá tu cuenta de GitHub seleccionando el repositorio **`rugby`** (rama `main`).
3. Configuración de despliegue:
   - **Versión de Node.js:** `20` o `22`
   - **Comando de compilación (Build Command):** `npm run build`
   - **Comando de inicio (Start Command):** `npm start`
   - **Directorio raíz:** `/` (raíz del repositorio)
4. Agregá las **Variables de entorno** en Hostinger:
   - `NODE_ENV=production`
   - `HOST=0.0.0.0`
   - `ADMIN_PASSWORD=Tosco2026` *(o la clave que prefieras)*
   - `SESSION_SECRET=<una-clave-secreta-larga-y-aleatoria>`
   - `DB_PATH=./data/nutricion_rugby.db`
   *(Hostinger inyecta `PORT` automáticamente; no hace falta forzarlo).*
5. Presioná **Desplegar (Deploy)** y activá el **SSL gratuito (HTTPS)** en tu dominio.
6. Rutas disponibles en tu dominio:
   - `https://tu-dominio.com/encuesta` (público / QR)
   - `https://tu-dominio.com/admin` (panel administrador)
   - `https://tu-dominio.com/presentacion` (TV modo libre)
   - `https://tu-dominio.com/envivo` (TV modo Kahoot interactivo)
   - `https://tu-dominio.com/julio` (control remoto simple móvil para el presentador)

### Opción 2: VPS Linux (Ubuntu / Debian) con PM2 + Nginx
1. Subí la carpeta `sistema/` al servidor (por Git o `scp`) e instalá dependencias:
   ```bash
   cd /var/www/rugby-encuesta
   npm ci --omit=dev
   cp .env.example .env
   nano .env   # Configurar ADMIN_PASSWORD, SESSION_SECRET, NODE_ENV=production
   ```
2. Ejecutá el servidor con **PM2**:
   ```bash
   npm install -g pm2
   pm2 start src/server.js --name rugby-encuesta
   pm2 save
   pm2 startup
   ```
3. Configurá **Nginx** como proxy inverso (incluyendo soporte SSE para `/api/presentacion/stream`):
   ```nginx
   server {
       listen 80;
       server_name tu-dominio.com;

       location / {
           proxy_pass http://127.0.0.1:3000;
           proxy_http_version 1.1;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
           proxy_buffering off;
           proxy_read_timeout 3600s;
       }
   }
   ```
4. Activá HTTPS gratuito con Certbot:
   ```bash
   sudo certbot --nginx -d tu-dominio.com
   ```

### Opción 2: Render / Railway (con disco persistente)
1. Subí el repositorio a GitHub.
2. Creá un nuevo **Web Service** apuntando al directorio `sistema/`:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
3. Agregá un **Persistent Disk / Volume** montado en `/data`.
4. Definí las variables de entorno en el panel del hosting:
   - `NODE_ENV=production`
   - `ADMIN_PASSWORD=<tu-contraseña-segura>`
   - `SESSION_SECRET=<clave-aleatoria-larga>`
   - `DB_PATH=/data/nutricion_rugby.db`

### Opción 3: Hosting compartido con cPanel (Setup Node.js App)
1. Subí los archivos de `sistema/` (sin `node_modules/` ni `.env`) a una carpeta de tu cuenta (ej. `rugby-sistema`).
2. En **cPanel → Setup Node.js App → Create Application**:
   - **Node.js version:** 18, 20 o 22
   - **Application mode:** Production
   - **Application root:** `rugby-sistema`
   - **Application startup file:** `src/server.js`
3. Agregá las variables de entorno (`ADMIN_PASSWORD`, `SESSION_SECRET`, `DB_PATH`, `NODE_ENV=production`) en la misma pantalla de cPanel.
4. Presioná **Run NPM Install** y luego **Restart**.

---

## 🔒 Privacidad y Seguridad
- Sin almacenamiento en `localStorage` ni `sessionStorage`.
- La presentación (`/presentacion`) y su API (`/api/presentacion/*`) son de solo lectura y jamás exponen nombres ni resultados individuales.
- La contraseña de administrador nunca se hardcodea en el frontend y se verifica con comparación en tiempo constante (`crypto.timingSafeEqual`).
- El celular del participante nunca recibe `opcion_correcta`; el servidor valida cada respuesta sobre el sorteo guardado en `sesion_preguntas`.
