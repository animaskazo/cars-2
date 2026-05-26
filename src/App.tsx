import { useEffect, useState } from "react";
import { CatalogItem, MarketPriceResponse, MonthlyAverageItem, HealthResponse } from "./types";
import { formatCLP, formatMileage } from "./utils/format";
import { MonthlyChart } from "./components/MonthlyChart";
import { SegmentsExplorer } from "./components/SegmentsExplorer";
import {
  Car,
  Search,
  Sliders,
  AlertTriangle,
  CheckCircle,
  HelpCircle,
  TrendingUp,
  BarChart2,
  Calendar,
  Layers,
  Database,
  ArrowRight,
  Sparkles,
  RefreshCw,
  Gauge,
} from "lucide-react";

export default function App() {
  // Backend health state
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [checkingHealth, setCheckingHealth] = useState<boolean>(true);

  // Catalog State
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState<boolean>(true);
  const [errorCatalog, setErrorCatalog] = useState<string | null>(null);

  // Filter Form State
  const [selectedMake, setSelectedMake] = useState<string>("");
  const [selectedModel, setSelectedModel] = useState<string>("");
  const [selectedYear, setSelectedYear] = useState<number>(2024);
  const [mileageKm, setMileageKm] = useState<number>(50000);
  const [mileageWindow, setMileageWindow] = useState<number | undefined>(undefined);

  // Form autocomplete searches
  const [makeSearch, setMakeSearch] = useState<string>("");
  const [modelSearch, setModelSearch] = useState<string>("");

  // Result State
  const [priceResult, setPriceResult] = useState<MarketPriceResponse | null>(null);
  const [monthlyHistory, setMonthlyHistory] = useState<MonthlyAverageItem[]>([]);
  const [loadingPrice, setLoadingPrice] = useState<boolean>(false);
  const [errorPrice, setErrorPrice] = useState<string | null>(null);

  // Quick selections to make the UI look alive
  const popularMakes = [
    "Chevrolet",
    "Hyundai",
    "Nissan",
    "Suzuki",
    "Toyota",
    "Kia",
    "Peugeot",
    "Mazda",
  ];

  // Load Health and Catalog on Mount
  useEffect(() => {
    checkBackendHealth();
    fetchCatalog();
  }, []);

  const checkBackendHealth = async () => {
    try {
      setCheckingHealth(true);
      const res = await fetch("/api/health");
      const data = await res.json();
      setHealth(data);
    } catch (err) {
      console.error("Health check error:", err);
      setHealth({
        local: { status: "error" },
        apiKeyConfigured: false,
      });
    } finally {
      setCheckingHealth(false);
    }
  };

  const fetchCatalog = async () => {
    try {
      setLoadingCatalog(true);
      setErrorCatalog(null);
      const res = await fetch("/api/catalog");

      if (!res.ok) {
        if (res.status === 401) {
          throw new Error("API_KEY_MISSING");
        }
        throw new Error(`Error de servidor: ${res.status}`);
      }

      const data = await res.json();
      setCatalog(data.items || []);
    } catch (err: any) {
      console.error("Error fetching catalog:", err);
      if (err.message === "API_KEY_MISSING") {
        setErrorCatalog("API_KEY_MISSING");
      } else {
        setErrorCatalog(err.message || "No se pudo cargar el catálogo de vehículos.");
      }
    } finally {
      setLoadingCatalog(false);
    }
  };

  // Derive unique makes sorted
  const uniqueMakes: string[] = Array.from(new Set<string>(catalog.map((i) => i.make))).sort();

  // Derive models matching selected make
  const modelsForSelectedMake: string[] = selectedMake
    ? Array.from(
        new Set<string>(
          catalog.filter((i) => i.make.toLowerCase() === selectedMake.toLowerCase()).map((i) => i.model)
        )
      ).sort()
    : [];

  // Handle Make Selection
  const handleMakeSelect = (make: string) => {
    setSelectedMake(make);
    setMakeSearch(""); // Clear search to keep it clean
    setSelectedModel(""); // Reset model when make changes
    setPriceResult(null); // Clear previous computation
    setMonthlyHistory([]);
    setErrorPrice(null);
  };

  // Handle Model Selection
  const handleModelSelect = (model: string) => {
    setSelectedModel(model);
    setModelSearch(""); // Clear search
    setPriceResult(null); // Clear previous computation
    setMonthlyHistory([]);
    setErrorPrice(null);
  };

  // Pre-fill selected segment from coverage table
  const handleSelectSegment = (make: string, model: string, year: number, mileage: number) => {
    setSelectedMake(make);
    setSelectedModel(model);
    setSelectedYear(year);
    setMileageKm(mileage);
    setPriceResult(null);
    setMonthlyHistory([]);
    setErrorPrice(null);
    
    // Auto submit calculation with loaded values
    triggerValuation(make, model, year, mileage, mileageWindow);
  };

  // Primary action to perform valuation
  const triggerValuation = async (
    makeValue = selectedMake,
    modelValue = selectedModel,
    yearValue = selectedYear,
    mileageValue = mileageKm,
    windowValue = mileageWindow
  ) => {
    if (!makeValue || !modelValue || !yearValue) {
      setErrorPrice("Por favor complete todos los datos requeridos.");
      return;
    }

    setLoadingPrice(true);
    setErrorPrice(null);

    try {
      // 1. Fetch current Valuation
      const valQuery = new URLSearchParams({
        make: makeValue,
        model: modelValue,
        year: String(yearValue),
        mileage_km: String(mileageValue),
      });

      if (windowValue !== undefined) {
        valQuery.append("mileage_window", String(windowValue));
      }

      const pricePromise = fetch(`/api/market-price?${valQuery.toString()}`).then(async (res) => {
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || `No se pudo obtener la tasación. Código ${res.status}`);
        }
        return res.json();
      });

      // 2. Fetch Historical Averages
      const histQuery = new URLSearchParams({
        make: makeValue,
        model: modelValue,
        model_year: String(yearValue),
      });

      const historyPromise = fetch(`/api/monthly-average?${histQuery.toString()}`).then(async (res) => {
        if (!res.ok) {
          // If history is missing we still proceed without breaking primary price calculation
          console.warn("No monthly history dataset found for this model.");
          return [];
        }
        return res.json();
      });

      // Execute both in parallel
      const [priceData, historyData] = await Promise.all([pricePromise, historyPromise]);

      setPriceResult(priceData);
      setMonthlyHistory(historyData || []);
    } catch (err: any) {
      console.error("Valuation query error:", err);
      setErrorPrice(
        err.message || "El servidor no respondió. Revise que la API key sea válida para esta consulta."
      );
    } finally {
      setLoadingPrice(false);
    }
  };

  // Filter makes matching search
  const filteredMakes = uniqueMakes.filter((m) =>
    m.toLowerCase().includes(makeSearch.toLowerCase())
  );

  // Filter models matching search
  const filteredModels = modelsForSelectedMake.filter((m) =>
    m.toLowerCase().includes(modelSearch.toLowerCase())
  );

  return (
    <div className="min-h-screen w-full bg-white text-black font-sans flex flex-col box-border border-8 border-black selection:bg-black selection:text-white">
      {/* Header */}
      <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between px-8 py-6 border-b-2 border-black bg-white gap-4">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-black flex items-center justify-center">
            <span className="text-white font-black text-xl font-display">P</span>
          </div>
          <h1 className="text-2xl font-black tracking-tighter uppercase font-display">PRECIOAUTOS.CL</h1>
        </div>
        <div className="flex flex-wrap items-center gap-6 text-[10px] font-mono">
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${health?.apiKeyConfigured ? "bg-black" : "bg-red-600 animate-pulse"}`}></div>
            <span className="font-bold uppercase tracking-widest">
              SYSTEM: {health?.apiKeyConfigured ? "OK" : "WARNING"}
            </span>
          </div>
          <span className="font-bold uppercase tracking-widest border border-black px-2.5 py-1">v2.4.0</span>
        </div>
      </header>

      {/* Main Layout Container */}
      <main className="w-full p-6 md:p-10 flex-grow grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column - Valuation Form and Results (Span 5) */}
        <section className="lg:col-span-5 flex flex-col gap-6">
          <div className="border-2 border-black bg-white p-6 rounded-none relative">
            {/* Absolute accent element */}
            <div className="absolute top-0 right-0 bg-black text-white font-mono text-[9px] px-2 py-0.5 font-bold uppercase tracking-widest">
              COTIZADOR
            </div>

            <h2 className="text-xs font-black uppercase tracking-[0.2em] text-black mb-6">
              PARÁMETROS DE BÚSQUEDA
            </h2>

            {/* ERROR IF API KEY IS MISSING */}
            {(errorCatalog === "API_KEY_MISSING" || (health && !health.apiKeyConfigured)) && (
              <div id="missing-key-banner" className="mb-6 p-4 border border-neutral-900 bg-neutral-50 rounded-none text-neutral-900">
                <div className="flex gap-2.5">
                  <AlertTriangle size={18} className="text-neutral-900 flex-shrink-0" />
                  <div className="text-xs font-mono">
                    <p className="font-bold uppercase tracking-wide mb-1">[ ACCESO RESTRINGIDO ]</p>
                    <p className="leading-relaxed mb-3">
                      No se detectó la clave de API requerida. Es necesario configurar el token para interactuar con la base de datos de precios.
                    </p>
                    <p className="font-bold text-[11px] mb-1">INSTRUCCIONES DE CONFIGURACIÓN:</p>
                    <ol className="list-decimal pl-4 space-y-1 text-neutral-600 text-[10px]">
                      <li>Ve a la pestaña de <b>Settings / Secrets</b> en el panel derecho de AI Studio.</li>
                      <li>Agrega un secreto con el nombre exacto: <code className="bg-neutral-200 px-1 py-0.5 font-bold">CAR_PRICES_API_KEY</code></li>
                      <li>Pega tu API Key de <code className="bg-neutral-200 px-1 py-0.5 font-bold">api-precioautos.nucolab.cl</code> como valor.</li>
                      <li>Presiona "Guardar" y recarga la aplicación en el navegador.</li>
                    </ol>
                    <button
                      id="retry-health-btn"
                      onClick={() => {
                        checkBackendHealth();
                        fetchCatalog();
                      }}
                      className="mt-4 flex items-center gap-1.5 bg-neutral-950 text-white px-3 py-1 text-[10px] hover:bg-neutral-800 uppercase tracking-widest font-bold transition-all"
                    >
                      <RefreshCw size={10} />
                      Verificar Conexión Ahora
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* MARCA (MAKE) SELECTION FIELD */}
            <div className="mb-6">
              <label htmlFor="make-dropdown-select" className="block text-[10px] font-black uppercase tracking-[0.2em] text-neutral-400 mb-1.5">
                1. Selección de Marca *
              </label>

              {loadingCatalog ? (
                <div className="h-9 w-full bg-neutral-100 animate-pulse border border-neutral-200"></div>
              ) : errorCatalog && errorCatalog !== "API_KEY_MISSING" ? (
                <div className="p-2.5 border border-red-900 text-red-950 bg-red-50 text-[11px] font-mono">
                  No se pudo cargar el catálogo. {errorCatalog}
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Select + Quick search layout */}
                  <div className="relative">
                    <select
                      id="make-dropdown-select"
                      value={selectedMake}
                      onChange={(e) => handleMakeSelect(e.target.value)}
                      className="w-full text-sm font-mono font-black border-b-2 border-black bg-white py-2 rounded-none focus:outline-none appearance-none"
                    >
                      <option value="">-- SELECCIONE UNA MARCA --</option>
                      {uniqueMakes.map((make) => (
                        <option key={make} value={make}>
                          {make}
                        </option>
                      ))}
                    </select>
                    <div className="absolute inset-y-0 right-0 flex items-center pr-1 pointer-events-none text-black font-black">
                      ↓
                    </div>
                  </div>

                  {/* Autocomplete Input */}
                  <div className="relative">
                    <input
                      id="make-search-input"
                      type="text"
                      placeholder="Escribe para filtrar..."
                      value={makeSearch}
                      onChange={(e) => setMakeSearch(e.target.value)}
                      className="w-full text-[11px] font-mono border-b border-neutral-300 py-1.5 focus:outline-none focus:border-black bg-transparent rounded-none placeholder-neutral-400 font-bold"
                    />
                    <Search size={11} className="absolute right-1 top-2 text-neutral-400" />
                  </div>

                  {/* Filtered chips matches */}
                  {makeSearch && filteredMakes.length > 0 && (
                    <div id="filtered-makes-dropdown" className="border-2 border-black bg-white p-1 max-h-32 overflow-y-auto font-mono text-[11px] space-y-0.5">
                      {filteredMakes.slice(0, 8).map((make) => (
                        <button
                          key={make}
                          type="button"
                          onClick={() => handleMakeSelect(make)}
                          className="w-full text-left px-2 py-1 hover:bg-black hover:text-white transition-colors"
                        >
                          {make}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Popular chips shortcut */}
              <div className="flex flex-wrap gap-1 mt-3">
                {popularMakes.map((m) => {
                  const isSelected = selectedMake.toLowerCase() === m.toLowerCase();
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleMakeSelect(m)}
                      className={`text-[9px] font-mono px-2 py-0.5 border ${
                        isSelected 
                          ? "bg-black text-white border-black" 
                          : "bg-white text-neutral-600 border-neutral-300 hover:border-black font-medium"
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* MODELO (MODEL) SELECTION FIELD */}
            <div className="mb-6">
              <label htmlFor="model-dropdown-select" className="block text-[10px] font-black uppercase tracking-[0.2em] text-neutral-400 mb-1.5">
                2. Selección de Modelo *
              </label>

              <div className="space-y-3">
                <div className="relative">
                  <select
                    id="model-dropdown-select"
                    value={selectedModel}
                    onChange={(e) => handleModelSelect(e.target.value)}
                    disabled={!selectedMake}
                    className="w-full text-sm font-mono font-black border-b-2 border-black bg-white py-2 rounded-none focus:outline-none appearance-none disabled:opacity-40 disabled:border-neutral-300 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <option value="">
                      {!selectedMake ? "-- SELECCIONE MARCA --" : "-- SELECCIONE MODELO --"}
                    </option>
                    {modelsForSelectedMake.map((model) => (
                      <option key={model} value={model}>
                        {model}
                      </option>
                    ))}
                  </select>
                  <div className="absolute inset-y-0 right-0 flex items-center pr-1 pointer-events-none text-black font-black">
                    ↓
                  </div>
                </div>

                {selectedMake && (
                  <>
                    <div className="relative">
                      <input
                        id="model-search-input"
                        type="text"
                        placeholder="Escribe para filtrar..."
                        value={modelSearch}
                        onChange={(e) => setModelSearch(e.target.value)}
                        className="w-full text-[11px] font-mono border-b border-neutral-300 py-1.5 focus:outline-none focus:border-black bg-transparent rounded-none placeholder-neutral-400 font-bold"
                      />
                      <Search size={11} className="absolute right-1 top-2 text-neutral-400" />
                    </div>

                    {/* Filtered models list dropdown for autocomplete */}
                    {modelSearch && filteredModels.length > 0 && (
                      <div id="filtered-models-dropdown" className="border-2 border-black bg-white p-1 max-h-32 overflow-y-auto font-mono text-[11px] space-y-0.5">
                        {filteredModels.map((model) => (
                          <button
                            key={model}
                            type="button"
                            onClick={() => handleModelSelect(model)}
                            className="w-full text-left px-2 py-1 hover:bg-black hover:text-white transition-colors"
                          >
                            {model}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* AÑO DE FABRICACIÓN (YEAR) */}
            <div className="mb-6">
              <label htmlFor="year-select" className="block text-[10px] font-black uppercase tracking-[0.2em] text-neutral-400 mb-1.5">
                3. Año de Fabricación *
              </label>
              <div className="relative">
                <select
                  id="year-select"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="w-full text-sm font-mono font-black border-b-2 border-black bg-white py-2 rounded-none focus:outline-none appearance-none"
                >
                  {Array.from({ length: 18 }, (_, i) => 2026 - i).map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 flex items-center pr-1 pointer-events-none text-black font-black">
                  ↓
                </div>
              </div>
            </div>

            {/* KILOMETRAJE TARGET (MILEAGE) */}
            <div className="mb-6">
              <div className="flex justify-between items-center mb-1">
                <label htmlFor="mileage-range" className="block text-[10px] font-black uppercase tracking-[0.2em] text-neutral-400">
                  4. Kilometraje Objetivo *
                </label>
                <div className="text-[10px] font-mono font-black bg-black text-white px-2 py-0.5">
                  {formatMileage(mileageKm)}
                </div>
              </div>

              {/* Precise input box */}
              <div className="relative mb-3">
                <input
                  id="mileage-precise-input"
                  type="number"
                  min="0"
                  max="500000"
                  step="1000"
                  value={mileageKm}
                  onChange={(e) => setMileageKm(Math.max(0, Number(e.target.value)))}
                  className="w-full text-sm font-mono font-black border-b-2 border-black px-1 py-1.5 focus:outline-none bg-transparent"
                  placeholder="Ej: 50000"
                />
                <span className="absolute right-1 top-2.5 text-[9px] text-neutral-400 font-mono font-bold uppercase tracking-wider">
                  KM TARGET
                </span>
              </div>

              {/* Slider selector */}
              <input
                id="mileage-range"
                type="range"
                min="0"
                max="250000"
                step="5000"
                value={mileageKm > 250000 ? 250000 : mileageKm}
                onChange={(e) => setMileageKm(Number(e.target.value))}
                className="w-full accent-black cursor-pointer bg-neutral-200 h-1"
              />

              {/* Fast presets buttons */}
              <div className="flex justify-between mt-2.5 flex-wrap gap-1">
                {[15000, 30000, 60000, 100000, 150000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setMileageKm(preset)}
                    className={`text-[9px] font-mono px-2 py-1 border ${
                      mileageKm === preset
                        ? "bg-black text-white border-black"
                        : "bg-white text-neutral-600 border-neutral-300 hover:border-black font-semibold"
                    }`}
                  >
                    {preset === 15000 ? "15k (Semi)" : `${preset / 1000}k`}
                  </button>
                ))}
              </div>
            </div>

            {/* AVANZADO: RANGO VENTANA (MILEAGE WINDOW) */}
            <div className="border-t border-neutral-200 pt-4 mt-6">
              <details className="group">
                <summary className="text-[10px] font-black uppercase tracking-[0.2em] text-neutral-400 cursor-pointer select-none outline-none list-none flex justify-between items-center hover:text-black">
                  <span className="flex items-center gap-1.5">
                    CONFIGURACIÓN AVANZADA (VENTANA)
                  </span>
                  <span className="transition-transform group-open:rotate-180 font-black">+</span>
                </summary>
                
                <div className="pt-3 space-y-3 font-mono">
                  <div className="bg-neutral-50 p-2.5 border-2 border-dashed border-neutral-200 text-[10px] text-neutral-500 leading-relaxed font-bold">
                    Ajusta el margen de tolerancia de kilometraje que toma la API para encontrar publicaciones comparables (Default: 20,000 km).
                  </div>

                  <div className="flex gap-2">
                    {[undefined, 10000, 20000, 30000, 50000].map((w) => (
                      <button
                        key={String(w)}
                        type="button"
                        onClick={() => setMileageWindow(w)}
                        className={`text-[10px] px-2 py-1 border font-bold ${
                          mileageWindow === w
                            ? "bg-black text-white border-black"
                            : "bg-white text-neutral-600 border-neutral-300 hover:border-black"
                        }`}
                      >
                        {w === undefined ? "API" : `${w / 1000}k`}
                      </button>
                    ))}
                  </div>
                </div>
              </details>
            </div>

            {/* ACTION EVALUATION BUTTON */}
            <button
              id="calculate-price-btn"
              type="button"
              onClick={() => triggerValuation()}
              disabled={!selectedMake || !selectedModel || loadingPrice}
              className="w-full mt-6 bg-black text-white hover:bg-neutral-800 disabled:opacity-30 disabled:cursor-not-allowed text-xs font-mono font-black tracking-[0.2em] uppercase py-4 border-0 flex items-center justify-center gap-2 transition-all"
            >
              {loadingPrice ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent animate-spin"></div>
                  <span>TASANDO VEHÍCULO EN TIEMPO REAL...</span>
                </>
              ) : (
                <>
                  <span>CALCULAR TASACIÓN DE MERCADO</span>
                </>
              )}
            </button>
          </div>

          {/* VALUATION RESULT MODULE (Only showing when there's a priceResult OR loading state OR errorPrice) */}
          <div id="valuation-result-box" className="border-2 border-black bg-white p-6 rounded-none relative">
            <div className="absolute top-0 right-0 bg-black text-white font-mono text-[9px] px-2 py-0.5 font-bold uppercase tracking-widest">
              TASACIÓN
            </div>

            <h2 className="text-xs font-black uppercase tracking-[0.2em] text-black mb-6">
              RESULTADO DEL ANÁLISIS
            </h2>

            {loadingPrice ? (
              <div id="result-skeleton" className="space-y-4 animate-pulse">
                <div className="h-6 bg-neutral-100 w-2/3"></div>
                <div className="h-10 bg-neutral-100 w-1/2"></div>
                <div className="h-4 bg-neutral-100 w-3/4"></div>
                <div className="h-2 bg-neutral-100 w-full mt-4"></div>
              </div>
            ) : errorPrice ? (
              <div id="result-error-banner" className="font-mono text-xs">
                <div className="p-4 border-2 border-black bg-neutral-50 text-neutral-800 mb-4 flex gap-2.5 items-start">
                  <AlertTriangle size={16} className="text-black flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-black uppercase tracking-wider mb-1">[ SIN MUESTRA SUFICIENTE ]</p>
                    <p className="leading-relaxed mb-2 text-[11px]">
                      La API no cuenta con suficientes anuncios recientes similares para dar un estimado estadístico de confianza.
                    </p>
                    <p className="text-[10px] text-neutral-400 font-bold">
                      Detalle del error: {errorPrice}
                    </p>
                  </div>
                </div>
                
                <p className="text-[11px] text-neutral-500 font-sans leading-relaxed">
                  💡 <b>Sugerencia:</b> Explora la tabla <i>"Cobertura de Datos Reales"</i> a la derecha. Allí puedes ver exactamente en qué modelos y años sí se concentran las publicaciones registradas para <b>{selectedMake || "la marca"}</b>.
                </p>
              </div>
            ) : priceResult ? (
              <div id="valuation-report-container" className="space-y-8">
                
                {/* Visual identity report header */}
                <div>
                  <span className="text-[9px] uppercase font-mono bg-black text-white px-2 py-1 font-bold tracking-widest">
                    {priceResult.year} • {priceResult.mileage_km.toLocaleString('es-CL')} km
                  </span>
                  <h3 className="text-2xl font-black tracking-tight text-black mt-3 uppercase font-display">
                    {priceResult.make} {priceResult.model}
                  </h3>
                  <p className="text-[10px] text-neutral-400 font-mono tracking-widest uppercase font-bold mt-1">
                    Chile • Valoración Ponderada de Mercado
                  </p>
                </div>

                {/* Primary Metric */}
                <div className="flex flex-col gap-2 border-t-2 border-black pt-6">
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-neutral-400">
                    Valor Estimado de Mercado (CLP)
                  </span>
                  <div className="flex flex-wrap items-baseline gap-2 md:gap-4">
                    <h2 className="text-4xl md:text-5xl lg:text-6xl font-black leading-none tracking-tighter font-sans">
                      {formatCLP(priceResult.estimated_price_clp)}
                    </h2>
                    <div className="bg-black text-white px-3 py-1 text-[9px] font-bold uppercase tracking-widest">
                      {priceResult.confidence === "high" ? "High Confidence" : priceResult.confidence === "low" ? "Low Confidence" : "Medium Confidence"}
                    </div>
                  </div>
                </div>

                {/* Secondary Metrics Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 border-t-2 border-b-2 border-black py-6">
                  <div className="border-l-2 border-black pl-5">
                    <span className="text-[9px] font-black tracking-wider uppercase text-neutral-400 block mb-1">Muestra</span>
                    <p className="text-xl font-black">
                      {priceResult.sample_size} <span className="text-xs font-normal text-neutral-500 font-sans">avisos</span>
                    </p>
                  </div>
                  <div className="border-l-2 border-black pl-5">
                    <span className="text-[9px] font-black tracking-wider uppercase text-neutral-400 block mb-1">Precio Mínimo</span>
                    <p className="text-xl font-black">{formatCLP(priceResult.price_range_clp?.low)}</p>
                  </div>
                  <div className="border-l-2 border-black pl-5">
                    <span className="text-[9px] font-black tracking-wider uppercase text-neutral-400 block mb-1">Precio Máximo</span>
                    <p className="text-xl font-black">{formatCLP(priceResult.price_range_clp?.high)}</p>
                  </div>
                </div>

                {/* Mediana & Promedio additional simple details */}
                <div className="space-y-2 font-mono text-xs">
                  <div className="flex justify-between items-center bg-neutral-50 border border-black p-3 font-bold">
                    <span className="text-neutral-500 uppercase text-[10px]">PRECIO PROMEDIO:</span>
                    <span className="font-black text-black text-[13px]">{formatCLP(priceResult.average_price_clp)}</span>
                  </div>
                  <div className="flex justify-between items-center bg-neutral-50 border border-black p-3 font-bold">
                    <span className="text-neutral-500 uppercase text-[10px]">PRECIO MEDIANA:</span>
                    <span className="font-black text-black text-[13px]">{formatCLP(priceResult.median_price_clp)}</span>
                  </div>
                </div>

                {/* Scales */}
                <div className="space-y-1.5 font-mono text-[10px] border-t border-dashed border-neutral-200 pt-4">
                  <div className="flex justify-between items-center text-neutral-400 font-bold">
                    <span>MIN: {formatCLP(priceResult.price_range_clp?.low)}</span>
                    <span>MAX: {formatCLP(priceResult.price_range_clp?.high)}</span>
                  </div>
                  
                  {/* Gauge */}
                  <div className="relative h-2 bg-neutral-100 border-2 border-black w-full overflow-hidden">
                    {(() => {
                      const low = priceResult.price_range_clp?.low || 0;
                      const high = priceResult.price_range_clp?.high || 20000000;
                      const current = priceResult.estimated_price_clp || 0;
                      const total = high - low;
                      const position = total > 0 ? ((current - low) / total) * 100 : 50;
                      const clampedPosition = Math.min(Math.max(position, 5), 95);
                      return (
                        <div
                          className="absolute top-0 bottom-0 w-2.5 bg-black -ml-1 border-r border-l border-white"
                          style={{ left: `${clampedPosition}%` }}
                        ></div>
                      );
                    })()}
                  </div>
                </div>

                {/* WARNING for low sample */}
                {priceResult.confidence === "low" && (
                  <div id="low-confidence-warning" className="p-3 border-2 border-black bg-neutral-50 text-black text-[10px] font-bold leading-relaxed font-mono">
                    <p className="uppercase tracking-widest mb-1 font-black">[ ADVERTENCIA: CONFIANZA REDUCIDA ]</p>
                    <p>
                      El volumen de publicaciones relevadas de {priceResult.make} {priceResult.model} en el año {priceResult.year} es muy pequeño para este tramo de km. Use como referencia aproximada.
                    </p>
                  </div>
                )}

                <p className="text-[9px] text-neutral-400 leading-normal font-sans">
                  * Este informe se basa únicamente en la recolección y análisis algorítmico de ofertas públicas de automóviles en Chile y no constituye una tasación fiscal u oferta formal de compra.
                </p>

              </div>
            ) : (
              <div id="no-result-placeholder" className="py-12 text-center text-neutral-400 font-mono text-xs flex flex-col items-center justify-center">
                <Car size={32} className="text-black mb-3 shrink-0" />
                <p className="font-black text-black uppercase tracking-wider">[ GENERAR COTIZACIÓN ]</p>
                <p className="text-[11px] text-neutral-400 mt-1.5 max-w-xs font-sans">
                  Completa los filtros de arriba y presiona el botón para procesar estimaciones basadas en datos estadísticos.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Right Column - Segments Coverage & Charts (Span 7) */}
        <section className="lg:col-span-7 flex flex-col gap-6">
          
          {/* Historical Price Chart */}
          <MonthlyChart
            data={monthlyHistory}
            title={selectedModel ? `HISTÓRICO MENSUAL DE SUCURSAL: ${selectedMake} ${selectedModel} (${selectedYear})` : undefined}
          />

          {/* Segment/coverage data matrix explorer */}
          <SegmentsExplorer
            selectedMake={selectedMake}
            onSelectSegment={handleSelectSegment}
          />

          {/* API Information and documentation overview */}
          <div className="border border-neutral-900 bg-white p-6 rounded-none relative">
            <h3 className="text-xs uppercase tracking-widest font-mono font-bold text-neutral-900 mb-2">
              ACERCA DE LA PLATAFORMA DE PRECIOS
            </h3>
            <p className="text-xs text-neutral-600 leading-relaxed font-serif mb-4">
              Esta aplicación de consola recopila, agrupa y procesa información estadística de anuncios publicitarios activos e históricos recopilados para determinar el comportamiento temporal del mercado motor chileno.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-[10px] text-neutral-500">
              <div className="border border-neutral-200 p-2.5 bg-neutral-50">
                <span className="font-bold text-neutral-900 uppercase block mb-1">CÓDIGO CLP</span>
                Formateamos los valores en pesos chilenos sin decimales para cumplir con la fisonomía bancaria oficial.
              </div>
              <div className="border border-neutral-200 p-2.5 bg-neutral-50">
                <span className="font-bold text-neutral-900 uppercase block mb-1">MÉNTAL LOCAL</span>
                Los segmentos de kilometraje ayudan a consolidar la cobertura real, evitando desviaciones causadas por datos sucios.
              </div>
            </div>
          </div>
        </section>

      </main>

      {/* Footer */}
      <footer className="border-t border-neutral-900 bg-white px-4 py-6 mt-12 text-center text-[11px] font-mono text-neutral-400">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-3">
          <span>
            API-PRECIOAUTOS CLIENT • VERSIÓN 1.2
          </span>
          <span>
            Desarollado bajo paleta analítica minimalista blanco/negro en React + Express.
          </span>
        </div>
      </footer>
    </div>
  );
}
