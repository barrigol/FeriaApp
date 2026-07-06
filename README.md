# Feria del Sábado — versión hosteada

Misma app, pero corriendo en tu propio link (gratis) con datos guardados en
una base de datos real (Firebase), en vez de depender de Claude.

## 1. Crear el proyecto de Firebase (gratis)

1. Ve a https://console.firebase.google.com y crea un proyecto nuevo (nombre
   sugerido: `feria-del-sabado`). No necesitas tarjeta de crédito para el
   plan gratuito (Spark).
2. Dentro del proyecto, ve a **Compilación > Realtime Database** y crea una
   base de datos. Elige la región más cercana (ej. `us-central1`).
   - Cuando pregunte por las reglas de seguridad, parte en **modo bloqueado**
     (las ajustamos en el paso 3).
3. Ve a **Compilación > Authentication > Sign-in method** y habilita el
   proveedor **Anónimo**. Esto le da a cada celular una identidad mínima sin
   pedirles que creen una cuenta ni una contraseña.
4. Ve a **Configuración del proyecto** (ícono de engranaje) > pestaña
   **General**, baja hasta "Tus apps", y crea una **app web** (ícono `</>`).
   Ponle el nombre que quieras. Firebase te va a mostrar un bloque de
   configuración (`firebaseConfig`) con varias líneas — los vas a necesitar
   en el paso 4.

## 2. Reglas de la base de datos

Ve a **Realtime Database > Reglas** y reemplázalas por esto:

```json
{
  "rules": {
    ".read": "auth != null",
    ".write": "auth != null"
  }
}
```

Esto significa: cualquiera que abra la app y quede autenticado (aunque sea
de forma anónima) puede leer y escribir. No hay una contraseña por producto,
pero tampoco es un dato 100% público en internet — es el mismo nivel de
privacidad que tenía el link de Claude que compartías con Paloma.

## 3. Configurar el proyecto localmente

Necesitas tener [Node.js](https://nodejs.org) instalado (cualquier versión
reciente, 18 o superior).

```bash
cd feria-app-firebase
npm install
cp .env.example .env
```

Abre `.env` y pega los valores que te dio Firebase en el paso 1.4. Por
ejemplo:

```
VITE_FIREBASE_API_KEY=AIzaSy...
VITE_FIREBASE_AUTH_DOMAIN=feria-del-sabado.firebaseapp.com
VITE_FIREBASE_DATABASE_URL=https://feria-del-sabado-default-rtdb.firebaseio.com
VITE_FIREBASE_PROJECT_ID=feria-del-sabado
VITE_FIREBASE_STORAGE_BUCKET=feria-del-sabado.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123456789:web:abc123
```

Prueba que funcione en tu computador:

```bash
npm run dev
```

Abre el link que te muestra (normalmente `http://localhost:5173`). Debería
verse igual que la versión de Claude, pero ahora guardando en Firebase.

## 4. Subirlo gratis a Vercel

1. Sube esta carpeta a un repositorio de GitHub (puede ser privado).
2. Ve a https://vercel.com, crea una cuenta gratis con tu GitHub, y elige
   **"Add New... > Project"**, seleccionando ese repositorio.
3. Vercel detecta que es un proyecto Vite automáticamente. Antes de darle a
   "Deploy", abre la sección **Environment Variables** y agrega las mismas
   7 variables que pusiste en tu `.env`.
4. Dale a **Deploy**. En un par de minutos tendrás un link tipo
   `https://feria-del-sabado.vercel.app` — ese es el que le mandas a Paloma.

**Alternativa: Netlify.** El proceso es prácticamente igual: conectas el
repo en https://netlify.com, agregas las mismas variables de entorno en
**Site settings > Environment variables**, y el comando de build es
`npm run build` con carpeta de salida `dist`.

## 5. Uso diario

Ya no dependen de esta conversación de Claude para nada — el link de Vercel
(o Netlify) es permanente y gratis mientras Firebase se mantenga dentro del
plan gratuito (que es muy generoso para el uso de dos personas: miles de
lecturas/escrituras gratis al día).

Si en algún momento quieren agregarle funciones nuevas, tráeme de vuelta
este código y seguimos iterando sobre él.
