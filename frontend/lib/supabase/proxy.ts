import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Renueva tokens expirados y sincroniza cookies entre el request
 * que recibirán los Server Components y la respuesta al navegador.
 *
 * La autorización de cada operación se sigue verificando en las
 * páginas, acciones del servidor y políticas RLS.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });

          response = NextResponse.next({ request });

          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });

          // Evita cachear respuestas con tokens renovados.
          for (const [name, value] of Object.entries(headers ?? {})) {
            response.headers.set(name, value);
          }
        },
      },
    }
  );

  // No confiar en getSession() para validar identidad en el servidor.
  const { data } = await supabase.auth.getClaims();

  // HU010: con doble factor activo y sesión AAL1, solo se permiten las
  // páginas de acceso hasta escribir el código de la app autenticadora.
  if (data?.claims && !esRutaDeAcceso(request.nextUrl.pathname)) {
    const { data: nivel } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (nivel?.nextLevel === "aal2" && nivel.currentLevel !== "aal2") {
      const destino = request.nextUrl.clone();
      destino.pathname = "/login/verificar";
      destino.search = "";
      const redireccion = NextResponse.redirect(destino);
      response.cookies.getAll().forEach((cookie) => redireccion.cookies.set(cookie));
      return redireccion;
    }
  }

  return response;
}

const RUTAS_DE_ACCESO = ["/login", "/registro", "/recuperar", "/auth", "/ayuda", "/privacidad", "/terminos", "/cookies", "/practica"];

function esRutaDeAcceso(ruta: string) {
  return ruta === "/" || RUTAS_DE_ACCESO.some((r) => ruta === r || ruta.startsWith(`${r}/`));
}
