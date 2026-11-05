# Nagore & Markel · web de la boda

Web móvil para que unos 50 invitados compartan fotos, firmen un libro de dedicatorias para los novios y jueguen a un quiz sobre ellos. Sin cuentas ni contraseñas: cada invitado escribe su nombre y apellidos al entrar.

- **Funciona ya en modo demostración** (sin Firebase): los datos se guardan solo en el navegador y la web lo indica en cada pantalla.
- **Modo real**: se activa al rellenar `.env.local` (Firebase + Cloudinary). Hasta entonces no se simula ninguna subida ni guardado en servidor.

---

## 1. Ejecutar en local

Requisitos: Node 22 o superior (probado con Node 23.6). El SDK `firebase@13` recomienda Node ≥ 24.12, así que en Vercel elige Node 24.

```bash
cd ~/developer/NagoreEtaMarkel
npm install
npm run dev            # http://localhost:3000  (modo demostración si no hay .env.local)
```

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` / `npm start` | Build de producción y servidor |
| `npm run lint` · `npm run typecheck` | ESLint · TypeScript |
| `npm test` | Pruebas unitarias (validación, clasificación del quiz con empates, corrección del quiz, firma de Cloudinary) |
| `npm run test:e2e` | Prueba de humo en Chrome headless contra `BASE_URL` (por defecto `http://localhost:3000`) |
| `npm run seed:quiz -- data/mis-preguntas.json [--replace]` | Importa preguntas del quiz a Firestore |

## 2. Qué incluye

| Sección | Funcionalidad |
|---|---|
| Bienvenida | Nombre + apellidos validados, guardados en `localStorage`; identidad técnica anónima invisible |
| Inicio | Título, saludo, collage de las últimas fotos, accesos al álbum, dedicatorias y quiz |
| Álbum | Dos categorías, subida múltiple, comentario opcional, compresión en el navegador, progreso por foto, reintento, errores claros, galería en mosaico con carga progresiva y paginada, filtro «Mías», visor a pantalla completa con deslizamiento, borrar mis fotos |
| Dedicatorias | Libro de firmas: escribir unas palabras a los novios (validación y contador), firmadas con el nombre, más recientes primero, borrar las propias, moderación opcional, tiempo real. Sin votos ni ranking |
| Quiz | Intro, 4 opciones, progreso, cronómetro, saltar entre preguntas, confirmación, resultado con % y tiempo, consulta posterior y clasificación final (aciertos y, a igualdad, menor tiempo) |
| Perfil | Cambiar nombre, ver mis límites, explicación de la identidad |
| Administración (`/admin`) | Configuración, moderar dedicatorias y fotos, crear/editar/borrar preguntas, control del quiz (abrir/cerrar, clasificación en vivo y publicada) y descarga de todas las fotos en ZIP |

## 3. Arquitectura

```
Navegador (Next.js, React)            Vercel Hobby (rutas /api, gratis)          Servicios
───────────────────────────           ──────────────────────────────────          ─────────
Firebase Auth anónima  ──token──▶     verifica token (firebase-admin)
Lee Firestore (solo lectura) ◀──────  escribe con transacciones ─────────────▶   Cloud Firestore (Spark)
Sube la foto comprimida ──firma──▶    firma la subida, aplica límites
        └──────────── subida directa ─────────────────────────────────────▶   Cloudinary Free
```

Principio clave: **el navegador nunca escribe en la base de datos**. Las reglas de Firestore niegan toda escritura de clientes. Escribir dedicatorias, subir fotos y responder el quiz pasa por `/api/*`, donde el servidor verifica el token, toma el autor del perfil guardado (no del formulario), valida y aplica límites dentro de transacciones.

