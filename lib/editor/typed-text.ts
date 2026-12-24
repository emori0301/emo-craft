/**
 * トップで打った言葉をエディターへ渡す。
 * 作っている途中の文字はサーバーに送らない方針なので、
 * リクエストに含まれない URL の # 以降に載せる。
 */
const PREFIX = "#text=";

export const typedTextHash = (text: string) =>
	`${PREFIX}${encodeURIComponent(text)}`;

export function parseTypedTextHash(hash: string): string | null {
	if (!hash.startsWith(PREFIX)) return null;
	try {
		return decodeURIComponent(hash.slice(PREFIX.length)) || null;
	} catch {
		return null;
	}
}
