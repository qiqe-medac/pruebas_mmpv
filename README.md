# Examen de aula

Aplicación de exámenes secuenciales desarrollada con HTML, CSS, JavaScript y Node.js. Conserva el modo local mediante `server.js` y puede desplegarse en Vercel con resultados privados en Vercel Blob.

## Requisitos

- Node.js 18 o superior.
- Una cuenta de Vercel solo para el despliegue en la nube.
- Una tienda Vercel Blob solo para el despliegue en la nube.

## Instalación

```bash
npm install
npm start
```

Abre `http://localhost:3000`.

Datos de prueba:

- Nombre: cualquier nombre.
- Código: `DAW2026`.

## Ejecución local

`npm start` ejecuta `server.js`. El servidor:

- sirve `index.html`, CSS y JavaScript;
- entrega `questions.json` desde `GET /api/exam`;
- guarda los resultados enviados a `POST /api/results` en `resultados/resultados.json`.

Los reintentos locales utilizan el mismo `deliveryId`, por lo que no crean resultados duplicados. El servidor crea la carpeta `resultados` si no existe.

## Configuración de preguntas

Edita `questions.json`.

Pregunta tipo test:

```json
{
  "id": "p1",
  "type": "test",
  "statement": "Enunciado",
  "image": "",
  "options": ["Opción A", "Opción B", "Opción C", "Opción D"],
  "correct": 2
}
```

`correct` es el índice de la opción correcta: 0=A, 1=B, 2=C, 3=D.

Pregunta escrita:

```json
{
  "id": "p2",
  "type": "written",
  "statement": "Escribe tu respuesta",
  "image": "",
  "placeholder": "Tu respuesta...",
  "modelAnswer": "Texto opcional de referencia"
}
```

`modelAnswer` es opcional. También se aceptan los nombres alternativos `model_answer` y `answerModel`. Una respuesta escrita no se califica automáticamente: queda pendiente de corrección manual.

## Despliegue en Vercel

1. Instala dependencias y crea el proyecto:

   ```bash
   npm install
   npx vercel
   ```

2. En el dashboard de Vercel, abre el proyecto y entra en **Storage**.
3. Crea o conecta una tienda Vercel Blob.
4. Vercel añadirá automáticamente `BLOB_READ_WRITE_TOKEN` al proyecto.
5. En **Settings > Environment Variables**, comprueba que `BLOB_READ_WRITE_TOKEN` está disponible para Production, Preview y Development según necesites.
6. Despliega:

   ```bash
   npx vercel --prod
   ```

No se necesitan credenciales en `app.js`, `index.html`, `questions.json` ni en el repositorio.

Las funciones están en:

- `api/exam.js`: devuelve `questions.json`.
- `api/results.js`: recibe una entrega y la escribe en Blob.

Las rutas públicas siguen siendo `/api/exam` y `/api/results`, por lo que no es necesario cambiar las llamadas `fetch()` del navegador.

## Almacenamiento privado en Blob

Cada entrega genera un archivo independiente con una ruta similar a:

```text
resultados/2026-12-09_juan-garcia_<deliveryId>.json
```

Los archivos se crean con `access: "private"` y sin sufijo aleatorio adicional. `deliveryId` evita sobrescribir entregas distintas y hace que un reintento de la misma entrega sea idempotente. El JSON conserva el nombre del alumno, el título, las fechas, todas las respuestas, incluidas las anuladas, y los datos del resumen y la puntuación.

No se generan enlaces públicos ni se envían enlaces de acceso al navegador.

## Consultar resultados en Vercel

1. Abre el proyecto en Vercel.
2. Entra en **Storage** y selecciona la tienda Blob conectada.
3. Busca los archivos dentro de la carpeta `resultados`.
4. Descarga el JSON desde el panel de gestión.

También pueden usarse las herramientas o API oficiales de Vercel Blob con permisos de lectura configurados.

## Control de cambio de pestaña o ventana

El cliente escucha `visibilitychange` y `blur`. `pendingAdvance` impide que ambos eventos anulen dos veces la misma pregunta:

1. La pregunta actual se registra como anulada.
2. Se muestra un aviso.
3. Al continuar, se muestra la pregunta siguiente.
4. Las respuestas anuladas no cuentan como respondidas ni como correctas.

## Revisión final

Al finalizar siempre se muestra:

- nombre del alumno;
- título del examen;
- total de preguntas;
- preguntas respondidas;
- preguntas anuladas;
- respuestas tipo test correctas;
- nota calculada sobre las preguntas tipo test;
- revisión de todas las preguntas en su orden original.

Las respuestas escritas permanecen azules como pendientes de corrección manual y muestran el texto introducido y la respuesta modelo cuando exista.

La revisión no desaparece aunque falle el guardado. Si ocurre un problema de conexión aparece un botón «Volver a intentar el guardado» que reutiliza el mismo identificador de entrega.

## Lista de comprobación

1. Ejecutar `npm install && npm start`.
2. Comprobar que se cargan las preguntas desde `/api/exam`.
3. Responder una pregunta test.
4. Responder una pregunta escrita.
5. Cambiar de pestaña y comprobar que la pregunta queda anulada una sola vez.
6. Finalizar y comprobar el resumen y la nota.
7. Comprobar todas las preguntas en la revisión.
8. Comprobar las respuestas test y escritas mostradas literalmente.
9. Comprobar que una escrita sin modelo requiere corrección manual.
10. Comprobar que `resultados/resultados.json` recibe una entrada local.
11. En Vercel, comprobar un JSON privado independiente por entrega.
12. Finalizar simultáneamente con dos alumnos y comprobar que existen dos archivos.
13. Comprobar que `BLOB_READ_WRITE_TOKEN` no aparece en archivos descargables ni en el historial de Git.

Las pruebas de creación real de archivos en Vercel Blob requieren acceso a un proyecto y credenciales de Vercel. Sin esas credenciales no puede afirmarse que se han realizado esas pruebas.
