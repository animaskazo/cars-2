import React, { useEffect, useState } from "react";
import { SegmentItem } from "../types";
import { formatCLP } from "../utils/format";
import { Search, ChevronRight, Sliders, Info } from "lucide-react";

interface SegmentsExplorerProps {
  selectedMake: string;
  onSelectSegment: (make: string, model: string, year: number, mileageKm: number) => void;
}

export const SegmentsExplorer: React.FC<SegmentsExplorerProps> = ({
  selectedMake,
  onSelectSegment,
}) => {
  const [segments, setSegments] = useState<SegmentItem[]>([]);
  const [sinceYear, setSinceYear] = useState<number>(2020);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedMake) {
      setSegments([]);
      return;
    }

    const fetchSegments = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/segments?make=${encodeURIComponent(selectedMake)}&since_year=${sinceYear}`);
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || `Error ${res.status} al consultar segmentos`);
        }
        const data = await res.json();
        setSegments(data.items || []);
      } catch (err: any) {
        console.error("Error fetching segments:", err);
        setError(err.message || "Error al cargar los segmentos de datos.");
      } finally {
        setLoading(false);
      }
    };

    fetchSegments();
  }, [selectedMake, sinceYear]);

  // Clean parse mileage band midpoint (e.g. "20000-40000" or similar)
  const getMidpointMileage = (mileageRange: string): number => {
    // E.g. "40000-60000" or "0-15000" or "100000+"
    const cleaned = mileageRange.replace(/[^0-9-]/g, "");
    if (cleaned.includes("-")) {
      const parts = cleaned.split("-");
      const low = parseInt(parts[0], 10) || 0;
      const high = parseInt(parts[1], 10) || 0;
      return Math.round((low + high) / 2);
    }
    const val = parseInt(cleaned, 10);
    return isNaN(val) ? 50000 : val;
  };

  const filteredSegments = segments.filter((seg) => {
    if (!searchTerm) return true;
    return seg.model.toLowerCase().includes(searchTerm.toLowerCase()) ||
           String(seg.year).includes(searchTerm) ||
           seg.mileage_range.toLowerCase().includes(searchTerm.toLowerCase());
  });

  return (
    <div id="segments-coverage-panel" className="border-2 border-black bg-white p-6 rounded-none">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="text-xs font-black uppercase tracking-[0.2em] text-black">
            COBERTURA DE DATOS REALES ({selectedMake || "SÓLO MARCAS"})
          </h3>
          <p className="text-[11px] text-neutral-500 font-sans mt-1">
            Segmentos disponibles según publicaciones observadas en el mercado chileno.
          </p>
        </div>

        {selectedMake && (
          <div className="flex items-center gap-2">
            <label className="text-[10px] font-mono uppercase text-neutral-500 font-bold">Desde Año:</label>
            <select
              id="segments-since-year-select"
              value={sinceYear}
              onChange={(e) => setSinceYear(Number(e.target.value))}
              className="text-xs font-mono border-b-2 border-black bg-transparent px-2 py-1 rounded-none focus:outline-none font-bold"
            >
              {[2015, 2018, 2020, 2022, 2024, 2025].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {!selectedMake ? (
        <div id="segments-no-make" className="flex flex-col items-center justify-center py-10 border border-dashed border-neutral-200 text-center bg-neutral-50">
          <Info size={20} className="text-neutral-400 mb-2" />
          <p className="text-xs font-mono text-neutral-400 font-bold uppercase tracking-wider">
            [ SELECCIONE UNA MARCA ]
          </p>
          <p className="text-[11px] text-neutral-400 mt-1 max-w-sm">
            Selecciona una marca en el buscador de la izquierda para ver su cuadrícula de segmentos y cobertura real.
          </p>
        </div>
      ) : loading ? (
        <div id="segments-loading" className="flex flex-col items-center justify-center py-12">
          <div className="w-6 h-6 border-2 border-black border-t-transparent animate-spin mb-3"></div>
          <p className="text-xs font-mono text-neutral-500">CARGANDO REJILLA DE SEGMENTOS...</p>
        </div>
      ) : error ? (
        <div id="segments-error" className="p-4 border border-red-900 bg-red-50 text-red-900 text-xs font-mono">
          <p className="font-bold uppercase mb-1">Error de Segmentos</p>
          <p>{error}</p>
        </div>
      ) : segments.length === 0 ? (
        <div id="segments-empty" className="flex flex-col items-center justify-center py-10 border border-dashed border-neutral-200 text-center">
          <p className="text-xs font-mono text-neutral-400 font-bold uppercase tracking-wider">
            [ SIN SEGMENTOS OBSERVADOS ]
          </p>
          <p className="text-[11px] text-neutral-400 mt-1 max-w-xs">
            No se encontraron segmentos registrados para {selectedMake} desde el año {sinceYear}.
          </p>
        </div>
      ) : (
        <div id="segments-results-container">
          {/* Internal search wrapper */}
          <div className="relative mb-4">
            <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-neutral-400">
              <Search size={14} />
            </div>
            <input
              id="segments-search-input"
              type="text"
              placeholder="Filtrar segmentos del listado (ej: Spark, 2024)..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full text-xs font-mono border-b-2 border-black pl-8 pr-3 py-2 bg-transparent focus:outline-none placeholder-neutral-400 font-bold"
            />
          </div>

          <div className="overflow-x-auto border-2 border-black">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-black text-white font-mono uppercase tracking-widest text-[9px] font-black">
                  <th className="py-2.5 px-3">Modelo</th>
                  <th className="py-2.5 px-3">Año</th>
                  <th className="py-2.5 px-3">Tramo Km</th>
                  <th className="py-2.5 px-3 text-right">Muestra</th>
                  <th className="py-2.5 px-3 text-right">Promedio CLP</th>
                  <th className="py-2.5 px-3 text-center">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 font-mono text-[11px]">
                {filteredSegments.map((seg, i) => {
                  const isLowSampleSize = seg.sample_size < 10;
                  return (
                    <tr
                      key={i}
                      className="hover:bg-neutral-50 transition-colors cursor-pointer group"
                      onClick={() => {
                        const midKm = getMidpointMileage(seg.mileage_range);
                        onSelectSegment(seg.make, seg.model, seg.year, midKm);
                      }}
                    >
                      <td className="py-2.5 px-3 font-bold text-neutral-900">{seg.model}</td>
                      <td className="py-2.5 px-3">{seg.year}</td>
                      <td className="py-2.5 px-3 text-neutral-600">{seg.mileage_range}</td>
                      <td className="py-2.5 px-3 text-right">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded-none text-[10px] ${
                            isLowSampleSize
                              ? "bg-stone-100 text-stone-600 border border-stone-200"
                              : "bg-neutral-950 text-white"
                          }`}
                        >
                          {seg.sample_size}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-neutral-900">
                        {seg.average_price_clp ? formatCLP(seg.average_price_clp) : "—"}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          className="text-[10px] uppercase font-mono tracking-wider text-black group-hover:underline flex items-center justify-center gap-0.5 mx-auto font-bold"
                          title="Cargar esta configuración en el cotizador"
                        >
                          Cargar
                          <ChevronRight size={10} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex gap-2.5 mt-3 items-start text-[10px] text-neutral-400 font-mono leading-relaxed bg-neutral-50 p-2 border border-neutral-100">
            <span className="font-bold">[NOTA]</span>
            <p>
              Hacer clic en cualquier fila configura automáticamente los filtros principales de la izquierda con la marca, modelo, año y el kilometraje medio de ese tramo.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
