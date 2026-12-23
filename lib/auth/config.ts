import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { env } from "@/env.mjs";
import { prisma } from "@/lib/prisma";

/**
 * Google が発行した鍵を捨てる。本人確認が済めば使わないので、DB に残さない。
 * 更新時にも通すので、以前保存された鍵は次のログインで消える。
 */
const dropProviderTokens = async () => ({
	data: {
		accessToken: null,
		refreshToken: null,
		idToken: null,
		accessTokenExpiresAt: null,
		refreshTokenExpiresAt: null,
	},
});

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
	user: {
		// 退会。絵文字・ログイン情報は DB の外部キー（onDelete: Cascade）でまとめて消える
		deleteUser: { enabled: true },
	},
	databaseHooks: {
		account: {
			create: { before: dropProviderTokens },
			update: { before: dropProviderTokens },
		},
		session: {
			create: {
				// 接続元の IP アドレスとブラウザの種類は使っていないので残さない
				before: async () => ({ data: { ipAddress: null, userAgent: null } }),
			},
		},
	},
});

export type Session = typeof auth.$Infer.Session;
