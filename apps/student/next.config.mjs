/** @type {import('next').NextConfig} */
const nextConfig = {
  // Persona ảo chạy ở 127.0.0.1 để có kho cookie riêng. Chỉ ảnh hưởng dev.
  allowedDevOrigins: ["127.0.0.1"],
  transpilePackages: ["@thuong-ielts/db"],
};

export default nextConfig;
