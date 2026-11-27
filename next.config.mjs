import { fileURLToPath } from "node:url";

const production = process.env.NODE_ENV === "production";
const policy = [
  ...(production ? [] : ["script-src 'self' 'unsafe-inline' 'unsafe-eval'"]),
  "script-src-attr 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
  output: "standalone",
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: policy },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
        {
          key: "Permissions-Policy",
          value: "camera=(self), microphone=(self), geolocation=(self), display-capture=(self), payment=(), usb=()"
        },
        ...(production ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : [])
      ]
    }];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "api.dicebear.com" },
      { protocol: "https", hostname: "i.pravatar.cc" }
    ]
  },
  // Keep the OpenAI SDK and livekit-server-sdk as external Node modules
  // instead of bundling them with webpack. Both packages ship dual CJS/ESM
  // entry points and a few internal `require()` calls that webpack can't
  // statically resolve — bundling triggers "ReferenceError: require is
  // not defined" at runtime. Marking them external means Next.js resolves
  // them from node_modules at runtime instead.
  serverExternalPackages: ["openai", "livekit-server-sdk"],
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion"]
  }
};

export default nextConfig;
