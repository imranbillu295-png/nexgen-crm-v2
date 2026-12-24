/** @type {import('next').NextConfig} */
const nextConfig = {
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
