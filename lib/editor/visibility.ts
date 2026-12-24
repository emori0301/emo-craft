import type { TextColorValue } from "./text-config";

/** Slack のメッセージ欄の背景色（ライト / ダーク） */
export const CHAT_BACKGROUNDS = { light: "#ffffff", dark: "#1a1d21" } as const;

/** これを下回ると、背景に溶けてほとんど読めない */
const MIN_CONTRAST = 1.7;

function luminance(hex: string): number {
	const channel = (start: number) => {
		const v = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
		return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(a: string, b: string): number {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

/**
 * 背景が透明な文字が、Slack のライト / ダークのどちらかで見えなくなるかを調べる。
 * グラデーションは、両端の色がどちらも溶ける場合だけ見えにくいとみなす。
 */
export function hardToSeeTheme(
	color: TextColorValue,
	backgroundColor: string,
): "light" | "dark" | null {
	if (backgroundColor) return null;
	const colors =
		color.type === "solid" ? [color.color] : [color.from, color.to];
	if (!colors.every((c) => /^#[0-9a-f]{6}$/i.test(c))) return null;
	for (const theme of ["dark", "light"] as const) {
		if (
			colors.every((c) => contrast(c, CHAT_BACKGROUNDS[theme]) < MIN_CONTRAST)
		) {
			return theme;
		}
	}
	return null;
}
