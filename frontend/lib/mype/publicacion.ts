// Guardarraíl de publicación: negar por defecto los entornos desconocidos.
// Es una demostración académica: nunca sirve para nóminas oficiales.
// En producción solo se abre si la variable MYPE_PILOTO_ENABLED está en "true"; al quitarla vuelve a cerrarse.
export function pilotoDisponible(entorno: string | undefined, bandera: string | undefined, nodeEnv?: string): boolean {
  if (bandera !== "true") return false;
  if (entorno === "preview" || entorno === "production") return true;
  if (entorno === "development") return nodeEnv === "development";
  return entorno === undefined && nodeEnv === "development";
}
export function pilotoHabilitado(): boolean {
  return pilotoDisponible(process.env.VERCEL_ENV, process.env.MYPE_PILOTO_ENABLED, process.env.NODE_ENV);
}
