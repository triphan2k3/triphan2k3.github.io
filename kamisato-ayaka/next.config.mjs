/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Static files only: GitHub Pages serves them under /kamisato-ayaka/ next to the garden.
  output: 'export',
  basePath: '/kamisato-ayaka',
  trailingSlash: true,
};

export default nextConfig;
