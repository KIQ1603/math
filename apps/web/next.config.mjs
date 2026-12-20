/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@mathverse/shared-types'],
  // isomorphic-dompurify pulls in jsdom, which reads its own CSS file from disk
  // at runtime; bundling it breaks SSR (500 on every page that renders lesson
  // HTML), so keep both as plain node_modules requires on the server.
  experimental: {
    serverComponentsExternalPackages: ['isomorphic-dompurify', 'jsdom'],
  },
};

export default nextConfig;
