export const formatCLP = (value: number | undefined | null): string => {
  if (value === undefined || value === null) return "—";
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(value);
};

export const formatMileage = (value: number | undefined | null): string => {
  if (value === undefined || value === null) return "—";
  return new Intl.NumberFormat("es-CL").format(value) + " km";
};
