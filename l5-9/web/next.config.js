/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Use Webpack so PostCSS (Tailwind + DaisyUI) runs; Turbopack does not support PostCSS yet
  webpack: (config) => {
    config.externals.push('pino-pretty', 'lokijs', 'encoding');
    return config;
  },
};

module.exports = nextConfig;
