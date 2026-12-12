import { NextRequest, NextResponse } from "next/server";
import { createClient } from "../../../lib/supabase/server";
import { destinoSeguro } from "../../../lib/destino-seguro";

// Validar rutas para impedir redirecciones abiertas desde el callback de Auth.
// /restablecer: enlace de recuperación de contraseña (HU011).
export async function GET(request: NextRequest) {
  const code=request.nextUrl.searchParams.get("code");
  const next=destinoSeguro(request.nextUrl.searchParams.get("next"), ["/restablecer"]);
  if (!code) return NextResponse.redirect(new URL("/login?error=confirmacion",request.url));
  const supabase=await createClient();
  const {error}=await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/login?error=confirmacion",request.url));
  return NextResponse.redirect(new URL(next,request.url));
}
