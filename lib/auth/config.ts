import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { env } from "@/env.mjs";
import { prisma } from "@/lib/prisma";

export const auth = betterAuth({
	baseURL: env.BETTER_AUTH_URL,
	secret: env.BETTER_AUTH_SECRET,
	trustedOrigins: [
		env.NEXT_PUBLIC_APP_URL,
		// 開発時だけ、localhost と 127.0.0.1 のどちらで開いてもログインできるようにする
		...(env.NODE_ENV === "production"
			? []
			: ["http://localhost:3000", "http://127.0.0.1:3000"]),
	],
	database: prismaAdapter(prisma, {
		provider: "postgresql",
	}),
	// ログインは Google だけ。メール確認なしのパスワード登録を開けておくと、
	// 他人のメールアドレスで先に登録し、本人が後から Google でログインした
	// アカウントに入り込める（GHSA-g38m-r43w-p2q7）。
	emailAndPassword: {
		enabled: false,
	},
	socialProviders:
		env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
			? {
					google: {
						clientId: env.GOOGLE_CLIENT_ID,
						clientSecret: env.GOOGLE_CLIENT_SECRET,
					},
				}
			: {},
});

export type Session = typeof auth.$Infer.Session;
