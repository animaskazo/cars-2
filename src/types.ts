export interface CatalogItem {
  make: string;
  model: string;
  make_slug: string;
  model_slug: string;
}

export interface CatalogResponse {
  items: CatalogItem[];
  count: number;
}

export interface PriceRange {
  low: number;
  high: number;
}

export interface MarketPriceResponse {
  make: string;
  model: string;
  year: number;
  mileage_km: number;
  mileage_window_km: number;
  estimated_price_clp: number;
  median_price_clp: number;
  average_price_clp: number;
  sample_size: number;
  confidence: "high" | "medium" | "low" | string;
  price_range_clp: PriceRange;
}

export interface SegmentItem {
  make: string;
  model: string;
  year: number;
  mileage_range: string;
  sample_size: number;
  average_price_clp?: number;
}

export interface SegmentsResponse {
  items: SegmentItem[];
  count: number;
}

export interface MonthlyAverageItem {
  period_month: string; // e.g. "2024-01"
  average_price_clp: number;
  median_price_clp: number;
  sample_size: number;
  confidence_score?: number;
}

export interface HealthResponse {
  local: { status: string };
  external?: { status: string; db: boolean };
  apiKeyConfigured: boolean;
}
