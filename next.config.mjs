const isProd = process.env.NODE_ENV === 'production';

// Analytics del sito (app/layout.tsx): carica m.js e invia gli eventi a /e sullo stesso dominio.
const analytics = 'https://edge.geniuscrafters.it';

// Le immagini possono arrivare dagli upload (/uploads) o da domini scelti dal
// proprietario del sito (white-label): per questo img-src ammette https:.
const csp = [
  "default-src 'self'",
  "img-src 'self' https: data:",
  "style-src 'self' 'unsafe-inline'",
  `script-src 'self' 'unsafe-inline' ${analytics}${isProd ? '' : " 'unsafe-eval'"}`,
  "font-src 'self' data:",
  `connect-src 'self' ${analytics}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'"
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  async headers() {
    return [
      {
        // Escluso /uploads: con object-src 'none' il visualizzatore PDF del browser non apre il CV.
        source: '/((?!uploads/).*)',
        headers: [{ key: 'Content-Security-Policy', value: csp }]
      },
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }
        ]
      }
    ];
  }
};

export default nextConfig;
