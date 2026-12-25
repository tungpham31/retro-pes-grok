/** @type {import('next').NextConfig} */
const nextConfig = {
  trailingSlash: true,
  outputFileTracingIncludes: {
    '/play': ['./protected/**/*'],
    '/play/[[...path]]': ['./protected/**/*'],
  },
};

export default nextConfig;
