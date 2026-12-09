const fs = require("fs");
const path = require("path");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Método no permitido" });
  }

  try {
    const file = path.join(process.cwd(), "questions.json");
    const data = JSON.parse(await fs.promises.readFile(file, "utf8"));
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json(data);
  } catch (error) {
    console.error("No se pudo leer questions.json:", error);
    return res.status(500).json({ error: "No se puede leer la configuración del examen" });
  }
};
