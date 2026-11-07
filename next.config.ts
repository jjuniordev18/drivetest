import type { NextConfig } from "next";

// Em desenvolvimento o React usa `eval()` para reconstruir callstacks
// (recursos de debug) e o Turbopack precisa de `eval` para o source map.
// Sem 'unsafe-eval' a CSP derruba isso e o navegador registra erro no console
// ("eval() is not supported in this environment"). Em PRODUÇÃO o React não usa
// eval — a CSP de produção permanece restritiva.
const isDev = process.env.NODE_ENV !== "production";

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=(), interest-cohort=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              // O app usa um script inline (aplica o tema antes da primeira
              // pintura) e os estilos inline do Next — ambos liberados aqui.
              // 'unsafe-eval' só em desenvolvimento (ver comentário acima).
              `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob: https://*.tile.openstreetmap.org",
              "font-src 'self' data:",
              // Tiles do mapa de cobertura + links de instalação do PWA.
              "connect-src 'self' https://*.tile.openstreetmap.org",
              "worker-src 'self' blob:",
              "manifest-src 'self'",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "frame-ancestors 'none'",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
