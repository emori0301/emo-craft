import path from "node:path";
import type { NextConfig } from "next";

const securityHeaders = [
	// 他サイトへの埋め込みを禁止し、クリックジャッキングを防ぐ
	{
		key: "Content-Security-Policy",
		value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
	},
	{ key: "X-Frame-Options", value: "DENY" },
	{ key: "X-Content-Type-Options", value: "nosniff" },
	{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
	{
		key: "Permissions-Policy",
		value: "camera=(), microphone=(), geolocation=()",
	},
];

const nextConfig: NextConfig = {
	poweredByHeader: false,
	headers: async () => [{ source: "/:path*", headers: securityHeaders }],
	output: "standalone",
	outputFileTracingRoot: path.join(__dirname),
	webpack: (config, { dev }) => {
		if (dev) {
			config.cache = false;
		}
		return config;
	},
};

export default nextConfig;
