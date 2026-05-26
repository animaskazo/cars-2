import React, { useState } from "react";
import { MonthlyAverageItem } from "../types";
import { formatCLP } from "../utils/format";

interface MonthlyChartProps {
  data: MonthlyAverageItem[];
  title?: string;
}

export const MonthlyChart: React.FC<MonthlyChartProps> = ({ data, title }) => {
  const [hoveredPoint, setHoveredPoint] = useState<{
    index: number;
    x: number;
    y: number;
    item: MonthlyAverageItem;
  } | null>(null);

  if (!data || data.length === 0) {
    return (
      <div id="chart-empty" className="flex flex-col items-center justify-center h-64 border border-dashed border-neutral-200 bg-neutral-50 rounded-lg p-6 text-center">
        <p className="text-sm text-neutral-400 font-mono">[ SIN DATOS HISTÓRICOS ]</p>
        <p className="text-xs text-neutral-400 mt-1 max-w-xs">
          No hay suficiente historial mensual disponible en la API actual para esta combinación.
        </p>
      </div>
    );
  }

  // Sort chronological
  const sortedData = [...data].sort((a, b) => a.period_month.localeCompare(b.period_month));

  // Graph margin and dimensions
  const width = 600;
  const height = 240;
  const paddingLeft = 70;
  const paddingRight = 30;
  const paddingTop = 20;
  const paddingBottom = 40;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  // Min and Max prices for scaling
  const prices = sortedData.flatMap((item) => [item.average_price_clp, item.median_price_clp]);
  const minPrice = Math.min(...prices) * 0.95; // 5% cushion
  const maxPrice = Math.max(...prices) * 1.05; // 5% cushion
  const priceRange = maxPrice - minPrice || 1;

  // Calculate coordinates
  const points = sortedData.map((item, index) => {
    const x = paddingLeft + (index / (sortedData.length - 1 || 1)) * chartWidth;
    const yTarget = item.median_price_clp || item.average_price_clp;
    const y = paddingTop + chartHeight - ((yTarget - minPrice) / priceRange) * chartHeight;
    return { x, y, item, index };
  });

  // Create SVG path string for the line
  const linePath = points.reduce((path, p, i) => {
    return i === 0 ? `M ${p.x} ${p.y}` : `${path} L ${p.x} ${p.y}`;
  }, "");

  // Create SVG path for the filled area underneath
  const areaPath = points.length > 0
    ? `${linePath} L ${points[points.length - 1].x} ${paddingTop + chartHeight} L ${points[0].x} ${paddingTop + chartHeight} Z`
    : "";

  // Format month name for display "2024-01" -> "Ene 24"
  const formatMonthLabel = (ym: string) => {
    const parts = ym.split("-");
    if (parts.length < 2) return ym;
    const yearShort = parts[0].slice(-2);
    const months = [
      "Ene", "Feb", "Mar", "Abr", "May", "Jun", 
      "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"
    ];
    const monthIdx = parseInt(parts[1], 10) - 1;
    return `${months[monthIdx] || parts[1]} '${yearShort}`;
  };

  // Generate Y axis gridlines and labels
  const yTicksCount = 4;
  const yTicks = Array.from({ length: yTicksCount }).map((_, i) => {
    const value = minPrice + (i / (yTicksCount - 1)) * priceRange;
    const y = paddingTop + chartHeight - (i / (yTicksCount - 1)) * chartHeight;
    return { value, y };
  });

  return (
    <div id="monthly-average-chart" className="border-2 border-black bg-white p-6 rounded-none relative">
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-xs uppercase tracking-[0.2em] font-sans font-black text-black">
          {title || "TENDENCIA MENSUAL (SERIE HISTÓRICA)"}
        </h3>
        <span className="text-[10px] bg-black text-white px-2 py-1 font-mono font-bold tracking-widest uppercase">
          MEDIANA CLP
        </span>
      </div>

      <div className="relative overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[500px]"
          onMouseLeave={() => setHoveredPoint(null)}
        >
          {/* Horizontal Gridlines & Y-axis labels */}
          {yTicks.map((tick, i) => (
            <g key={i} className="opacity-70">
              <line
                x1={paddingLeft}
                y1={tick.y}
                x2={width - paddingRight}
                y2={tick.y}
                stroke="#e5e5e5"
                strokeWidth={1}
                strokeDasharray="4 4"
              />
              <text
                x={paddingLeft - 8}
                y={tick.y + 4}
                textAnchor="end"
                className="font-mono text-[9px] fill-neutral-500 font-medium"
              >
                {formatCLP(tick.value)}
              </text>
            </g>
          ))}

          {/* X Gridlines & labels */}
          {points.map((p, i) => {
            // Show every label if short data, or alternating to prevent clashing
            const showLabel = points.length <= 6 || i % Math.ceil(points.length / 6) === 0 || i === points.length - 1;
            return (
              <g key={i}>
                {showLabel && (
                  <>
                    <line
                      x1={p.x}
                      y1={paddingTop}
                      x2={p.x}
                      y2={paddingTop + chartHeight}
                      stroke="#f3f3f3"
                      strokeWidth={1}
                    />
                    <text
                      x={p.x}
                      y={height - paddingBottom + 18}
                      textAnchor="middle"
                      className="font-mono text-[9px] fill-neutral-500 font-semibold"
                    >
                      {formatMonthLabel(p.item.period_month)}
                    </text>
                  </>
                )}
              </g>
            );
          })}

          {/* Shaded Area Under Line */}
          {areaPath && (
            <path
              d={areaPath}
              className="fill-neutral-50"
              opacity={0.8}
            />
          )}

          {/* Price Line */}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="#000000"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Interactive Trigger Circles */}
          {points.map((p, i) => (
            <g key={i}>
              {/* Invisible interaction bubble */}
              <circle
                cx={p.x}
                cy={p.y}
                r={12}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() =>
                  setHoveredPoint({ index: p.index, x: p.x, y: p.y, item: p.item })
                }
              />
              {/* Real dot */}
              <circle
                cx={p.x}
                cy={p.y}
                r={hoveredPoint?.index === p.index ? 6 : 3.5}
                fill={hoveredPoint?.index === p.index ? "#000000" : "#ffffff"}
                stroke="#000000"
                strokeWidth={2}
                className="transition-all duration-150 pointer-events-none"
              />
            </g>
          ))}
        </svg>

        {/* Custom HTML Tooltip inside SVG Container to align easily */}
        {hoveredPoint && (
          <div
            id="chart-tooltip"
            className="absolute z-10 bg-neutral-900 border border-neutral-800 text-white p-3 shadow-lg pointer-events-none text-left"
            style={{
              left: `${(hoveredPoint.x / width) * 100}%`,
              top: `${(hoveredPoint.y / height) * 100 - 35}%`,
              transform: "translate(-50%, -100%)",
            }}
          >
            <p className="font-mono text-[9px] text-neutral-400 font-bold uppercase tracking-wider mb-1">
              {formatMonthLabel(hoveredPoint.item.period_month)}
            </p>
            <p className="font-bold text-xs">
              Mediana:{" "}
              <span className="font-mono text-white">
                {formatCLP(hoveredPoint.item.median_price_clp)}
              </span>
            </p>
            {hoveredPoint.item.average_price_clp && (
              <p className="text-[10px] text-neutral-300">
                Promedio:{" "}
                <span className="font-mono text-neutral-200">
                  {formatCLP(hoveredPoint.item.average_price_clp)}
                </span>
              </p>
            )}
            <p className="text-[10px] text-neutral-400 mt-1">
              Muestra: {hoveredPoint.item.sample_size} publicaciones
            </p>
          </div>
        )}
      </div>
      <p className="text-[10px] text-neutral-400 font-mono mt-3 leading-relaxed">
        * El gráfico muestra el precio promedio/mediana observado según los meses del año para esta versión.
      </p>
    </div>
  );
};
