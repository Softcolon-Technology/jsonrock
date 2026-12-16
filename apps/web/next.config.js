function originFromEnvironment(value) {
  if (!value) return null
  try {
    return new URL(value).origin
  } catch {
    return null
  }
}

const backendOrigin = originFromEnvironment(process.env.NEXT_PUBLIC_BACKEND_URL)
const socketOrigin = originFromEnvironment(process.env.NEXT_PUBLIC_SOCKET_URL)

const connectSources = [
  "'self'",
  backendOrigin,
  socketOrigin,
  'https://api.clerk.com',
  'https://*.clerk.accounts.dev',
  'https://*.clerk.com',
  'wss://*.clerk.accounts.dev',
  'https://www.google-analytics.com',
  'https://region1.google-analytics.com',
].filter(Boolean)

// Report-only while production Clerk, Monaco worker, collaboration, and
// marketing dependencies are observed.
const contentSecurityPolicyReportOnly = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.clerk.accounts.dev https://*.clerk.com https://www.googletagmanager.com https://pagead2.googlesyndication.com",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob: https://img.clerk.com https://images.clerk.dev https://pagead2.googlesyndication.com",
  `connect-src ${connectSources.join(' ')}`,
  "worker-src 'self' blob:",
  "frame-src 'self' https://*.clerk.accounts.dev https://*.clerk.com https://googleads.g.doubleclick.net",
].join('; ')

const applicationSecurityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value:
      'accelerometer=(), browsing-topics=(), camera=(), geolocation=(), gyroscope=(), microphone=(), payment=(), usb=()',
  },
  { key: 'X-Frame-Options', value: 'DENY' },
  {
    key: 'Content-Security-Policy-Report-Only',
    value: contentSecurityPolicyReportOnly,
  },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    optimizePackageImports: ['react-icons'],
  },
  async redirects() {
    return [
      // MCP tokens live at /mcp (not nested under /workspace).
      {
        source: '/workspace/mcp',
        destination: '/mcp',
        permanent: true,
      },
      {
        source: '/account/mcp',
        destination: '/mcp',
        permanent: true,
      },
      // Legacy /account → /workspace (invite emails, bookmarks).
      {
        source: '/account',
        destination: '/workspace',
        permanent: true,
      },
      {
        source: '/account/:path*',
        destination: '/workspace/:path*',
        permanent: true,
      },
    ]
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: applicationSecurityHeaders,
      },
    ]
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/:path*`,
      },
    ]
  },
}

export default nextConfig
