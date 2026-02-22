import type { NextConfig } from "next";

const NODE_NATIVE_PACKAGES = [
  "bullmq",
  "ioredis",
  "pg",
  "drizzle-orm",
  "lucia",
  "@lucia-auth/adapter-drizzle",
  "stripe",
  "resend",
];

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  transpilePackages: [
    "@saas-app/ai",
    "@saas-app/db",
    "@saas-app/queue",
    "@saas-app/domain",
    "@saas-app/shared",
    "@saas-app/email",
  ],
  serverExternalPackages: NODE_NATIVE_PACKAGES,

  webpack(config, { isServer }) {
    if (isServer) {
      const prev = config.externals ?? [];
      config.externals = [
        ...(Array.isArray(prev) ? prev : [prev]),
        ({ request }: { request?: string }, callback: Function) => {
          if (
            request &&
            NODE_NATIVE_PACKAGES.some(
              (pkg) => request === pkg || request.startsWith(pkg + "/")
            )
          ) {
            return callback(null, `commonjs ${request}`);
          }
          callback();
        },
      ];
    }
    return config;
  },

  experimental: {
    serverComponentsHmrCache: false,
  },
};

export default nextConfig;