```
src/
  app/                    páginas (/, /album, /dedicatorias, /quiz, /perfil, /admin) y rutas /api
  components/             interfaz por sección + ui/ (feedback, iconos, decoración)
  lib/
    data/                 capa de datos: repository.ts (interfaz), firebase-repository.ts, demo-repository.ts
    firebase/client.ts    inicialización del SDK cliente y auth anónima
    image/compress.ts     redimensionado + compresión JPEG en el navegador
    validation.ts         reglas compartidas cliente/servidor
    ranking.ts, quiz.ts   lógica pura del quiz (con pruebas)
  server/                 solo servidor: firebase-admin, auth, cloudinary, helpers de datos
firestore.rules · firestore.indexes.json · firebase.json
scripts/seed-quiz.ts · scripts/e2e-smoke.mjs · data/quiz-questions.example.json
tests/                    pruebas unitarias (node:test)
```

Cambiar de proveedor de datos o de fotos solo afecta a `src/lib/data/*` y `src/server/*`; los componentes no conocen Firebase ni Cloudinary.

## 4. Proveedores elegidos y por qué

Condiciones consultadas el 26/10/2026 en las páginas oficiales. Pueden cambiar; revísalas antes de la boda.

| Servicio | Plan | ¿Pide tarjeta? | Límites relevantes | Si se supera |
|---|---|---|---|---|
| **Firebase Auth** (anónima + Google para admin) | Spark | No | 50.000 usuarios activos al mes | — |
| **Cloud Firestore** | Spark | No | 1 GiB almacenado, 50.000 lecturas/día, 20.000 escrituras/día, 20.000 borrados/día, 10 GiB/mes de salida | Las operaciones fallan hasta el reinicio diario (medianoche hora del Pacífico ≈ 09:00 en España). **No cobra.** |
| **Cloudinary** | Free | No | 25 créditos/30 días móviles (1 crédito = 1 GB almacenado, 1 GB de transferencia o 1.000 transformaciones) | Avisa por email y, si no se actúa, desactiva la cuenta. **No cobra.** |
| **Vercel** | Hobby | No | Uso personal no comercial; 1 M invocaciones, 100 GB de transferencia, 4 h de CPU activa al mes | Se pausa el proyecto. **No cobra.** |

**Por qué no Firebase Storage:** desde el 03/02/2026 Cloud Storage for Firebase exige el plan Blaze, es decir, vincular una cuenta de facturación (aunque el uso siga siendo gratuito). Eso va contra la condición de no activar facturación. **Cloudinary Free** no pide tarjeta, genera miniaturas al vuelo y tiene margen de sobra para 500–1.000 fotos.

**Por qué no Firebase App Hosting / Cloud Functions:** ambos requieren Blaze. Las rutas `/api` de Next.js en Vercel Hobby hacen de backend gratuito.

**App Check:** no lo hemos activado. Es gratuito con reCAPTCHA v3, pero añade configuración en Google Cloud y puede bloquear a invitados con navegadores raros. Queda como mejora opcional.

## 5. Activar el modo real paso a paso

### 5.1 Firebase (plan Spark, sin facturación)

> **Estado (26/10/2026):** proyecto `nagore-eta-markel` creado en plan Spark, sin facturación. Ya están hechos la app web, Firestore en `eur3` (cuota gratuita), las reglas e índices desplegados y el acceso anónimo y con Google activado. Se comprobó que un invitado anónimo no puede escribir ni leer las preguntas. **Falta:** la clave de la cuenta de servicio (paso 5) y añadir el dominio de Vercel (paso 7).

1. En <https://console.firebase.google.com> crea el proyecto. **No** actives Google Analytics ni el plan Blaze.
2. **Authentication → Método de acceso:** activa **Anónimo**. Para la administración activa también **Google**.
3. **Firestore Database → Crear base de datos** en modo producción, región `eur3` o `europe-southwest1`.
4. **Configuración del proyecto → Tus apps → Web (</>)**: registra la app y copia `apiKey`, `authDomain`, `projectId`, `appId` y `messagingSenderId` en las variables `NEXT_PUBLIC_FIREBASE_*`.
5. **Configuración del proyecto → Cuentas de servicio → Generar nueva clave privada.** Del JSON copia `project_id`, `client_email` y `private_key` en `FIREBASE_*`. Guarda el JSON fuera del repositorio o bórralo.
6. Despliega reglas e índices (no tiene coste):
   ```bash
   npx firebase login
   npx firebase use --add          # elige tu proyecto
   npx firebase deploy --only firestore:rules,firestore:indexes
   ```
