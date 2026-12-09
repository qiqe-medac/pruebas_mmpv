const { put } = require("@vercel/blob");

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > 1_000_000) {
        const error = new Error("Payload demasiado grande");
        error.statusCode = 413;
        reject(error);
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(body || "{}"));
      } catch {
        reject(Object.assign(new Error("JSON no válido"), { statusCode: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function slug(value) {
  return String(value || "alumno")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "alumno";
}

function validateResult(result) {
  return result &&
    typeof result.student === "string" &&
    typeof result.exam === "string" &&
    typeof result.deliveryId === "string" &&
    Array.isArray(result.answers);
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Método no permitido" });
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    console.error("BLOB_READ_WRITE_TOKEN no está configurado");
    return res.status(500).json({ error: "El almacenamiento no está configurado" });
  }

  try {
    const result = await readJsonBody(req);
    if (!validateResult(result)) {
      return res.status(400).json({ error: "Formato de resultado no válido" });
    }

    const finished = result.finishedAt && !Number.isNaN(Date.parse(result.finishedAt))
      ? new Date(result.finishedAt)
      : new Date();
    const date = finished.toISOString().slice(0, 10);
    const studentSlug = slug(result.student);
    const pathname = `resultados/${date}_${studentSlug}_${result.deliveryId}.json`;

    try {
      await put(pathname, JSON.stringify({
        ...result,
        savedAt: new Date().toISOString()
      }, null, 2), {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: false,
        contentType: "application/json"
      });
    } catch (error) {
      const duplicate = error &&
        (error.code === "blob-already-exists" ||
          error.code === "BLOB_ALREADY_EXISTS" ||
          /already exists|overwrite/i.test(String(error.message)));
      if (!duplicate) throw error;
    }

    return res.status(201).json({ ok: true, savedIn: "blob", duplicate: false });
  } catch (error) {
    const status = error.statusCode || 500;
    if (status === 500) console.error("Error al guardar resultado en Vercel Blob:", error);
    return res.status(status).json({
      error: status === 413 ? "El resultado es demasiado grande" :
        status === 400 ? "No se pudo procesar el resultado" :
          "No se ha podido guardar el resultado"
    });
  }
};
