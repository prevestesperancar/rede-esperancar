import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const archivoBlack = localFont({
  src: "./fontes/archivo-black.woff2",
  weight: "400",
  variable: "--font-display",
});

const publicSans = localFont({
  src: "./fontes/public-sans-variavel.woff2",
  weight: "400 800",
  variable: "--font-body",
});

const spaceMono = localFont({
  src: [
    { path: "./fontes/space-mono-400.woff2", weight: "400" },
    { path: "./fontes/space-mono-700.woff2", weight: "700" },
  ],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://rede-esperancar.vercel.app"),
  title: "Rede Esperançar",
  description: "Uma rede de pré-vestibulares sociais e gratuitos.",
};

// O site inteiro depende de dados ao vivo (núcleos, turmas, sessão do
// usuário) — nunca deve ser pré-renderizado como página estática no build.
export const dynamic = "force-dynamic";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${archivoBlack.variable} ${publicSans.variable} ${spaceMono.variable} h-full antialiased`}
    >
      <body className="min-h-full font-body bg-paper text-ink">
        {children}
      </body>
    </html>
  );
}
