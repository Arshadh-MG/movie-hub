const http = require("http");
const fs = require("fs");
const fsp = require("fs/promises");
const path = require("path");

const root = __dirname;
const port = Number(process.env.PORT || 5173);
const host = process.env.HOST || "0.0.0.0";
const dataDir = path.join(root, "data_json");
const moviesFile = path.join(dataDir, "movies.json");
const sliderFile = path.join(dataDir, "slider.json");
const uploadDir = path.join(root, "uploads");

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mkv": "video/x-matroska",
  ".vtt": "text/vtt; charset=utf-8",
};

function send(res, status, body, type = "text/plain; charset=utf-8") {
  res.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": type.includes("application/json") ? "no-store" : "public, max-age=120",
  });
  res.end(body);
}

function sendJson(res, status, value) {
  send(res, status, JSON.stringify(value, null, 2), "application/json; charset=utf-8");
}

function parseUrl(req) {
  return new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
}

function safePath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0]);
  const requested = decoded.endsWith("/") ? `${decoded}index.html` : decoded;
  const filePath = path.normalize(path.join(root, requested));
  return filePath.startsWith(root) ? filePath : null;
}

async function readJson(filePath, fallback = []) {
  try {
    const raw = (await fsp.readFile(filePath, "utf8")).replace(/^\uFEFF/, "");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch (error) {
    if (error.code === "ENOENT") return fallback;
    throw error;
  }
}

async function writeJson(filePath, data) {
  await fsp.mkdir(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${Date.now()}.tmp`;
  await fsp.writeFile(tmp, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  await fsp.rename(tmp, filePath);
}

function receiveJson(req, maxBytes = 6 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.setEncoding("utf8");

    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > maxBytes) {
        reject(new Error("JSON body is too large"));
        req.destroy();
      }
    });

    req.on("end", () => {
      if (!body.trim()) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });

    req.on("error", reject);
  });
}

function normalizeMovie(movie) {
  const mapped = { ...movie };
  mapped.id = String(mapped.id);
  mapped["460p"] = mapped["460p"] || mapped.p460 || "";
  mapped["720p"] = mapped["720p"] || mapped.p720 || "";
  mapped["1080p"] = mapped["1080p"] || mapped.p1080 || "";
  delete mapped.p460;
  delete mapped.p720;
  delete mapped.p1080;
  return mapped;
}

function normalizeSlide(slide, index = 0) {
  const source = slide.url || slide.link || "";
  const match = String(source).match(/[?&](reward|id)=([^&#]+)/i);
  const rewardId = match ? decodeURIComponent(match[2]) : "";

  return {
    id: String(slide.id || index + 1),
    image: slide.image || "",
    url: rewardId ? `watch.html?reward=${rewardId}` : source,
  };
}

function nextId(items) {
  return String(items.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1);
}

async function handleUpload(req, res) {
  const fileName = req.headers["x-file-name"];
  if (!fileName) {
    sendJson(res, 400, { error: "Missing x-file-name header" });
    return;
  }

  const safeName = `${Date.now()}_${path.basename(fileName).replace(/[^a-zA-Z0-9_.-]/g, "_")}`;
  await fsp.mkdir(uploadDir, { recursive: true });
  const targetPath = path.join(uploadDir, safeName);
  const writeStream = fs.createWriteStream(targetPath);

  req.pipe(writeStream);

  writeStream.on("finish", () => {
    sendJson(res, 200, { url: `/uploads/${safeName}` });
  });

  writeStream.on("error", (err) => {
    console.error("Upload write stream error:", err);
    sendJson(res, 500, { error: err.message });
  });

  req.on("error", (err) => {
    console.error("Upload request error:", err);
    writeStream.end();
    fs.unlink(targetPath, () => {});
  });
}

async function handleMoviesApi(req, res, segments) {
  const id = segments[2] ? decodeURIComponent(segments[2]) : null;
  const movies = (await readJson(moviesFile)).map(normalizeMovie);

  if (req.method === "GET" && !id) {
    sendJson(res, 200, movies);
    return;
  }

  if (req.method === "GET" && id) {
    const movie = movies.find((item) => String(item.id) === String(id));
    sendJson(res, movie ? 200 : 404, movie || { error: "Movie not found" });
    return;
  }

  if (req.method === "POST" && !id) {
    const payload = normalizeMovie(await receiveJson(req));
    const created = { ...payload, id: nextId(movies) };
    movies.push(created);
    await writeJson(moviesFile, movies);
    sendJson(res, 201, created);
    return;
  }

  if (req.method === "PUT" && id) {
    const payload = normalizeMovie({ ...(await receiveJson(req)), id });
    const index = movies.findIndex((item) => String(item.id) === String(id));
    if (index === -1) {
      sendJson(res, 404, { error: "Movie not found" });
      return;
    }
    movies[index] = { ...movies[index], ...payload, id: String(id) };
    await writeJson(moviesFile, movies);
    sendJson(res, 200, movies[index]);
    return;
  }

  if (req.method === "DELETE" && id) {
    const next = movies.filter((item) => String(item.id) !== String(id));
    if (next.length === movies.length) {
      sendJson(res, 404, { error: "Movie not found" });
      return;
    }
    await writeJson(moviesFile, next);
    sendJson(res, 200, { ok: true });
    return;
  }

  sendJson(res, 405, { error: "Method not allowed" });
}

async function handleSliderApi(req, res, segments) {
  const id = segments[2] ? decodeURIComponent(segments[2]) : null;
  const slides = (await readJson(sliderFile)).map(normalizeSlide);

  if (req.method === "GET" && !id) {
    sendJson(res, 200, slides);
    return;
  }

  if (req.method === "POST" && !id) {
    if (slides.length >= 6) {
      sendJson(res, 400, { error: "Slider is capped at 6 slides" });
      return;
    }
    const payload = normalizeSlide({ ...(await receiveJson(req)), id: nextId(slides) }, slides.length);
    slides.push(payload);
    await writeJson(sliderFile, slides);
    sendJson(res, 201, payload);
    return;
  }

  if (req.method === "PUT" && id) {
    const index = slides.findIndex((item) => String(item.id) === String(id));
    if (index === -1) {
      sendJson(res, 404, { error: "Slide not found" });
      return;
    }
    slides[index] = normalizeSlide({ ...slides[index], ...(await receiveJson(req)), id }, index);
    await writeJson(sliderFile, slides);
    sendJson(res, 200, slides[index]);
    return;
  }

  if (req.method === "DELETE" && id) {
    const next = slides.filter((item) => String(item.id) !== String(id));
    if (next.length === slides.length) {
      sendJson(res, 404, { error: "Slide not found" });
      return;
    }
    await writeJson(sliderFile, next);
    sendJson(res, 200, { ok: true });
    return;
  }

  sendJson(res, 405, { error: "Method not allowed" });
}

async function handleApi(req, res) {
  const url = parseUrl(req);
  const segments = url.pathname.split("/").filter(Boolean);

  if (req.method === "GET" && url.pathname === "/api/health") {
    sendJson(res, 200, { ok: true, mode: "server" });
    return true;
  }

  if (req.method === "POST" && url.pathname === "/api/upload") {
    await handleUpload(req, res);
    return true;
  }

  if (segments[0] === "api" && segments[1] === "movies") {
    await handleMoviesApi(req, res, segments);
    return true;
  }

  if (segments[0] === "api" && segments[1] === "slider") {
    await handleSliderApi(req, res, segments);
    return true;
  }

  return false;
}

function serveStatic(req, res) {
  const filePath = safePath(req.url || "/");
  if (!filePath) {
    send(res, 403, "Forbidden");
    return;
  }

  fs.stat(filePath, (statError, stats) => {
    if (statError || !stats.isFile()) {
      send(res, 404, "Not found");
      return;
    }

    const type = mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": type });
    fs.createReadStream(filePath).pipe(res);
  });
}

http
  .createServer(async (req, res) => {
    try {
      const handled = await handleApi(req, res);
      if (handled) return;
      serveStatic(req, res);
    } catch (err) {
      console.error("Request failed:", err);
      sendJson(res, 500, { error: err.message || "Server error" });
    }
  })
  .listen(port, host, () => {
    console.log(`Beast Movies running at http://${host}:${port}/`);
  });
