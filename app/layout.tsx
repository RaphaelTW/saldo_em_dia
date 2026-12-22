import type { Metadata, Viewport } from "next";
import "@codedgar/puppertino";
import "@fontsource-variable/inter/index.css";
import "./globals.css";
export const metadata: Metadata = {
  title: "Saldo em Dia • Finanças pessoais",
  description: "Organize despesas por mês, acompanhe seus pagamentos e veja os gastos por categoria.",
  icons: { icon: "/favicon.svg", apple: "/icon-192.png" },
  manifest: "/manifest.webmanifest",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