7. Cuando publiques la web, añade tu dominio `*.vercel.app` en **Authentication → Configuración → Dominios autorizados**. Lo necesita el inicio de sesión con Google de `/admin`.

### 5.2 Cloudinary (plan Free, sin tarjeta)
1. Regístrate en <https://cloudinary.com/users/register_free>.
2. En **Settings → API Keys** copia el *cloud name*, la *API key* y el *API secret* en `CLOUDINARY_*`.
3. Recomendado para proteger los créditos, en **Settings → Security**:
   - Activa **Strict transformations**. Tras subir la primera foto, marca como permitidas las dos transformaciones que usa la web (`c_limit,w_480,h_720/f_auto,q_auto` y `c_limit,w_1600,h_1600/f_auto,q_auto`). Así nadie puede generar versiones arbitrarias que gasten créditos.
   - En **Restricted media types**, restringe *Fetched URL*.

### 5.3 Variables de entorno
```bash
cp .env.example .env.local    # y rellénalo
```
`.env.example` explica cada variable. `.env.local` está en `.gitignore`. Las únicas variables públicas son las `NEXT_PUBLIC_*` de Firebase, que identifican el proyecto pero no son secretas. Los secretos (`FIREBASE_PRIVATE_KEY`, `CLOUDINARY_API_SECRET`) solo los lee el servidor.

### 5.4 Preguntas del quiz
- **Desde `/admin` → Quiz** (recomendado; es la primera pestaña):
  - **Nueva pregunta:** enunciado, 4 respuestas (pulsa la letra para marcar la correcta), explicación opcional, categoría y visible u oculta. «Guardar y añadir otra» encadena varias seguidas.
  - **Importar varias:** pega todas de golpe en texto plano, con una vista previa que avisa de los errores antes de importar. Formato:
    ```
    [Categoría opcional] ¿Pregunta?
    Respuesta incorrecta
    *Respuesta correcta
    Otra respuesta
    Otra más
    > Explicación opcional

    ¿Siguiente pregunta?
    ...
    ```
  - Editar, ocultar o mostrar, borrar y reordenar con las flechas.
  - **Reiniciar resultados:** borra los resultados guardados para que todos puedan volver a jugar (útil tras hacer pruebas).
  - Los cambios llegan a los invitados en unos 30 segundos.
- **Control del juego** (arriba en `/admin` → Quiz):
  1. **Abrir el quiz** cuando queráis que jueguen. Al abrirlo se oculta cualquier clasificación anterior.
  2. Mientras está abierto, la clasificación se ve en directo en el panel (solo la ven los administradores; se refresca cada 15 s).
  3. **Cerrar el quiz** para dejar de aceptar respuestas y **Publicar clasificación** para que todos la vean en `/quiz`. A los invitados les cambia la pantalla sola, sin recargar.
- **Cómo se ordena:** más aciertos primero; a igualdad de aciertos, quien tardó menos. El tiempo se mide **en el servidor** desde que el invitado pulsa «Empezar» hasta que entrega, así que no se puede falsear desde el navegador. Las preguntas no se envían hasta pulsar «Empezar», para que nadie pueda verlas antes de que corra el reloj. El cronómetro no se para si el invitado sale y vuelve.
- O bien
- Copia `data/quiz-questions.example.json` a `data/mis-preguntas.json`, edítalo y ejecuta `npm run seed:quiz -- data/mis-preguntas.json`. Las preguntas de ejemplo vienen con `"active": false`.

Cada pregunta tiene: enunciado, 4 opciones, `correctIndex`, explicación opcional, categoría, orden y activa/inactiva. La interfaz no cambia al añadir o borrar preguntas.

