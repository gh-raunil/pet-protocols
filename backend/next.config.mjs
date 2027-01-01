/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep compiled API routes warm during local development so webpack
  // does not evict and recompile /api/auth, /api/products, etc. mid-session.
  onDemandEntries: {
    maxInactiveAge: 60 * 60 * 1000,
    pagesBufferLength: 60,
  },
}

export default nextConfig

