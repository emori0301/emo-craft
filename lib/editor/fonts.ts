import { EMOJI_TEMPLATES } from "@/lib/templates";
import { availableFontWeight } from "./text-config";

/**
 * 絵文字に使う日本語フォントの読み込み。
 * 日本語フォントは定義だけでも大きいため、使う書体と太さだけを必要になってから読む。
 * 画面そのものの文字は、端末に入っている書体で表示する（tailwind.config.js）。
 */

const FONT_API = "https://fonts.googleapis.com/css2";
const FONT_TIMEOUT_MS = 8000;

const familyParam = (fontFamily: string, weight: string) =>
	`family=${fontFamily.replaceAll(" ", "+")}:wght@${weight}`;

const stylesheets = new Map<string, Promise<void>>();

function loadStylesheet(href: string): Promise<void> {
	const existing = stylesheets.get(href);
	if (existing) return existing;
	const promise = new Promise<void>((resolve) => {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = href;
		// 読み込めなくても代わりの書体で描けるので、失敗しても先へ進む
		link.onload = () => resolve();
		link.onerror = () => resolve();
		setTimeout(resolve, FONT_TIMEOUT_MS);
		document.head.appendChild(link);
	});
	stylesheets.set(href, promise);
	return promise;
}

const loadGlyphs = (fontFamily: string, weight: string, text: string) =>
	document.fonts
		.load(`${weight} 64px "${fontFamily}"`, text || "あ")
		.then(() => undefined)
		.catch(() => undefined);

/**
 * canvas に描く前に、その文字に必要なフォントを読み込む。
 * 日本語フォントは文字ごとに分割配信されるため、描く文字を渡さないと
 * 必要な部分が読み込まれず、代わりの書体で描かれてしまう。
 */
export async function loadEmojiFont(
	fontFamily: string,
	fontWeight: string,
	text: string,
): Promise<void> {
	if (typeof document === "undefined" || !document.fonts) return;
	const weight = availableFontWeight(fontFamily, fontWeight);
	await loadStylesheet(
		`${FONT_API}?${familyParam(fontFamily, weight)}&display=swap`,
	);
	await loadGlyphs(fontFamily, weight, text);
}

/**
 * 見本の言葉だけを含む小さなフォントを読み込む（トップ用）。
 * 打った文字は外部に送らない方針なので、この方法は決まった言葉にだけ使う。
 */
export async function loadTemplateFont(
	fontFamily: string,
	fontWeight: string,
): Promise<void> {
	if (typeof document === "undefined" || !document.fonts) return;
	const weight = availableFontWeight(fontFamily, fontWeight);
	const text = EMOJI_TEMPLATES.filter((t) => t.fontFamily === fontFamily)
		.map((t) => t.text.replaceAll("\n", ""))
		.join("");
	await loadStylesheet(
		`${FONT_API}?${familyParam(fontFamily, weight)}&display=swap&text=${encodeURIComponent(text)}`,
	);
	await loadGlyphs(fontFamily, weight, text);
}
