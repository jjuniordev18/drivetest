import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { InstallPrompt, ServiceWorkerRegister } from "@/components/app/pwa";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ALDAK Tecnologia — Drive Test TETRA",
  description:
    "Aplicativo ALDAK de drive test para redes TETRA DAMM: coleta em campo de cobertura (RSSI), BER, áudio e funcionamento dos rádios, com mapa de cobertura, importação de KML e relatórios para o cliente. Comunicação para missão crítica — funciona offline no celular e no notebook.",
  keywords: ["TETRA", "DAMM", "drive test", "downlink", "uplink", "cobertura", "mineração", "ALDAK", "RSSI", "BER", "comunicação crítica"],
  authors: [{ name: "ALDAK Tecnologia" }],
  manifest: "/manifest.json",
  applicationName: "ALDAK Tecnologia",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ALDAK",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#000b44" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0e13" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        {/* Aplica o tema ANTES da primeira pintura (sem "flash" claro/escuro).
            Lê a escolha salva; sem escolha, segue a preferência do sistema. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var raw=localStorage.getItem("aldak-tetra-theme-v1");var t=null;if(raw){var p=JSON.parse(raw);t=p&&p.state?p.state.theme:null}if(t!=="dark"&&t!=="light"){t=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}if(t==="dark")document.documentElement.classList.add("dark");document.documentElement.style.colorScheme=t}catch(e){}})()`,
          }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <ServiceWorkerRegister />
        <InstallPrompt />
        <Toaster />
      </body>
    </html>
  );
}
