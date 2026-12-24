/** テキストエディターの静的設定（フォント・アニメーション定義） */

export type EmojiFont = {
	value: string;
	/** どんな見た目かが伝わる名前（正式な書体名は title で見せる） */
	label: string;
	/** 配信されている太さ */
	weights: readonly string[];
	/**
	 * もともと極太のフォント。ブラウザが太字を合成すると
	 * 字の隙間が潰れて読めなくなるため、常に標準で描く。
	 */
	isHeavy?: boolean;
};

const ALL_WEIGHTS = ["400", "700", "900"] as const;
const TWO_WEIGHTS = ["400", "700"] as const;
const ONE_WEIGHT = ["400"] as const;

export const FONTS: EmojiFont[] = [
	{ value: "Noto Sans JP", label: "ゴシック", weights: ALL_WEIGHTS },
	{ value: "Noto Serif JP", label: "明朝", weights: ALL_WEIGHTS },
	{ value: "M PLUS Rounded 1c", label: "丸ゴシック", weights: ALL_WEIGHTS },
	{ value: "Kosugi Maru", label: "こすぎ丸", weights: ONE_WEIGHT },
	{ value: "Zen Maru Gothic", label: "やわらか丸", weights: ALL_WEIGHTS },
	{ value: "Zen Kaku Gothic New", label: "すっきり角", weights: ALL_WEIGHTS },
	{ value: "BIZ UDPGothic", label: "読みやすい", weights: TWO_WEIGHTS },
	{ value: "DotGothic16", label: "ドット", weights: ONE_WEIGHT },
	{
		value: "Dela Gothic One",
		label: "デラ極太",
		weights: ONE_WEIGHT,
		isHeavy: true,
	},
	{ value: "Hachi Maru Pop", label: "丸文字", weights: ONE_WEIGHT },
	{ value: "Zen Antique", label: "アンティーク", weights: ONE_WEIGHT },
	{ value: "Kaisei Decol", label: "飾り明朝", weights: TWO_WEIGHTS },
	{ value: "New Tegomin", label: "手書き明朝", weights: ONE_WEIGHT },
	{ value: "Yomogi", label: "手書き", weights: ONE_WEIGHT },
	{ value: "Reggae One", label: "レゲエ", weights: ONE_WEIGHT, isHeavy: true },
	{
		value: "RocknRoll One",
		label: "ロック",
		weights: ONE_WEIGHT,
		isHeavy: true,
	},
];

export const FONT_WEIGHTS = [
	{ value: "400", label: "標準" },
	{ value: "700", label: "太字" },
	{ value: "900", label: "極太" },
];

/** canvas に指定する太さ */
export function resolveFontWeight(fontFamily: string, weight: string): string {
	return FONTS.find((f) => f.value === fontFamily)?.isHeavy ? "400" : weight;
}

/** 読み込むフォントファイルの太さ（配信されている中で、指定以下の最も太いもの） */
export function availableFontWeight(
	fontFamily: string,
	weight: string,
): string {
	const weights = FONTS.find((f) => f.value === fontFamily)?.weights ?? [];
	return weights.findLast((w) => Number(w) <= Number(weight)) ?? "400";
}

/** そのフォントで見た目が変わる太さだけを選択肢にする */
export function fontWeightOptions(fontFamily: string) {
	const font = FONTS.find((f) => f.value === fontFamily);
	if (font?.isHeavy) return [];
	return FONT_WEIGHTS.filter(
		(w) => w.value !== "900" || font?.weights.includes("900"),
	);
}

export type TextAlign = "left" | "center" | "right";
export const TEXT_ALIGNS: { value: TextAlign; label: string }[] = [
	{ value: "left", label: "左揃え" },
	{ value: "center", label: "中央揃え" },
	{ value: "right", label: "右揃え" },
];

export type AnimType =
	| "fadeIn"
	| "blink"
	| "flash"
	| "scroll"
	| "slideUp"
	| "slideDown"
	| "zoomIn"
	| "zoomOut"
	| "pulse"
	| "bounce"
	| "shake"
	| "spin"
	| "rainbow"
	| "neon"
	| "glitch"
	| "typewriter";

