"use client";

import { useEffect, useRef, useState } from "react";
import { drawEmojiText } from "@/lib/editor/draw-text";
import { loadEmojiFont, loadTemplateFont } from "@/lib/editor/fonts";
import { parseTextColor } from "@/lib/editor/text-config";
import type { EmojiLook } from "@/lib/templates";
import { cn } from "@/lib/utils";

/** 高精細な画面でもぼやけない解像度 */
const THUMB_SIZE = 256;

/**
 * 文字と見た目から絵文字の見本を描く。
 * 書き出しと同じ描画処理を使うので、選んだあとに見た目が変わらない。
 */
export function EmojiThumb({
	text,
	look,
	isTemplateText = false,
	className,
}: {
	text: string;
	look: EmojiLook;
	/** 見本の言葉をそのまま描くとき（小さなフォントで済ませる） */
	isTemplateText?: boolean;
	className?: string;
}) {
	const ref = useRef<HTMLCanvasElement>(null);
	const [isVisible, setIsVisible] = useState(false);
	const { fontFamily, fontWeight, textColor, backgroundColor } = look;

	// 画面に出てくるまでフォントを読み込まない
	useEffect(() => {
		const canvas = ref.current;
		if (!canvas || isVisible) return;
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((e) => e.isIntersecting)) setIsVisible(true);
			},
			{ rootMargin: "120px" },
		);
		observer.observe(canvas);
		return () => observer.disconnect();
	}, [isVisible]);

	useEffect(() => {
		if (!isVisible) return;
		let cancelled = false;
		const draw = () => {
			const ctx = ref.current?.getContext("2d");
			if (cancelled || !ctx) return;
			ctx.clearRect(0, 0, THUMB_SIZE, THUMB_SIZE);
			if (backgroundColor) {
				ctx.fillStyle = backgroundColor;
				ctx.fillRect(0, 0, THUMB_SIZE, THUMB_SIZE);
			}
			drawEmojiText(ctx, THUMB_SIZE, text, {
				fontFamily,
				fontWeight,
				textAlign: "center",
				color: parseTextColor(textColor),
			});
		};
		const loading = isTemplateText
			? loadTemplateFont(fontFamily, fontWeight)
			: loadEmojiFont(fontFamily, fontWeight, text);
		// 読み込み済みならすぐ描き、待つ場合は別の書体を一瞬見せない
		loading.then(draw);
		return () => {
			cancelled = true;
		};
	}, [
		isVisible,
		text,
		fontFamily,
		fontWeight,
		textColor,
		backgroundColor,
		isTemplateText,
	]);

	return (
		<canvas
			ref={ref}
			width={THUMB_SIZE}
			height={THUMB_SIZE}
			className={cn("block aspect-square w-full", className)}
			style={{ backgroundColor: backgroundColor || undefined }}
		/>
	);
}
