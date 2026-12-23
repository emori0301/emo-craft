import { afterEach, beforeEach, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;

const db = vi.hoisted(() => ({
	user: [] as Record<string, unknown>[],
	account: [] as Record<string, unknown>[],
	session: [] as Record<string, unknown>[],
	verification: [] as Record<string, unknown>[],
}));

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
// 実際の設定のまま、保存先だけメモリに差し替える
vi.mock("better-auth/adapters/prisma", async () => {
	const { memoryAdapter } = await import("better-auth/adapters/memory");
	return { prismaAdapter: () => memoryAdapter(db) };
});

import { auth } from "./config";

const ORIGIN = "https://emocraft.test";
const base64url = (value: unknown) =>
	Buffer.from(JSON.stringify(value)).toString("base64url");

const request = (path: string, init: { body?: unknown; cookie?: string }) =>
	auth.handler(
		new Request(`${ORIGIN}/api/auth${path}`, {
			method: init.body ? "POST" : "GET",
			headers: {
				"content-type": "application/json",
				origin: ORIGIN,
				cookie: init.cookie ?? "",
				"user-agent": "test-browser",
				"x-forwarded-for": "203.0.113.7",
			},
			body: init.body ? JSON.stringify(init.body) : undefined,
		}),
	);

const cookiesOf = (res: Response) =>
	res.headers
		.getSetCookie()
		.map((cookie) => cookie.split(";")[0])
		.join("; ");

/** Google の画面を通ったことにして、ログイン後の Cookie を返す */
async function loginWithGoogle() {
	const start = await request("/sign-in/social", {
		body: { provider: "google", callbackURL: "/my-emojis" },
	});
	const { url } = await start.json();
	const state = new URL(url).searchParams.get("state");
	const callback = await request(
		`/callback/google?code=code&state=${encodeURIComponent(state ?? "")}`,
		{ cookie: cookiesOf(start) },
	);
	expect(callback.headers.get("location")).toBe("/my-emojis");
	return cookiesOf(callback);
}

beforeEach(() => {
	for (const rows of Object.values(db)) rows.length = 0;
	const now = Math.floor(Date.now() / 1000);
	const idToken = [
		base64url({ alg: "none" }),
		base64url({
			sub: "google-user-1",
			email: "user@example.com",
			email_verified: true,
			name: "User",
			iss: "https://accounts.google.com",
			aud: "test-client-id",
			iat: now,
			exp: now + 3600,
		}),
		"signature",
	].join(".");
	vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
		const url = String(input instanceof Request ? input.url : input);
		if (!url.startsWith("https://oauth2.googleapis.com/token")) {
			throw new Error(`想定していない通信: ${url}`);
		}
		return Response.json({
			access_token: "google-access-token",
			refresh_token: "google-refresh-token",
			id_token: idToken,
			token_type: "Bearer",
			expires_in: 3600,
		});
	});
});

afterEach(() => {
	vi.unstubAllGlobals();
});

const expectNoTokens = (account: Row) => {
	expect(account.accessToken ?? null).toBeNull();
	expect(account.refreshToken ?? null).toBeNull();
	expect(account.idToken ?? null).toBeNull();
};

it("Google の鍵と接続元の情報を保存しない", async () => {
	await loginWithGoogle();

	expect(db.account).toHaveLength(1);
	expectNoTokens(db.account[0]);
	expect(db.session).toHaveLength(1);
	expect(db.session[0].ipAddress ?? null).toBeNull();
	expect(db.session[0].userAgent ?? null).toBeNull();
});

it("以前保存された鍵は、次のログインで消える", async () => {
	await loginWithGoogle();
	Object.assign(db.account[0], {
		accessToken: "old",
		refreshToken: "old",
		idToken: "old",
	});

	await loginWithGoogle();

	expect(db.account).toHaveLength(1);
	expectNoTokens(db.account[0]);
});

it("退会すると、利用者とログイン情報が消える", async () => {
	const cookie = await loginWithGoogle();

	const res = await request("/delete-user", { body: {}, cookie });

	expect(res.status).toBe(200);
	expect(db.user).toHaveLength(0);
	expect(db.account).toHaveLength(0);
	expect(db.session).toHaveLength(0);
});

it("ログインから 1 日以上たっていると、退会前に再ログインを求める", async () => {
	const cookie = await loginWithGoogle();
	db.session[0].createdAt = new Date(Date.now() - 25 * 60 * 60 * 1000);

	const res = await request("/delete-user", { body: {}, cookie });

	expect(res.status).toBe(400);
	expect((await res.json()).code).toBe("SESSION_EXPIRED");
	expect(db.user).toHaveLength(1);
});
