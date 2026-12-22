/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['pdfkit'],
    outputFileTracingIncludes: {
      '/api/invoices/[id]/pdf': ['./node_modules/pdfkit/js/data/**/*', './public/nexgen-logo.png'],
    },
  },
};

export default nextConfig;
