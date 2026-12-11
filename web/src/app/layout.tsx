import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "EstúdioVoz Dual — Clonagem de Voz e Áudios Longos (F5-TTS & Fish Speech 1.5)",
  description:
    "Plataforma web gratuita para geração de áudios longos (30–40 min) com clonagem de voz e motores intercambiáveis F5-TTS PT-BR e Fish Speech 1.5 rodando no Google Colab GPU T4.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`dark ${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen font-sans bg-surface-950 text-zinc-100">
        {children}
      </body>
    </html>
  );
}
