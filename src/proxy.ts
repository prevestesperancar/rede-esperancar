import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { PAPEL_MONITOR, rotaDoMonitor } from "@/lib/monitor";
import { PAPEL_PEDAGOGICO, rotaDoPedagogico } from "@/lib/pedagogico";

const GESTAO_ROLES = ["PROFESSOR", "COORDENACAO", "APOIO_PSICOSSOCIAL", PAPEL_PEDAGOGICO, PAPEL_MONITOR, "ADMIN"];

export default async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const session = await auth();

  const isAlunoRoute = pathname.startsWith("/aluno");
  const isGestaoRoute = pathname.startsWith("/gestao");
  const isAdminRoute = pathname.startsWith("/admin");
  const isVisualizadorRoute = pathname.startsWith("/visualizador");

  if ((isAlunoRoute || isGestaoRoute || isAdminRoute || isVisualizadorRoute) && !session?.user) {
    const loginUrl = new URL("/login", req.nextUrl);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Quem recebeu uma senha inicial da coordenação é obrigado a trocar
  // antes de acessar qualquer outra parte do portal.
  if (
    session?.user?.precisaTrocarSenha &&
    (isAlunoRoute || isGestaoRoute || isAdminRoute || isVisualizadorRoute)
  ) {
    return NextResponse.redirect(new URL("/trocar-senha-obrigatoria", req.nextUrl));
  }

  if (isAlunoRoute && session?.user.role !== "ESTUDANTE") {
    return NextResponse.redirect(new URL("/", req.nextUrl));
  }

  if (isGestaoRoute && !GESTAO_ROLES.includes(session?.user.role ?? "")) {
    return NextResponse.redirect(new URL("/", req.nextUrl));
  }

  if (isGestaoRoute && session?.user.role === PAPEL_PEDAGOGICO && !rotaDoPedagogico(pathname)) {
    return NextResponse.redirect(new URL("/gestao", req.nextUrl));
  }

  if (isGestaoRoute && session?.user.role === PAPEL_MONITOR && !rotaDoMonitor(pathname)) {
    return NextResponse.redirect(new URL("/gestao", req.nextUrl));
  }

  if (isAdminRoute && session?.user.role !== "ADMIN") {
    return NextResponse.redirect(new URL("/", req.nextUrl));
  }

  if (isVisualizadorRoute && session?.user.role !== "VISUALIZADOR_SIMULADO") {
    return NextResponse.redirect(new URL("/", req.nextUrl));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/aluno/:path*", "/gestao/:path*", "/admin/:path*", "/visualizador/:path*"],
};