### 5.5 Administradores
Pon en `ADMIN_EMAILS` los emails de Google autorizados, separados por comas. En `/admin` pulsa «Entrar con Google». El servidor comprueba en cada petición que el token sea de Google, que el email esté verificado y que figure en la lista. No hay contraseñas en el código ni basta con conocer la ruta.

## 6. Desplegar gratis en Vercel Hobby

1. Sube el proyecto a un repositorio privado de GitHub. Comprueba antes que `.env.local` no se sube.
2. En <https://vercel.com/new> importa el repositorio con una cuenta **Hobby**. No inicies la prueba de Pro.
3. En **Settings → Environment Variables** añade las mismas variables que en `.env.local`. Para `FIREBASE_PRIVATE_KEY` pega el valor con los `\n`.
4. En **Settings → General → Node.js Version** elige 24.x.
5. Despliega. Usaremos el subdominio gratuito `https://<proyecto>.vercel.app`; no hace falta comprar dominio.
6. Añade ese dominio en los dominios autorizados de Firebase (5.1.7) y genera el QR con esa URL.

Vercel Hobby es solo para uso personal no comercial. Una boda entre amigos lo cumple mientras no haya anuncios ni pagos.

## 7. Seguridad

### Identidad: qué garantiza y qué no
- Cada navegador recibe un **usuario anónimo de Firebase** con un `uid` aleatorio y una sesión persistente. El `uid` lo emite Google en un token firmado que el servidor verifica, así que **nadie puede hacerse pasar por el `uid` de otro** ni modificar sus fotos, dedicatorias o resultados.
- **El nombre no se verifica.** Cualquiera puede escribir «Laura García». La web no lo presenta como identidad verificada.
- **Varios intentos por persona:** alguien que abra otro navegador o borre los datos obtiene un `uid` nuevo, con un quiz y un cupo de dedicatorias nuevos. Sin una identidad verificada (email, SMS, lista de invitados con código) es imposible impedirlo del todo. Con 50 invitados conocidos, el riesgo es bajo y visible.
- Si un invitado borra los datos del navegador, pierde la «propiedad» de sus publicaciones: no podrá borrarlas él, pero sí un administrador.

### Reglas y controles en el servidor
| Riesgo | Control |
|---|---|
| Borrar fotos o dedicatorias ajenas | Solo vía `/api`, que exige ser el autor; los administradores se comprueban en el servidor |
| Ver las respuestas del quiz | `quizQuestions` es ilegible para el cliente; la API entrega las preguntas sin la solución (y solo tras pulsar «Empezar») y corrige en el servidor. Un único intento si se guardan resultados |
| Cambiar resultados o el tiempo del quiz | Solo los escribe el servidor; `create` falla si ya existe. El inicio se guarda en `quizStarts` (ilegible para el cliente) y el tiempo se calcula en el servidor |
| Subir archivos enormes o vídeos | Navegador: tipo y ≤ 5 MB, compresión a ~300–600 KB. Servidor: firma de Cloudinary limitada a `jpg,png,webp`, `public_id` único dentro de la carpeta del usuario y sin sobrescribir. Antes de registrar la foto, el servidor comprueba el peso real (≤ `MAX_STORED_PHOTO_KB`) y borra la que no cumple |
| Superar el límite de fotos manipulando el formulario | Contadores por invitado en el servidor (20 fotos y 10 firmas extra para reintentos), tope global `MAX_TOTAL_PHOTOS` |
| Escrituras ilimitadas | Límites por invitado (fotos, dedicatorias), 15 s entre dedicatorias, 5 s entre cambios de nombre |
| Acceso a la administración | Google + email verificado + lista `ADMIN_EMAILS`, comprobado en cada petición |
| Reglas abiertas | `firestore.rules` deniega por defecto. Los clientes solo leen fotos visibles, dedicatorias publicadas (y las propias pendientes), su perfil y su resultado |

