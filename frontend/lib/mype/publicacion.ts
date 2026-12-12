// Guardarraíl de publicación: negar por defecto los entornos desconocidos.
// Preview y desarrollo local son sólo para pruebas aisladas, nunca para nóminas oficiales.
export function pilotoDisponible(entorno: string | undefined, bandera: string | undefined, nodeEnv?: string): boolean {
  if (bandera !== "true") return false;
  if (entorno === "preview") return true;
  if (entorno === "development") return nodeEnv === "development";
  return entorno === undefined && nodeEnv === "development";
}
export function pilotoHabilitado(): boolean {
  return pilotoDisponible(process.env.VERCEL_ENV, process.env.MYPE_PILOTO_ENABLED, process.env.NODE_ENV);
}
