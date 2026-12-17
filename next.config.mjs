/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingExcludes: {
    "*": [
      "./public/knowledge/**/*",
      "./docs/**/*",
      "./scripts/**/*",
    ],
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cf.geekdo-images.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "boardgamegeek.com",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
