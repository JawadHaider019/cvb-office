import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProd = process.env.NODE_ENV === 'production';
// Where the Express backend runs (server-side only, never sent to the browser)
const BACKEND_URL = (process.env.BACKEND_INTERNAL_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');
// Only needed when the browser talks to an API on another domain
const PUBLIC_API = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '');

// Brief 9.7: security headers. No external scripts, fonts, trackers or embeds are allowed.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self'${PUBLIC_API ? ` ${PUBLIC_API}` : ''}${isProd ? '' : ' ws: wss:'}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isProd ? ['upgrade-insecure-requests'] : []),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), interest-cohort=()' },
  ...(isProd ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }] : []),
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Only the used parts of these libraries end up in the page JavaScript
  experimental: {
    optimizePackageImports: ['motion', 'lucide-react'],
  },
  images: {
    unoptimized: true,
  },
  outputFileTracingRoot: path.join(__dirname, '../'),
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // The admin area is never indexed or cached
      { source: '/admin', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }, { key: 'Cache-Control', value: 'no-store' }] },
    ];
  },
  async redirects() {
    return [
      // Browsers and crawlers request /favicon.ico directly; the icon is an SVG
      { source: '/favicon.ico', destination: '/favicon.svg', permanent: true },
      // Brief 9.2: www -> main address, permanent
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.cvb-office.de' }],
        destination: 'https://cvb-office.de/:path*',
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${BACKEND_URL}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