export type AnimParams = {
	alpha: number;
	offsetX: number;
	offsetY: number;
	hueShift: number;
	scale: number;
	rotate: number;
	shadowBlur: number;
	shadowColor: string;
	clipReveal: number; // 0-1: typewriter left-to-right reveal
};

export const AP0: AnimParams = {
	alpha: 1,
	offsetX: 0,
	offsetY: 0,
	hueShift: 0,
	scale: 1,
	rotate: 0,
	shadowBlur: 0,
	shadowColor: "",
	clipReveal: 1,
};

export type AnimConfig = {
	label: string;
	frames: number;
	delay: number;
	getParams: (f: number, t: number, s: number) => AnimParams;
};

// biome-ignore format: 表形式を保つ
export const ANIM_CONFIGS: Record<AnimType, AnimConfig> = {
	fadeIn:     { label: "フェードイン",   frames: 10, delay: 80,  getParams: (f,t)   => ({ ...AP0, alpha: f / (t-1) }) },
	blink:      { label: "点滅",          frames: 6,  delay: 300, getParams: (f)     => ({ ...AP0, alpha: f%2===0 ? 1 : 0 }) },
	flash:      { label: "フラッシュ",     frames: 8,  delay: 60,  getParams: (f)     => ({ ...AP0, alpha: f%2===0 ? 1 : 0.05 }) },
	scroll:     { label: "スクロール",     frames: 14, delay: 70,  getParams: (f,t,s) => ({ ...AP0, offsetX: Math.round(s*(1-f/(t-1))) }) },
	slideUp:    { label: "上スライド",     frames: 12, delay: 70,  getParams: (f,t,s) => ({ ...AP0, offsetY: Math.round(s*(1-f/(t-1))) }) },
	slideDown:  { label: "下スライド",     frames: 12, delay: 70,  getParams: (f,t,s) => ({ ...AP0, offsetY: Math.round(-s*(1-f/(t-1))) }) },
	zoomIn:     { label: "ズームイン",     frames: 10, delay: 80,  getParams: (f,t)   => ({ ...AP0, scale: 0.05 + 0.95*(f/(t-1)) }) },
	zoomOut:    { label: "ズームアウト",   frames: 10, delay: 80,  getParams: (f,t)   => ({ ...AP0, scale: 1 - 0.95*(f/(t-1)) }) },
	pulse:      { label: "ドキドキ",      frames: 14, delay: 70,  getParams: (f,t)   => ({ ...AP0, scale: 0.8 + 0.25*Math.abs(Math.sin(f/t*Math.PI*2)) }) },
	bounce:     { label: "バウンド",      frames: 14, delay: 70,  getParams: (f,t,s) => ({ ...AP0, offsetY: Math.round(-Math.abs(Math.sin(f/t*Math.PI*2))*s*0.14) }) },
	shake:      { label: "ゆれる",        frames: 12, delay: 55,  getParams: (f,t,s) => ({ ...AP0, offsetX: Math.round(Math.sin((f/t)*Math.PI*6)*s*0.05) }) },
	spin:       { label: "回転",          frames: 12, delay: 70,  getParams: (f,t)   => ({ ...AP0, rotate: 360*f/t, scale: 0.65 }) },
	rainbow:    { label: "虹色",          frames: 16, delay: 60,  getParams: (f,t)   => ({ ...AP0, hueShift: 360*f/t }) },
	neon:       { label: "ネオン",        frames: 14, delay: 75,  getParams: (f,t,s) => ({ ...AP0, shadowBlur: s*0.10*Math.abs(Math.sin(f/t*Math.PI*2)), shadowColor: "#ffffff" }) },
	glitch:     { label: "グリッチ",      frames: 8,  delay: 60,  getParams: (f,_,s) => ({ ...AP0, offsetX: Math.round(Math.sin(f*2.3)*s*0.025), hueShift: (f*87)%360 }) },
	typewriter: { label: "タイプライター", frames: 14, delay: 80,  getParams: (f,t)   => ({ ...AP0, clipReveal: f/(t-1) }) },
};

// ---- 文字色（単色 / グラデーション） ----

export type GradientDirection = "vertical" | "horizontal";

export type TextColorValue =
	| { type: "solid"; color: string }
	| {
			type: "gradient";
			direction: GradientDirection;
			from: string;
			to: string;
	  };

