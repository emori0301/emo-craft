import { describe, expect, it, vi } from "vitest";

vi.mock("@/env.mjs", () => ({
	env: {
		NODE_ENV: "production",
		BETTER_AUTH_SECRET: "test-only-secret-0123456789abcdefghij",
		BETTER_AUTH_URL: "https://emocraft.test",
		NEXT_PUBLIC_APP_URL: "https://emocraft.test",
		GOOGLE_CLIENT_ID: "test-client-id",
		GOOGLE_CLIENT_SECRET: "test-client-secret",
	},
}));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { auth } from "./config";

const post = (path: string, body: unknown) =>
	auth.handler(
		new Request(`https://emocraft.test/api/auth${path}`, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				origin: "https://emocraft.test",
			},
			body: JSON.stringify(body),
		}),
	);

describe("ログイン方法は Google だけ", () => {
	it("メールとパスワードでは登録できない", async () => {
		const res = await post("/sign-up/email", {
			email: "victim@example.com",
			password: "attacker-password",
			name: "attacker",
		});
		expect(res.status).toBe(400);
		expect((await res.json()).code).toBe("EMAIL_PASSWORD_SIGN_UP_DISABLED");
	});

	it("メールとパスワードではログインできない", async () => {
		const res = await post("/sign-in/email", {
			email: "victim@example.com",
			password: "attacker-password",
		});
		expect(res.status).toBe(400);
		expect((await res.json()).code).toBe("EMAIL_PASSWORD_DISABLED");
	});
});

it("本番では localhost を信頼しない", () => {
	expect(auth.options.trustedOrigins).toEqual(["https://emocraft.test"]);
});