Cabeceras: `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy` y `noindex` para que los buscadores no indexen la web.

### Privacidad de las fotos
- **Quién las ve:** cualquiera que abra la web, es decir, quien tenga el enlace o el QR. Cualquier visitante obtiene una sesión anónima y puede leer el álbum.
- **El QR no es una protección.** Una URL difícil de adivinar tampoco: se puede reenviar, fotografiar o quedar en el historial.
- **Las URLs de Cloudinary son públicas:** quien tenga la URL de una imagen puede abrirla sin pasar por la web. Los nombres son aleatorios (24 caracteres hexadecimales) y no se listan, pero eso es oscuridad, no control de acceso. Las URLs privadas firmadas de Cloudinary requieren funciones de planes de pago.
- **Mejora posible sin coste:** pedir un «código de la boda» (impreso junto al QR) que el servidor compruebe antes de crear el perfil. Frena a curiosos, pero no a quien tenga el código.
- **Descargar todas las fotos:** en `/admin` → Fotos, «Descargar todas las imágenes» pide a `/api/admin/photos/export` la lista completa (no las 200 que se ven en la tabla), descarga los originales directamente desde Cloudinary en el navegador y los empaqueta en ZIP de ~100 MB (`boda/` y `recuerdos/`). Incluye las ocultas. No pasa por Netlify, así que no gasta su ancho de banda; sí gasta transferencia de Cloudinary (~1 crédito por GB de originales). La API de ZIP de Cloudinary no se usa porque el plan Free puede bloquear la descarga de archivos.
- **Cómo borrar todo después de la boda:**
  1. Descarga las fotos con el botón de `/admin` (o a mano: Cloudinary → Media Library → carpeta `nem` → seleccionar → *Download*; todas llevan la etiqueta `nagore-eta-markel`).
  2. Borra los archivos en Cloudinary: borrado masivo por carpeta o etiqueta.
  3. Borra las colecciones en Firestore desde la consola o con `npx firebase firestore:delete --all-collections` (irreversible).
  4. Opcional: elimina el proyecto de Vercel y el de Firebase.
- Se guardan solo nombre, apellidos, contenido publicado y contadores. No se piden emails ni teléfonos.

## 8. Estimación de costes

**No es una garantía de coste cero.** Es una estimación con supuestos explícitos. Como ningún servicio tiene tarjeta asociada, superar un límite **bloquea o degrada el servicio, pero no genera cargos**.

Supuestos: 50 invitados; foto comprimida de 400 KB de media; miniatura ~50 KB; vista grande ~250 KB; cada invitado recorre el álbum entero ~1,5 veces y abre el 20 % de las fotos en grande; 2–4 transformaciones por foto (miniatura y grande, y variantes de formato por `f_auto`).

| | 500 fotos | 1.000 fotos | 2.000 fotos |
|---|---|---|---|
| Almacenamiento original | 0,2 GB | 0,4 GB | 0,8 GB |
| + versiones derivadas en caché | ~0,35 GB | ~0,7 GB | ~1,4 GB |
| Transformaciones | 1.000–2.000 | 2.000–4.000 | 4.000–8.000 |
| Transferencia de imágenes | ~3 GB | ~6 GB | ~12,5 GB |
| **Créditos de Cloudinary (de 25)** | **~5–6** | **~9–11** | **~18–22 ⚠️** |
| Escrituras en Firestore (día de la boda) | ~2.500 | ~4.500 | ~8.500 (límite 20.000) |
| Lecturas en Firestore (día de la boda) | ~20–30 mil | ~25–40 mil | ~30–50 mil ⚠️ (límite 50.000) |
| Firestore almacenado | < 5 MB | < 10 MB | < 20 MB (límite 1 GiB) |
| Vercel (invocaciones de `/api`) | ~3.000 | ~5.000 | ~9.000 (límite 1 M/mes) |
| Funciones de backend de pago | 0 € | 0 € | 0 € |

