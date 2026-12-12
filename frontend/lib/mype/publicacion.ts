// Guardarraíl del piloto: NUNCA habilitar la nómina experimental en Vercel Production.
// La bandera solo sirve para ensayo aislado. No es autorización contable ni legal.
export function pilotoDisponible(entorno: string | undefined, bandera: string | undefined): boolean {
  return entorno !== "production" && bandera === "true";
}
export function pilotoHabilitado(): boolean {
  return pilotoDisponible(process.env.VERCEL_ENV, process.env.MYPE_PILOTO_ENABLED);
}
