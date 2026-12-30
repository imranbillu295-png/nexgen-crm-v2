/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (config) => {
    config.resolve.alias.canvas = false;
    return config;
  },
  experimental: {
    serverComponentsExternalPackages: ['pdfkit'],
    outputFileTracingIncludes: {
      '/api/invoices/[id]/pdf': [
        './node_modules/pdfkit/js/data/**/*',
        './node_modules/pdfkit/standard-fonts/**/*',
        './public/nexgen-logo.png',
      ],
    },
  },
};

export default nextConfig;