Lectura de la tabla:
- **500–1.000 fotos:** muy dentro de los planes gratuitos.
- **2.000 fotos:** cerca del límite de Cloudinary si todos miran todo, y las lecturas de Firestore podrían rozar 50.000 en un día muy intenso. Medidas ya aplicadas: galería paginada de 24 en 24 sin tiempo real, caché de 60 s de la primera página, una única suscripción compartida para las dedicatorias, caché persistente de Firestore en el navegador y `MAX_TOTAL_PHOTOS=2500`. Si hiciera falta: bajar `MAX_TOTAL_PHOTOS` o el número de fotos por invitado desde `/admin`.
- Las lecturas de Firestore dependen mucho del comportamiento real, que no se puede predecir con precisión. Consulta el uso en Firebase → Uso y facturación durante la boda.
- **Vercel Image Optimization no se usa** (tiene solo 5.000 transformaciones/mes en Hobby); las miniaturas las genera Cloudinary.

Clasificación pedida:
- **Gratuito para el uso previsto:** Firebase Auth anónima y con Google.
- **Gratuito con límites:** Firestore (Spark), Cloudinary (Free), Vercel (Hobby).
- **Requiere activar facturación (descartado):** Firebase Storage, Cloud Functions, App Hosting (Blaze).
- **Puede generar cargos por exceso:** ninguno, siempre que no se vincule tarjeta ni se pase a Blaze o Pro.

## 9. Decisiones pendientes

- Fecha real de la boda: no se muestra ni hay cuenta atrás hasta conocerla.
- Preguntas definitivas del quiz.
- Quiz: ¿guardar resultados?, ¿mostrar la corrección?, ¿publicar la clasificación? Ahora: guardar sí, corrección sí, clasificación al final (botón «Publicar clasificación»). Todo se cambia en `/admin`.
- Moderación de dedicatorias: posterior (por defecto) o previa.
- Si añadir un «código de la boda» para frenar accesos de fuera.
- Cuándo descargar y borrar las fotos.

## 10. Limitaciones conocidas

- Identidad no verificada (ver §7). El quiz es justo entre personas de buena fe, no infalibles.
- El álbum no se actualiza solo: hay botón «Actualizar» y se refresca tras subir. Es una decisión de coste. Las dedicatorias sí son en tiempo real.
- El comentario se aplica a todas las fotos de una misma tanda.
- HEIC: el navegador debe poder decodificarlo. Safari y la galería del iPhone lo convierten solos; si no, se muestra un error claro.
- En modo demostración las fotos subidas viven solo en memoria y desaparecen al recargar.
- Las respuestas correctas reveladas a un invitado podrían compartirse con otro antes de que juegue. Si se quiere competir en serio, desactiva «Mostrar respuestas correctas» hasta el final.
- El inicio de sesión de administración vincula la cuenta de Google al usuario anónimo de ese navegador.

## 11. Pruebas contra los servicios reales

`npm run test:live` (con `next start` en marcha y `BASE_URL`) simula dos invitados contra Firebase y Cloudinary reales y lo borra todo al terminar. Pasa las 31 comprobaciones; resultado del 28/10/2026:

- Registro y validación del nombre.
- Dedicatorias: validación, publicación, límite de frecuencia, lectura por otros invitados y moderación cerrada a invitados.
- Nadie puede leer el perfil de otro ni borrar lo que no es suyo.
- El quiz no envía las respuestas al navegador.
- La administración está cerrada para invitados.
- Fotos: firma de subida; Cloudinary rechaza firmas manipuladas; registro, duplicados, miniatura optimizada (~20 KB) y borrado en Firestore y Cloudinary.

`E2E_LIVE=1 npm run test:e2e` recorre la interfaz en modo real (Chrome headless). Después hay que borrar a mano los invitados de prueba que crea.

**Sin probar todavía:** el inicio de sesión con Google en `/admin`. Necesita un navegador con interacción humana.
