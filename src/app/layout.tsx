import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { LiveProvider } from "@/components/live/LiveProvider";
import { sportsApi } from "@/services/sportsApi";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "GS Stats — Análises Esportivas",
    template: "%s · GS Stats",
  },
  description:
    "Plataforma de análise estatística para futebol global e NBA: projeções, hit rate (L5–L20), H2H, score de confiança e melhores entradas do dia em tempo real.",
  applicationName: "GS Stats",
  keywords: ["estatísticas futebol", "NBA props", "análise esportiva", "hit rate", "projeções", "GS Stats"],
  authors: [{ name: "GS Stats" }],
  openGraph: {
    title: "GS Stats — Análises Esportivas",
    description: "Análise estatística de futebol e NBA com gráficos de precisão e atualização em tempo real.",
    type: "website",
    locale: "pt_BR",
  },
};

export const viewport: Viewport = {
  themeColor: "#09090B",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const snapshot = await sportsApi.live().catch(() => null);
  const liveCount = snapshot?.events.length ?? 0;

  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700;800&family=Inter:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen antialiased">
        <LiveProvider>
          <Header initialLiveCount={liveCount} />
          <main className="mx-auto w-full max-w-[1400px] px-3 pb-10 pt-5 sm:px-4 lg:px-6">{children}</main>
          <Footer />
        </LiveProvider>
      </body>
    </html>
  );
}
