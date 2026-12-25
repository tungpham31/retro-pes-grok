/** @type {import('next').NextConfig} */
const nextConfig = {
  trailingSlash: true,
  serverExternalPackages: ['@electric-sql/pglite', 'pg'],
  outputFileTracingIncludes: {
    '/play': ['./protected/**/*'],
    '/play/[[...path]]': ['./protected/**/*'],
  },
};

export default nextConfig;
