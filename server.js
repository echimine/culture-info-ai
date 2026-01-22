import express from "express";

const app = express();
app.use(express.json());

// --- Basic Auth middleware (protège /api/*) ---
const BASIC_USER = process.env.BASIC_USER ?? "admin";
const BASIC_PASS = process.env.BASIC_PASS ?? "password";

function parseBasicAuth(headerValue) {
  // headerValue attendu: "Basic base64(user:pass)"
  if (!headerValue || typeof headerValue !== "string") return null;

  const [scheme, encoded] = headerValue.split(" ");
  if (scheme !== "Basic" || !encoded) return null;

  let decoded;
  try {
    decoded = Buffer.from(encoded, "base64").toString("utf8");
  } catch {
    return null;
  }

  const sepIndex = decoded.indexOf(":");
  if (sepIndex === -1) return null;

  const username = decoded.slice(0, sepIndex);
  const password = decoded.slice(sepIndex + 1);

  return { username, password };
}

function basicAuth(req, res, next) {
  const creds = parseBasicAuth(req.headers.authorization);

  const ok =
    creds &&
    creds.username === BASIC_USER &&
    creds.password === BASIC_PASS;

  if (!ok) {
    // Important pour Basic Auth: envoyer le challenge WWW-Authenticate
    res.set("WWW-Authenticate", 'Basic realm="api", charset="UTF-8"');
    return res.status(401).json({
      error: "Unauthorized",
      message: "Basic authentication required"
    });
  }

  // Optionnel : exposer l'utilisateur authentifié
  req.user = { username: creds.username };
  next();
}

app.use("/api", basicAuth);

// --- Routes ---
// GET /api/echo?foo=bar -> renvoie un objet correspondant aux paramètres query
app.get("/api/echo", (req, res) => {
  res.json({
    ok: true,
    method: "GET",
    user: req.user,
    query: req.query
  });
});

// POST /api/echo -> renvoie un objet correspondant au body JSON
app.post("/api/echo", (req, res) => {
  res.json({
    ok: true,
    method: "POST",
    user: req.user,
    body: req.body
  });
});

// Un endpoint santé non protégé (optionnel)
app.get("/health", (req, res) => {
  res.json({ ok: true });
});

const PORT = process.env.PORT ?? 3002;
app.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`);
  console.log(`Basic Auth user/pass = ${BASIC_USER}/${BASIC_PASS}`);
});
