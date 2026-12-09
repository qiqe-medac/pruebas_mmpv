const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const RESULTS_DIR = path.join(ROOT, "resultados");
const RESULTS_FILE = path.join(RESULTS_DIR, "resultados.json");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml", ".webp": "image/webp"
};

function send(res, status, data, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(Buffer.isBuffer(data) ? data : (typeof data === "string" ? data : JSON.stringify(data)));
}

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); }
  catch { return fallback; }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  if (req.method === "GET" && url.pathname === "/api/exam") {
    const data = readJson(path.join(ROOT, "questions.json"), null);
    if (!data) return send(res, 500, { error: "No se puede leer questions.json" });
    return send(res, 200, data);
  }

  if (req.method === "POST" && url.pathname === "/api/results") {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > 1_000_000) req.destroy();
    });
    req.on("end", () => {
      try {
        const result = JSON.parse(body);
        if (!result || typeof result.student !== "string" || !Array.isArray(result.answers)) {
          return send(res, 400, { error: "Formato de resultado no válido" });
        }
        try {
          fs.mkdirSync(RESULTS_DIR, { recursive: true });
          const all = readJson(RESULTS_FILE, []);
          if (result.deliveryId && all.some(item => item.deliveryId === result.deliveryId)) {
            return send(res, 200, { ok: true, duplicate: true, savedIn: "local" });
          }
          all.push({ ...result, savedAt: new Date().toISOString() });
          const tempFile = `${RESULTS_FILE}.${process.pid}.${Date.now()}.tmp`;
          fs.writeFileSync(tempFile, JSON.stringify(all, null, 2), "utf8");
          fs.renameSync(tempFile, RESULTS_FILE);
          return send(res, 201, { ok: true, duplicate: false, savedIn: "local" });
        } catch (error) {
          console.error("No se pudo guardar el resultado local:", error);
          return send(res, 500, { error: "No se pudo guardar el resultado en el servidor" });
        }
      } catch {
        return send(res, 400, { error: "No se pudo procesar el resultado" });
      }
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/") {
    req.url = "/index.html";
  }

  if (req.method === "GET") {
    let requested;
    try { requested = decodeURIComponent(new URL(req.url, `http://${req.headers.host || "localhost"}`).pathname); }
    catch { return send(res, 400, "Solicitud no válida", "text/plain; charset=utf-8"); }
    const file = path.resolve(ROOT, "." + requested);
    if (!file.startsWith(ROOT + path.sep) && file !== path.join(ROOT, "index.html")) {
      return send(res, 403, "Acceso denegado", "text/plain; charset=utf-8");
    }
    fs.readFile(file, (err, content) => {
      if (err) return send(res, 404, "No encontrado", "text/plain; charset=utf-8");
      send(res, 200, content, MIME[path.extname(file).toLowerCase()] || "application/octet-stream");
    });
    return;
  }

  send(res, 405, { error: "Método no permitido" });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Examen disponible en http://localhost:${PORT}`);
});