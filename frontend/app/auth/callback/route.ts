import { NextRequest, NextResponse } from "next/server";
import { createClient } from "../../../lib/supabase/server";

// Validar rutas para impedir redirecciones abiertas desde el callback de Auth.
function destinoSeguro(valor: string | null): string {
  return valor && /^\/invitacion\/aceptar\?codigo=[0-9a-f]{64}$/.test(valor)
    ? valor : "/dashboard";
}
export async function GET(request: NextRequest) {
  const code=request.nextUrl.searchParams.get("code");
  const next=destinoSeguro(request.nextUrl.searchParams.get("next"));
  if (!code) return NextResponse.redirect(new URL("/login?error=confirmacion",request.url));
  const supabase=await createClient();
  const {error}=await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/login?error=confirmacion",request.url));
  return NextResponse.redirect(new URL(next,request.url));
}
