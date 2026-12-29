import { defineNextConfig } from 'next'

export default defineNextConfig({
  // App Router (Next.js 16)
  experimental: {
    // Enable server actions if needed for the MVP
    serverActionsEnvelope: true,
  },

  // TypeScript
  typescript: {
    // Fail build on type errors
    ignoreBuildErrors: false,
  },

  // ESLint
  eslint: {
    // Treat warnings as errors during build
    ignoreDuringBuilds: false,
  },

  // Images
  images: {
    // No external image providers in MVP
    remotePatterns: [],
  },

  // Security headers
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          // Prevent clickjacking
          { key: 'X-Frame-Options', value: 'DENY' },
          // XSS protection
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          // Prevent MIME sniffing
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          // Referrer policy
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ]
  },

  // Output (no standalone for dev)
  output: 'standalone',
})