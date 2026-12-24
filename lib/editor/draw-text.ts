import {
	type AnimParams,
	AP0,
	resolveFontWeight,
	TEXT_LIMITS,
	type TextAlign,
	type TextColorValue,
} from "./text-config";

export type EmojiTextStyle = {
	fontFamily: string;
	fontWeight: string;
	textAlign: TextAlign;
	color: TextColorValue;
};

/** 絵文字の端から文字までの余白（書き出しサイズ 128px に対する割合） */
const PADDING_RATIO = 4 / 128;
/** 上下の行がくっつかないようにする縮小率 */
const LINE_SAFETY = 0.9;

/**
 * 文字を size×size の正方形いっぱいに描く。
 * エディターのプレビュー・書き出し・見本の一覧で同じ見た目になるよう共有する。
 */
export function drawEmojiText(
	ctx: CanvasRenderingContext2D,
	size: number,
	text: string,
	style: EmojiTextStyle,
	animParams: AnimParams = AP0,
) {
	const lines = text
		.trim()
		.split("\n")
		.slice(0, TEXT_LIMITS.maxLines)
		.map((l) => l.slice(0, TEXT_LIMITS.maxCharsPerLine))
		.filter((l) => l.length > 0);
	if (lines.length === 0) return;

	const { fontFamily, textAlign, color } = style;
	const padding = size * PADDING_RATIO;
	const content = size - padding * 2;
	const solidColor = color.type === "solid" ? color.color : color.from;

	if (animParams.shadowBlur > 0) {
		ctx.shadowBlur = animParams.shadowBlur;
		ctx.shadowColor = animParams.shadowColor || solidColor;
	}

	const weight = resolveFontWeight(fontFamily, style.fontWeight);
	ctx.font = `${weight} 100px "${fontFamily}", sans-serif`;
	ctx.textBaseline = "alphabetic";
	ctx.fillStyle = solidColor;

	// measureText を一度だけ呼んでキャッシュ
	const allMetrics = lines.map((l) => ctx.measureText(l));
	const maxNatW = Math.max(...allMetrics.map((m) => m.width || 1));
	const numLines = lines.length;
	const slotH = content / numLines;

	for (const [i, line] of lines.entries()) {
		// タイプライター: 全体の進捗 (clipReveal) を行数で分割し、
		// 1行目 → 2行目 の順に左から表示する
		const lineProgress =
			animParams.clipReveal >= 1
				? 1
				: Math.max(0, Math.min(1, animParams.clipReveal * numLines - i));
		if (lineProgress <= 0) continue;

		const m = allMetrics[i];
		const natW = m.width || 1;
		const asc = m.actualBoundingBoxAscent ?? 90;
		const des = m.actualBoundingBoxDescent ?? 15;

		const scaleX = textAlign === "center" ? content / natW : content / maxNatW;
		const scaleY = (slotH / (asc + des)) * LINE_SAFETY;
		const drawY = padding + slotH * i + slotH / 2 + ((asc - des) * scaleY) / 2;
		const drawX =
			textAlign === "left"
				? padding
				: textAlign === "right"
					? padding + content
					: padding + content / 2;

		ctx.save();
		if (lineProgress < 1) {
			ctx.beginPath();
			ctx.rect(0, 0, size * lineProgress, size);
			ctx.clip();
		}
		ctx.translate(drawX, drawY);
		ctx.scale(scaleX, scaleY);
		ctx.textAlign = textAlign;

		if (color.type === "gradient") {
			// ボックス全体で連続するグラデーションになるよう、
			// 行ごとの transform (translate + scale) を逆算した座標で作る
			let gradient: CanvasGradient;
			if (color.direction === "vertical") {
				const y0 = (padding - drawY) / scaleY;
				const y1 = (padding + content - drawY) / scaleY;
				gradient = ctx.createLinearGradient(0, y0, 0, y1);
			} else {
				const x0 = (padding - drawX) / scaleX;
				const x1 = (padding + content - drawX) / scaleX;
				gradient = ctx.createLinearGradient(x0, 0, x1, 0);
			}
			gradient.addColorStop(0, color.from);
			gradient.addColorStop(1, color.to);
			ctx.fillStyle = gradient;
		}

		ctx.fillText(line, 0, 0);
		ctx.restore();
	}
}
