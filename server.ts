import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;
const API_BASE_URL = "https://api-precioautos.nucolab.cl";

// Helper to get API Key
function getApiKey(): string {
  return process.env.CAR_PRICES_API_KEY || process.env.X_API_KEY || process.env.API_KEY || "";
}

// Global logger middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// JSON parsing
app.use(express.json());

// API: Health Check (forwarded to external API or local check)
app.get("/api/health", async (req, res) => {
  try {
    const response = await fetch(`${API_BASE_URL}/health`);
    const data = await response.json();
    res.json({
      local: { status: "ok" },
      external: data,
      apiKeyConfigured: !!getApiKey(),
    });
  } catch (error: any) {
    res.status(502).json({
      status: "error",
      message: "No se pudo conectar con la API externa de precios de autos.",
      error: error.message,
      apiKeyConfigured: !!getApiKey(),
    });
  }
});

// API Middleware to check API key
const checkApiKeyMiddleware = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const apiKey = getApiKey();
  if (!apiKey) {
    return res.status(401).json({
      error: "API_KEY_MISSING",
      message: "La clave API de Precios de Autos no está configurada en el servidor. Por favor, agregue 'CAR_PRICES_API_KEY' en el panel de secretos de Google AI Studio.",
    });
  }
  next();
};

// API: Catalog
app.get("/api/catalog", checkApiKeyMiddleware, async (req, res) => {
  try {
    const apiKey = getApiKey();
    const response = await fetch(`${API_BASE_URL}/catalog`, {
      headers: {
        "X-API-Key": apiKey,
        "Accept": "application/json",
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      return res.status(response.status).json({
        error: "API_ERROR",
        message: `Error desde la API externa: ${response.status}`,
        details: errorText,
      });
    }

    const data = await response.json();
    res.json(data);
  } catch (error: any) {
    res.status(500).json({
      error: "SERVER_ERROR",
      message: "Error interno al procesar el catálogo de vehículos.",
      details: error.message,
    });
  }
});

// API: Market Price
app.get("/api/market-price", checkApiKeyMiddleware, async (req, res) => {
  const { make, model, year, mileage_km, mileage_window } = req.query;

  if (!make || !model || !year || !mileage_km) {
    return res.status(400).json({
      error: "MISSING_PARAMETERS",
      message: "Faltan parámetros requeridos: make, model, year, mileage_km.",
    });
  }

  try {
    const apiKey = getApiKey();
    const queryParams = new URLSearchParams({
      make: String(make),
      model: String(model),
      year: String(year),
      mileage_km: String(mileage_km),
    });

    if (mileage_window) {
      queryParams.append("mileage_window", String(mileage_window));
    }

    const response = await fetch(`${API_BASE_URL}/market-price?${queryParams.toString()}`, {
      headers: {
        "X-API-Key": apiKey,
        "Accept": "application/json",
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      return res.status(response.status).json({
        error: "API_ERROR",
        message: `Error consultando precio: ${response.status}`,
        details: errorText,
      });
    }

    const data = await response.json();
    res.json(data);
  } catch (error: any) {
    res.status(500).json({
      error: "SERVER_ERROR",
      message: "Error interno al obtener el precio de mercado.",
      details: error.message,
    });
  }
});

// API: Segments
app.get("/api/segments", checkApiKeyMiddleware, async (req, res) => {
  const { make, since_year } = req.query;

  try {
    const apiKey = getApiKey();
    const queryParams = new URLSearchParams();
    if (make) queryParams.append("make", String(make));
    if (since_year) queryParams.append("since_year", String(since_year));

    const response = await fetch(`${API_BASE_URL}/segments?${queryParams.toString()}`, {
      headers: {
        "X-API-Key": apiKey,
        "Accept": "application/json",
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      return res.status(response.status).json({
        error: "API_ERROR",
        message: `Error consultando segmentos: ${response.status}`,
        details: errorText,
      });
    }

    const data = await response.json();
    res.json(data);
  } catch (error: any) {
    res.status(500).json({
      error: "SERVER_ERROR",
      message: "Error interno al obtener los segmentos.",
      details: error.message,
    });
  }
});

// API: Monthly Average
app.get("/api/monthly-average", checkApiKeyMiddleware, async (req, res) => {
  const { make, model, model_year } = req.query;

  if (!make || !model || !model_year) {
    return res.status(400).json({
      error: "MISSING_PARAMETERS",
      message: "Faltan parámetros requeridos: make, model, model_year.",
    });
  }

  try {
    const apiKey = getApiKey();
    const queryParams = new URLSearchParams({
      make: String(make),
      model: String(model),
      model_year: String(model_year),
    });

    const response = await fetch(`${API_BASE_URL}/market-price/monthly-average?${queryParams.toString()}`, {
      headers: {
        "X-API-Key": apiKey,
        "Accept": "application/json",
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      return res.status(response.status).json({
        error: "API_ERROR",
        message: `Error consultando promedio mensual: ${response.status}`,
        details: errorText,
      });
    }

    const data = await response.json();
    res.json(data);
  } catch (error: any) {
    res.status(500).json({
      error: "SERVER_ERROR",
      message: "Error interno al obtener promedios mensuales.",
      details: error.message,
    });
  }
});

// Start and Integrate Vite Middlewares
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
