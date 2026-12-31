const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = 8080;
const OUT_DIR = path.join(__dirname, "out");
const BACKUP_DIR = path.join(__dirname, "backups");

if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR);

const MIME = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "application/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
  ".txt": "text/plain",
};

function serveStatic(res, urlPath) {
  let filePath = path.join(OUT_DIR, urlPath);
  if (urlPath === "/" || urlPath === "") filePath = path.join(OUT_DIR, "index.html");
  else if (!path.extname(filePath)) filePath += ".html";

  if (!fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }

  const ext = path.extname(filePath);
  const mime = MIME[ext] || "application/octet-stream";
  const content = fs.readFileSync(filePath);
  res.writeHead(200, { "Content-Type": mime, "Cache-Control": "no-cache" });
  res.end(content);
}

const server = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === "POST" && req.url === "/api/backup") {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      try {
        const data = JSON.parse(body);
        const now = new Date();
        const timestamp = now.toISOString().slice(0, 10);
        const fileName = `backup-${timestamp}.json`;
        fs.writeFileSync(path.join(BACKUP_DIR, fileName), JSON.stringify(data, null, 2), "utf-8");
        fs.writeFileSync(path.join(BACKUP_DIR, "ultimo-backup.json"), JSON.stringify(data, null, 2), "utf-8");
        console.log(`  ✓ Backup guardado: ${fileName}`);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, file: fileName }));
      } catch {
        res.writeHead(400);
        res.end("Bad request");
      }
    });
    return;
  }

  if (req.method === "GET" && req.url === "/api/backup/check") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ available: true }));
    return;
  }

  serveStatic(res, req.url);
});

server.listen(PORT, "0.0.0.0", () => {
  const nets = require("os").networkInterfaces();
  let ip = "localhost";
  for (const iface of Object.values(nets)) {
    for (const cfg of iface) {
      if (cfg.family === "IPv4" && !cfg.internal) {
        ip = cfg.address;
        break;
      }
    }
  }
  console.log("");
  console.log("  ╔══════════════════════════════════════════╗");
  console.log("  ║         MI AGENDA 2027                   ║");
  console.log("  ╠══════════════════════════════════════════╣");
  console.log("  ║                                          ║");
  console.log("  ║  Servidor de backup activo               ║");
  console.log(`  ║  http://${ip}:${PORT}                    ║`);
  console.log("  ║                                          ║");
  console.log("  ║  Backups en: ./backups/                  ║");
  console.log("  ║  Pulsa Ctrl+C para parar                 ║");
  console.log("  ╚══════════════════════════════════════════╝");
  console.log("");
});