/**
 * 文字色を DB の textColor 列（文字列）に載せるためにシリアライズする。
 * 単色: "#rrggbb" / グラデーション: "gradient:<direction>:<from>:<to>"
 */
export function serializeTextColor(value: TextColorValue): string {
	if (value.type === "solid") return value.color;
	return `gradient:${value.direction}:${value.from}:${value.to}`;
}

export function parseTextColor(raw: string | null | undefined): TextColorValue {
	if (raw?.startsWith("gradient:")) {
		const [, direction, from, to] = raw.split(":");
		if (
			(direction === "vertical" || direction === "horizontal") &&
			from &&
			to
		) {
			return { type: "gradient", direction, from, to };
		}
	}
	return { type: "solid", color: raw || "#000000" };
}

/** テキストの行数・文字数制限 */
export const TEXT_LIMITS = {
	maxLines: 3,
	maxCharsPerLine: 6,
	maxTotalChars: 18,
} as const;

/**
 * テキストを行数・文字数制限（3行 / 各行6文字 / 計18文字）に収める。
 * 空行は保持する（行末で Enter を押した直後の空行を消すと改行できなくなるため）。
 */
export function trimToLimit(val: string): string {
	const { lines } = val
		.split("\n")
		.slice(0, TEXT_LIMITS.maxLines)
		.reduce<{ lines: string[]; total: number }>(
			({ lines, total }, l) => {
				const remaining = Math.max(0, TEXT_LIMITS.maxTotalChars - total);
				const capped = l.slice(
					0,
					Math.min(TEXT_LIMITS.maxCharsPerLine, remaining),
				);
				return { lines: [...lines, capped], total: total + capped.length };
			},
			{ lines: [], total: 0 },
		);
	return lines.join("\n");
}

/** 行頭に置くと読みにくい文字（小さいかな・長音・句読点など） */
const NO_LINE_START =
	/[ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮー〜、。，．！？!?…]/;

/** 半角は全角の半分の幅として数える */
const charWidth = (c: string) => (/[ -~｡-ﾟ]/.test(c) ? 0.5 : 1);

/**
 * 1行で打たれた文字を、正方形に収めたときに読みやすい行に分ける。
 * すでに改行があれば、打った人の意図を優先して分け直さない。
 */
export function autoLineBreak(val: string): string {
	const text = val.trim();
	if (text.includes("\n")) return trimToLimit(text);

	const words = text.split(/[\s\u3000]+/).filter(Boolean);
	if (words.length > 1 && words.length <= TEXT_LIMITS.maxLines) {
		return trimToLimit(words.join("\n"));
	}

	const chars = [...words.join("")].slice(0, TEXT_LIMITS.maxTotalChars);
	const width = chars.reduce((sum, c) => sum + charWidth(c), 0);
	const isLatin = chars.every((c) => charWidth(c) < 1);
	// 「最高！」のように記号で終わる短い言葉は、分けるとかえって読みにくい
	const isShortWithMark = width <= 3 && NO_LINE_START.test(chars.at(-1) ?? "");
	if (
		width <= 2 ||
		isShortWithMark ||
		(isLatin && chars.length <= TEXT_LIMITS.maxCharsPerLine)
	) {
		return chars.join("");
	}

	const lineCount = width <= 6 ? 2 : 3;
	const lines: string[] = [];
	let start = 0;
	for (let rest = lineCount; rest > 0; rest--) {
		let end = start + Math.ceil((chars.length - start) / rest);
		// 行頭に来ると読みにくい文字は、前後どちらかの行にまとめる
		if (chars[end] && NO_LINE_START.test(chars[end])) {
			if (end - 1 > start && !NO_LINE_START.test(chars[end - 1])) end -= 1;
			else if (end + 1 - start <= TEXT_LIMITS.maxCharsPerLine) end += 1;
		}
		lines.push(chars.slice(start, end).join(""));
		start = end;
	}
	return trimToLimit(lines.filter(Boolean).join("\n"));
}

/**
 * 入力欄の値を制限に収める。1行のまま上限を超えたら、
 * 黙って切り捨てずに次の行へ送る。
 */
export function fitTypedText(val: string): string {
	return !val.includes("\n") && val.length > TEXT_LIMITS.maxCharsPerLine
		? autoLineBreak(val)
		: trimToLimit(val);
}
