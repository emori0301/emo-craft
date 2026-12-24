"use client";

import {
	ChevronDown,
	ImagePlus,
	Redo2,
	RotateCcw,
	Undo2,
	WrapText,
	X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { DownloadedDialog } from "@/components/editor/downloaded-dialog";
import {
	ChatPreview,
	CHECKER_STYLE,
	ColorPicker,
	choiceClass,
	DraftBanner,
	drawChatPreview,
	EditorActionBar,
	isTypingTarget,
	reportSlackSize,
	SaveDialogs,
	SectionLabel,
	SegmentedControl,
} from "@/components/editor/editor-ui";
import { EmojiThumb } from "@/components/editor/emoji-thumb";
import {
	ImageLayersPanel,
	SliderRow,
} from "@/components/editor/image-layers-panel";
import {
	ShortcutHelp,
	type ShortcutItem,
} from "@/components/editor/shortcut-help";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { HANDLE_MARGIN, useCanvasGestures } from "@/hooks/use-canvas-gestures";
import { useDownloadEmoji } from "@/hooks/use-download-emoji";
import { useSaveEmoji } from "@/hooks/use-save-emoji";
import { useUndoHistory } from "@/hooks/use-undo-history";
import { EXPORT_SIZE, SLACK_EMOJI_MAX_BYTES } from "@/lib/editor/constants";
import { emojiFilename } from "@/lib/editor/download";
import {
	clearDraft,
	loadDraft,
	type TextEditorDraft,
} from "@/lib/editor/draft";
import { drawEmojiText } from "@/lib/editor/draw-text";
import { loadEmojiFont } from "@/lib/editor/fonts";
import { encodeGifWithinLimit, type GifFrame } from "@/lib/editor/gif";
import {
	createImageElement,
	ImageFileError,
	imageFilesFrom,
	loadImageFile,
} from "@/lib/editor/image-file";
import {
	boxSize,
	constrainPosition,
	createImageLayer,
	DEFAULT_TEXT_TRANSFORM,
	findTargetAt,
	type ImageLayer,
	layersInDrawOrder,
	MAX_IMAGE_LAYERS,
	moveLayer,
	SCALE_LIMITS,
	TEXT_SCALE_LIMITS,
	TEXT_TARGET,
	type Transform,
	visibleHandlePosition,
} from "@/lib/editor/layers";
import {
	ANIM_CONFIGS,
	type AnimConfig,
	type AnimParams,
	type AnimType,
	AP0,
	autoLineBreak,
	type EmojiFont,
	FONTS,
	fitTypedText,
	fontWeightOptions,
	type GradientDirection,
	parseTextColor,
	serializeTextColor,
	TEXT_ALIGNS,
	TEXT_LIMITS,
	type TextAlign,
} from "@/lib/editor/text-config";
import { hardToSeeTheme } from "@/lib/editor/visibility";
import { EMOJI_TEMPLATES, type EmojiLook } from "@/lib/templates";
import { cn, createId } from "@/lib/utils";

interface TextEditorInitialValues {
	text?: string;
	fontFamily?: string;
	fontWeight?: string;
	textColor?: string;
	backgroundColor?: string;
}

interface TextEditorProps {
	initialValues?: TextEditorInitialValues;
	/** タブが表示中かどうか（非表示中はショートカットを無効化） */
	active?: boolean;
	/** 最初に開いておく設定 */
	initialSection?: SettingsSection;
	/** ログインから戻ってきたので、下書きを開いて保存の続きへ進む */
	resume?: boolean;
}

const RENDER_SCALE = 4;
/** プレビュー・書き出し前の描画解像度 */
const RENDER_SIZE = EXPORT_SIZE * RENDER_SCALE;
/** 文字の当たり判定で字面から許容する距離（CSS px） */
const TEXT_HIT_TOLERANCE = 8;
/** 選択枠の色。白い線と重ねて、どんな絵の上でも見えるようにする */
const SELECTION_COLOR = "#161616";
/** 何も選ばずに開いたときの見た目 */
const DEFAULT_TEXT = "よろ\nしく";
const DEFAULT_LOOK: EmojiLook = {
	fontFamily: "Noto Sans JP",
	fontWeight: "900",
	textColor: "#ef4444",
	backgroundColor: "",
};

const TEXT_SHORTCUTS: ShortcutItem[] = [
	{ keys: ["⌘/Ctrl", "Z"], description: "元に戻す" },
	{ keys: ["⌘/Ctrl", "Shift", "Z"], description: "やり直す" },
	{ keys: ["⌘/Ctrl", "S"], description: "マイ絵文字に保存" },
	{ keys: ["⌘/Ctrl", "Enter"], description: "ダウンロード" },
	{ keys: ["⌘/Ctrl", "V"], description: "画像を貼り付けて追加" },
	{
		keys: ["←", "↑", "→", "↓"],
		description: "選択中の要素を移動（Shift で大きく）",
	},
	{ keys: ["Delete"], description: "選択中の画像を削除" },
	{ keys: ["Esc"], description: "選択を解除" },
	{ keys: ["?"], description: "ショートカット一覧を表示" },
];

/** モバイルで1つずつ表示する設定セクション（よく使う順） */
export type SettingsSection = "text" | "anim" | "font" | "color" | "image";
const SETTINGS_SECTIONS: { key: SettingsSection; label: string }[] = [
	{ key: "text", label: "文字" },
	{ key: "anim", label: "動き" },
	{ key: "font", label: "書体" },
	{ key: "color", label: "色" },
	{ key: "image", label: "画像" },
];

/** アニメーションの移動・拡大・回転・透明度・色相を適用して fn を描く */
function withAnimation(
	ctx: CanvasRenderingContext2D,
	size: number,
	p: AnimParams,
	fn: () => void,
) {
	ctx.save();
	if (p.scale !== 1 || p.rotate !== 0) {
		ctx.translate(size / 2, size / 2);
		if (p.rotate !== 0) ctx.rotate((p.rotate * Math.PI) / 180);
		if (p.scale !== 1) ctx.scale(p.scale, p.scale);
		ctx.translate(-size / 2, -size / 2);
	}
	if (p.offsetX !== 0 || p.offsetY !== 0) ctx.translate(p.offsetX, p.offsetY);
	ctx.globalAlpha = p.alpha;
	if (p.hueShift !== 0) ctx.filter = `hue-rotate(${p.hueShift}deg)`;
	fn();
	ctx.restore();
}

/** 要素の中心へ移動して回転した座標系で fn を描く */
function withTransform(
	ctx: CanvasRenderingContext2D,
	size: number,
	t: Transform,
	fn: () => void,
) {
	ctx.save();
	ctx.translate(t.x * size, t.y * size);
	if (t.rotation !== 0) ctx.rotate((t.rotation * Math.PI) / 180);
	fn();
	ctx.restore();
}

export function TextEditor({
	initialValues,
	active = true,
	initialSection = "text",
	resume = false,
}: TextEditorProps = {}) {
	const initColor = parseTextColor(
		initialValues ? initialValues.textColor : DEFAULT_LOOK.textColor,
	);

	const [text, setText] = useState(initialValues?.text ?? DEFAULT_TEXT);
	const [fontWeight, setFontWeight] = useState(
		initialValues?.fontWeight ?? DEFAULT_LOOK.fontWeight,
	);
	const [fontFamily, setFontFamily] = useState(
		initialValues?.fontFamily ?? DEFAULT_LOOK.fontFamily,
	);
	const [textAlign, setTextAlign] = useState<TextAlign>("center");
	const [textColor, setTextColor] = useState(
		initColor.type === "solid" ? initColor.color : initColor.from,
	);
	const [colorMode, setColorMode] = useState<"solid" | "gradient">(
		initColor.type,
	);
	const [gradientFrom, setGradientFrom] = useState(
		initColor.type === "gradient" ? initColor.from : "#ef4444",
	);
	const [gradientTo, setGradientTo] = useState(
		initColor.type === "gradient" ? initColor.to : "#3b82f6",
	);
	const [gradientDirection, setGradientDirection] = useState<GradientDirection>(
		initColor.type === "gradient" ? initColor.direction : "vertical",
	);
	const [backgroundColor, setBackgroundColor] = useState(
		initialValues?.backgroundColor ?? DEFAULT_LOOK.backgroundColor,
	);
	const [textTransform, setTextTransform] = useState<Transform>(
		DEFAULT_TEXT_TRANSFORM,
	);
	const [layers, setLayers] = useState<ImageLayer[]>([]);
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const [animateImages, setAnimateImages] = useState(true);
	const [isAddingImages, setIsAddingImages] = useState(false);
	const [isDragOver, setIsDragOver] = useState(false);
	const [mobileSection, setMobileSection] =
		useState<SettingsSection>(initialSection);
	/** Web フォント・画像の読み込み完了で再描画するためのカウンタ */
	const [renderVersion, setRenderVersion] = useState(0);

	const colorValue = useMemo(
		() =>
			colorMode === "gradient"
				? ({
						type: "gradient",
						direction: gradientDirection,
						from: gradientFrom,
						to: gradientTo,
					} as const)
				: ({ type: "solid", color: textColor } as const),
		[colorMode, gradientDirection, gradientFrom, gradientTo, textColor],
	);
	/** 現在の文字色設定（保存・下書き用のシリアライズ値） */
	const serializedTextColor = serializeTextColor(colorValue);
	const [isComposing, setIsComposing] = useState(false);
	const [animationType, setAnimationType] = useState<AnimType | null>(null);
	const [isGeneratingGif, setIsGeneratingGif] = useState(false);

	const canvasRef = useRef<HTMLCanvasElement>(null);
	const chatPreviewRef = useRef<HTMLDivElement>(null);
	const sceneCanvasRef = useRef<HTMLCanvasElement | null>(null);
	const animFrameRef = useRef<number | null>(null);
	/** レイヤー id → 描画用の画像要素 */
	const imagesRef = useRef(new Map<string, HTMLImageElement>());
	/** ドラッグ中・ホバー中・選択中はアニメーションを止めて静止状態で操作させる */
	const interactingRef = useRef(false);
	const hoveringRef = useRef(false);
	/** キャンバスの内部解像度 / 表示サイズ（ResizeObserver で更新） */
	const displayRatioRef = useRef(1);

	const charCount = text.replace(/\n/g, "").length;
	const lineCount = text.split("\n").length;
	const hasText = text.trim().length > 0;
	const isTransparent = !backgroundColor;
	// アニメーション選択時は GIF、未選択時は PNG で書き出す
	const outputFormat: "png" | "gif" = animationType ? "gif" : "png";
	const selectedLayer = layers.find((l) => l.id === selectedId) ?? null;
	const isTextSelected = selectedId === TEXT_TARGET;

	const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
		const val = e.target.value;
		// IME 変換中は確定まで制限しない（確定時に収める）
		setText(isComposing ? val : fitTypedText(val));
	};

	const handleCompositionStart = () => setIsComposing(true);

	const handleCompositionEnd = (
		e: React.CompositionEvent<HTMLTextAreaElement>,
	) => {
		setIsComposing(false);
		const { value } = e.target as HTMLTextAreaElement;
		setTimeout(() => setText(fitTypedText(value)), 0);
	};

	// ---- 描画 ----

	/** 文字を SIZE×SIZE のボックスに収めて描く（座標系は呼び出し側で設定済み） */
	const drawText = useCallback(
		(ctx: CanvasRenderingContext2D, SIZE: number, animParams: AnimParams) =>
			drawEmojiText(
				ctx,
				SIZE,
				text,
				{ fontFamily, fontWeight, textAlign, color: colorValue },
				animParams,
			),
		[text, fontWeight, fontFamily, textAlign, colorValue],
	);

	/** 背景 → 背面の画像 → 文字 → 前面の画像 の順に絵文字全体を描く */
	// biome-ignore lint/correctness/useExhaustiveDependencies: renderVersion はフォント・画像の読み込み完了後に描き直すための依存
	const drawScene = useCallback(
		(
			ctx: CanvasRenderingContext2D,
			SIZE: number,
			animParams: AnimParams = AP0,
		) => {
			ctx.clearRect(0, 0, SIZE, SIZE);
			if (backgroundColor) {
				ctx.fillStyle = backgroundColor;
				ctx.fillRect(0, 0, SIZE, SIZE);
			}
			ctx.imageSmoothingEnabled = true;
			ctx.imageSmoothingQuality = "high";

			const drawLayers = (group: ImageLayer[]) => {
				const paint = () => {
					for (const layer of group) {
						const img = imagesRef.current.get(layer.id);
						if (!img) continue;
						const { w, h } = boxSize(layer, SIZE);
						withTransform(ctx, SIZE, layer, () => {
							if (layer.flipX) ctx.scale(-1, 1);
							ctx.globalAlpha *= layer.opacity;
							ctx.drawImage(img, -w / 2, -h / 2, w, h);
						});
					}
				};
				if (group.length === 0) return;
				if (animateImages) withAnimation(ctx, SIZE, animParams, paint);
				else paint();
			};

			const { behind, front } = layersInDrawOrder(layers);
			drawLayers(behind);
			withAnimation(ctx, SIZE, animParams, () => {
				withTransform(ctx, SIZE, textTransform, () => {
					ctx.scale(textTransform.scale, textTransform.scale);
					ctx.translate(-SIZE / 2, -SIZE / 2);
					drawText(ctx, SIZE, animParams);
				});
			});
			drawLayers(front);
		},
		[
			backgroundColor,
			layers,
			animateImages,
			textTransform,
			drawText,
			renderVersion,
		],
	);

	/** 選択中の要素の枠と拡大・回転ハンドルを描く（プレビューのみ） */
	const drawSelection = useCallback(
		(ctx: CanvasRenderingContext2D, SIZE: number, animParams: AnimParams) => {
			const target: (Transform & { aspect?: number }) | null = isTextSelected
				? textTransform
				: selectedLayer;
			if (!target) return;
			// 表示サイズに関わらず線やハンドルが同じ太さに見えるよう換算する
			const ratio = displayRatioRef.current;
			const { w, h } = boxSize(target, SIZE);
			const animated = isTextSelected || animateImages;
			const paintFrame = () =>
				withTransform(ctx, SIZE, target, () => {
					ctx.globalAlpha = 1;
					ctx.filter = "none";
					ctx.lineWidth = 1.5 * ratio;
					ctx.strokeStyle = "rgba(255,255,255,0.9)";
					ctx.strokeRect(-w / 2, -h / 2, w, h);
					ctx.setLineDash([5 * ratio, 4 * ratio]);
					ctx.strokeStyle = SELECTION_COLOR;
					ctx.strokeRect(-w / 2, -h / 2, w, h);
				});
			if (animated) withAnimation(ctx, SIZE, animParams, paintFrame);
			else paintFrame();

			// 拡大・回転ハンドル（はみ出していても掴めるようキャンバス内に表示）
			const handle = visibleHandlePosition(target, SIZE, HANDLE_MARGIN * ratio);
			ctx.save();
			ctx.beginPath();
			ctx.arc(handle.x, handle.y, 8 * ratio, 0, Math.PI * 2);
			ctx.fillStyle = "#ffffff";
			ctx.fill();
			ctx.lineWidth = 2.5 * ratio;
			ctx.strokeStyle = SELECTION_COLOR;
			ctx.stroke();
			ctx.restore();
		},
		[isTextSelected, textTransform, selectedLayer, animateImages],
	);

	/** プレビュー（選択枠つき）と実寸プレビュー（枠なし）を描く */
	const renderPreview = useCallback(
		(animParams: AnimParams = AP0) => {
			const canvas = canvasRef.current;
			const ctx = canvas?.getContext("2d");
			if (!canvas || !ctx) return;

			const scene = sceneCanvasRef.current ?? document.createElement("canvas");
			sceneCanvasRef.current = scene;
			if (scene.width !== RENDER_SIZE) scene.width = scene.height = RENDER_SIZE;
			const sceneCtx = scene.getContext("2d");
			if (!sceneCtx) return;
			drawScene(sceneCtx, RENDER_SIZE, animParams);

			if (canvas.width !== RENDER_SIZE) {
				canvas.width = canvas.height = RENDER_SIZE;
			}
			ctx.clearRect(0, 0, RENDER_SIZE, RENDER_SIZE);
			ctx.drawImage(scene, 0, 0);
			drawSelection(ctx, RENDER_SIZE, animParams);

			drawChatPreview(chatPreviewRef.current, scene);
		},
		[drawScene, drawSelection],
	);

	// アニメーションループが最新の描画関数を参照するための ref
	// （renderPreview は編集のたびに変わるが、ループは再起動させない）
	const renderPreviewRef = useRef(renderPreview);
	useEffect(() => {
		renderPreviewRef.current = renderPreview;
	}, [renderPreview]);

	// Web フォントの読み込みを待って描き直す
	useEffect(() => {
		let cancelled = false;
		loadEmojiFont(fontFamily, fontWeight, text).then(() => {
			if (!cancelled) setRenderVersion((v) => v + 1);
		});
		return () => {
			cancelled = true;
		};
	}, [fontFamily, fontWeight, text]);

	// 静止画のときは状態が変わるたびに描く（アニメーション中はループが描く）
	useEffect(() => {
		if (!animationType) renderPreview();
	}, [animationType, renderPreview]);

	// アニメーションループから選択状態を参照するための ref
	const selectedIdRef = useRef(selectedId);
	selectedIdRef.current = selectedId;

	// 表示サイズが変わったら選択枠の太さを合わせて描き直す
	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas || typeof ResizeObserver === "undefined") return;
		const update = () => {
			const width = canvas.getBoundingClientRect().width;
			if (width > 0) displayRatioRef.current = RENDER_SIZE / width;
			renderPreviewRef.current();
		};
		update();
		const observer = new ResizeObserver(update);
		observer.observe(canvas);
		return () => observer.disconnect();
	}, []);

	useEffect(() => {
		if (!animationType) return;
		const config = ANIM_CONFIGS[animationType];
		const startTime = performance.now();
		const totalMs = config.frames * config.delay;

		const loop = (now: number) => {
			const frameIdx = Math.floor(((now - startTime) % totalMs) / config.delay);
			const paused =
				interactingRef.current ||
				hoveringRef.current ||
				selectedIdRef.current !== null;
			renderPreviewRef.current(
				paused ? AP0 : config.getParams(frameIdx, config.frames, RENDER_SIZE),
			);
			animFrameRef.current = requestAnimationFrame(loop);
		};
		animFrameRef.current = requestAnimationFrame(loop);
		return () => {
			if (animFrameRef.current) {
				cancelAnimationFrame(animFrameRef.current);
				animFrameRef.current = null;
			}
		};
	}, [animationType]);

	// ---- 書き出し ----

	/**
	 * 128px の書き出しフレームを描く関数を作る。
	 * GIF の全フレームで同じ canvas を使い回す（フレームごとに確保しない）。
	 */
	const createFrameRenderer = useCallback(() => {
		const renderCanvas = document.createElement("canvas");
		renderCanvas.width = renderCanvas.height = RENDER_SIZE;
		const exportCanvas = document.createElement("canvas");
		exportCanvas.width = exportCanvas.height = EXPORT_SIZE;
		const renderCtx = renderCanvas.getContext("2d");
		const exportCtx = exportCanvas.getContext("2d", {
			willReadFrequently: true,
		});
		if (!renderCtx || !exportCtx) return null;
		return (animParams: AnimParams = AP0) => {
			drawScene(renderCtx, RENDER_SIZE, animParams);
			exportCtx.clearRect(0, 0, EXPORT_SIZE, EXPORT_SIZE);
			exportCtx.imageSmoothingEnabled = true;
			exportCtx.imageSmoothingQuality = "high";
			exportCtx.drawImage(renderCanvas, 0, 0, EXPORT_SIZE, EXPORT_SIZE);
			return { canvas: exportCanvas, ctx: exportCtx };
		};
	}, [drawScene]);

	const buildGifDataUrl = useCallback(async (): Promise<string | null> => {
		if (!animationType) return null;
		const config = ANIM_CONFIGS[animationType];
		const renderFrame = createFrameRenderer();
		if (!renderFrame) return null;
		const gifFrames: GifFrame[] = [];
		for (let f = 0; f < config.frames; f++) {
			const { ctx } = renderFrame(
				config.getParams(f, config.frames, RENDER_SIZE),
			);
			gifFrames.push({
				imageData: ctx.getImageData(0, 0, EXPORT_SIZE, EXPORT_SIZE),
				delay: config.delay,
			});
		}
		const fitted = await encodeGifWithinLimit(
			gifFrames,
			EXPORT_SIZE,
			EXPORT_SIZE,
			SLACK_EMOJI_MAX_BYTES,
			{ transparent: isTransparent },
		);
		reportSlackSize(fitted);
		return fitted.dataUrl;
	}, [animationType, createFrameRenderer, isTransparent]);

	// アニメーション中でも静止状態で書き出すため、プレビューではなく直接描画する
	const getImageData = useCallback(
		() => createFrameRenderer()?.().canvas.toDataURL("image/png") ?? null,
		[createFrameRenderer],
	);

	/** 書き出し用の画像（アニメーションありなら GIF）を作る */
	const buildImage = async (): Promise<string | null> => {
		if (!animationType) {
			const png = getImageData();
			if (png) reportSlackSize(png);
			return png;
		}
		setIsGeneratingGif(true);
		try {
			return await buildGifDataUrl();
		} catch {
			toast.error("GIF の生成に失敗しました");
			return null;
		} finally {
			setIsGeneratingGif(false);
		}
	};

	/** 何も無い絵文字を書き出そうとしていたら知らせる */
	const rejectIfEmpty = () => {
		if (hasText || layers.length > 0) return false;
		toast.error("文字を打つか、画像を追加してください");
		return true;
	};

	const downloads = useDownloadEmoji();
	const handleDownload = async () => {
		if (isGeneratingGif || rejectIfEmpty()) return;
		const dataUrl = await buildImage();
		if (!dataUrl) return;
		downloads.download(dataUrl, emojiFilename(text, outputFormat));
	};

	// ---- 画像レイヤー ----

	const layersRef = useRef(layers);
	layersRef.current = layers;

	/** 読み込み中の多重実行（ドロップ + 貼り付けの同時発生など）を防ぐ */
	const addingRef = useRef(false);

	const addImageFiles = async (files: File[]) => {
		if (addingRef.current) {
			toast.info("画像を読み込み中です。少し待ってからもう一度お試しください");
			return;
		}
		const room = MAX_IMAGE_LAYERS - layersRef.current.length;
		if (room <= 0) {
			toast.error(`画像は ${MAX_IMAGE_LAYERS} 枚まで追加できます`);
			return;
		}
		if (files.length > room) {
			toast.info(`画像は ${MAX_IMAGE_LAYERS} 枚までのため、一部のみ追加します`);
		}
		addingRef.current = true;
		setIsAddingImages(true);
		const added: ImageLayer[] = [];
		try {
			for (const file of files) {
				// 読み込めないファイルで枠を消費しないよう、成功数で上限を判定する
				if (added.length >= room) break;
				try {
					const loaded = await loadImageFile(file);
					added.push(
						createImageLayer(
							createId(),
							loaded.src,
							loaded.width,
							loaded.height,
						),
					);
				} catch (error) {
					toast.error(
						error instanceof ImageFileError
							? error.message
							: "画像を読み込めませんでした",
					);
				}
			}
		} finally {
			addingRef.current = false;
			setIsAddingImages(false);
		}
		if (added.length === 0) return;
		setLayers((prev) =>
			[...prev, ...added].slice(0, Math.max(prev.length, MAX_IMAGE_LAYERS)),
		);
		setSelectedId(added[added.length - 1].id);
		setMobileSection("image");
	};

	const updateLayer = useCallback(
		(id: string, patch: Partial<ImageLayer>) =>
			setLayers((prev) =>
				prev.map((l) => (l.id === id ? { ...l, ...patch } : l)),
			),
		[],
	);

	const removeLayer = (id: string) => {
		const index = layers.findIndex((l) => l.id === id);
		const removed = layers[index];
		if (!removed) return;
		setLayers((prev) => prev.filter((l) => l.id !== id));
		setSelectedId((s) => (s === id ? null : s));
		toast("画像を削除しました", {
			action: {
				label: "元に戻す",
				onClick: () => {
					if (layersRef.current.length >= MAX_IMAGE_LAYERS) {
						toast.error(
							`画像は ${MAX_IMAGE_LAYERS} 枚までのため元に戻せません`,
						);
						return;
					}
					setLayers((prev) =>
						prev.some((l) => l.id === id)
							? prev
							: [...prev.slice(0, index), removed, ...prev.slice(index)],
					);
				},
			},
		});
	};

	// レイヤーと描画用の画像要素を同期する:
	// 消えたレイヤーの画像は解放し、未読み込み（下書き復元・削除の取り消し）は読み込む
	const pendingImagesRef = useRef(new Set<string>());
	useEffect(() => {
		const images = imagesRef.current;
		const pending = pendingImagesRef.current;
		const ids = new Set(layers.map((l) => l.id));
		for (const id of images.keys()) {
			if (!ids.has(id)) images.delete(id);
		}
		for (const layer of layers) {
			if (images.has(layer.id) || pending.has(layer.id)) continue;
			pending.add(layer.id);
			createImageElement(layer.src)
				.then((img) => {
					pending.delete(layer.id);
					if (!layersRef.current.some((l) => l.id === layer.id)) return;
					images.set(layer.id, img);
					setRenderVersion((v) => v + 1);
				})
				.catch(() => {
					pending.delete(layer.id);
					// 壊れた画像のレイヤーは捨てる
					setLayers((prev) => prev.filter((l) => l.id !== layer.id));
				});
		}
	}, [layers]);

	/** 選択中の要素（文字 or 画像）の変形を更新する */
	const transformTarget = useCallback(
		(id: string, patch: Partial<Transform>) => {
			if (id === TEXT_TARGET) setTextTransform((t) => ({ ...t, ...patch }));
			else updateLayer(id, patch);
		},
		[updateLayer],
	);

	const selectTarget = useCallback((id: string | null) => {
		setSelectedId(id);
		if (id) setMobileSection(id === TEXT_TARGET ? "text" : "image");
	}, []);

	// 文字だけを静止状態で描いたマスク。当たり判定を字面で行い、
	// 字の隙間から「文字の後ろ」の画像を選べるようにする
	const textMaskRef = useRef<CanvasRenderingContext2D | null>(null);
	// biome-ignore lint/correctness/useExhaustiveDependencies: renderVersion はフォント読み込み完了後に描き直すための依存
	useEffect(() => {
		if (!textMaskRef.current) {
			const canvas = document.createElement("canvas");
			canvas.width = canvas.height = RENDER_SIZE;
			textMaskRef.current = canvas.getContext("2d", {
				willReadFrequently: true,
			});
		}
		const ctx = textMaskRef.current;
		if (!ctx) return;
		ctx.clearRect(0, 0, RENDER_SIZE, RENDER_SIZE);
		withTransform(ctx, RENDER_SIZE, textTransform, () => {
			ctx.scale(textTransform.scale, textTransform.scale);
			ctx.translate(-RENDER_SIZE / 2, -RENDER_SIZE / 2);
			drawText(ctx, RENDER_SIZE, AP0);
		});
	}, [drawText, textTransform, renderVersion]);

	/** (x, y) の周囲（指先の太さ程度）に文字の字面があるか */
	const isOnTextGlyph = (x: number, y: number): boolean => {
		const ctx = textMaskRef.current;
		if (!ctx) return true;
		const r = Math.max(
			4,
			Math.round(TEXT_HIT_TOLERANCE * displayRatioRef.current),
		);
		const x0 = Math.max(0, Math.round(x) - r);
		const y0 = Math.max(0, Math.round(y) - r);
		const w = Math.min(RENDER_SIZE, Math.round(x) + r) - x0;
		const h = Math.min(RENDER_SIZE, Math.round(y) + r) - y0;
		if (w <= 0 || h <= 0) return false;
		const { data } = ctx.getImageData(x0, y0, w, h);
		for (let i = 3; i < data.length; i += 4) {
			if (data[i] > 16) return true;
		}
		return false;
	};

	const textHitTransform = hasText ? textTransform : null;
	const gestures = useCanvasGestures({
		canvasRef,
		size: RENDER_SIZE,
		selectedId,
		getTarget: (id) =>
			id === TEXT_TARGET
				? textTransform
				: (layers.find((l) => l.id === id) ?? null),
		findAt: (x, y) =>
			findTargetAt(layers, textHitTransform, x, y, RENDER_SIZE, {
				textHit: isOnTextGlyph,
				selectedId,
			}),
		getScaleLimits: (id) =>
			id === TEXT_TARGET ? TEXT_SCALE_LIMITS : SCALE_LIMITS,
		onSelect: selectTarget,
		onTransform: transformTarget,
		onInteractionChange: (active) => {
			interactingRef.current = active;
		},
	});

	// 選択中の画像が消えたら選択を外す（Undo 削除や下書き復元のため）
	useEffect(() => {
		if (
			selectedId &&
			selectedId !== TEXT_TARGET &&
			!layers.some((l) => l.id === selectedId)
		) {
			setSelectedId(null);
		}
	}, [layers, selectedId]);

	// ---- 保存 ----

	/** 編集内容のひとまとまり（下書きと、元に戻す / やり直すで使う） */
	const snapshot = useMemo(
		() => ({
			text,
			fontWeight,
			fontFamily,
			textColor: serializedTextColor,
			backgroundColor,
			textAlign,
			animationType,
			animateImages,
			textTransform,
			layers,
		}),
		[
			text,
			fontWeight,
			fontFamily,
			serializedTextColor,
			backgroundColor,
			textAlign,
			animationType,
			animateImages,
			textTransform,
			layers,
		],
	);

	const save = useSaveEmoji({
		collectDraft: () => ({ type: "TEXT", ...snapshot, savedAt: Date.now() }),
		suggestName: () => text.replace(/\s/g, ""),
	});
	const handleOpenSave = () => {
		if (!rejectIfEmpty()) save.openSaveForm();
	};

	/** シリアライズ済みの文字色を各 state に展開する */
	const applyColorValue = (raw: string) => {
		const parsed = parseTextColor(raw);
		setColorMode(parsed.type);
		if (parsed.type === "solid") {
			setTextColor(parsed.color);
		} else {
			setGradientFrom(parsed.from);
			setGradientTo(parsed.to);
			setGradientDirection(parsed.direction);
		}
	};

	/** 編集内容をまとめて置き換える（画像の読み込みはレイヤー同期の effect に任せる） */
	const applySnapshot = (next: Partial<TextEditorDraft>) => {
		if (next.text !== undefined) setText(next.text);
		if (next.fontWeight) setFontWeight(next.fontWeight);
		if (next.fontFamily) setFontFamily(next.fontFamily);
		if (next.textColor) applyColorValue(next.textColor);
		if (next.backgroundColor !== undefined)
			setBackgroundColor(next.backgroundColor);
		if (next.textAlign) setTextAlign(next.textAlign);
		if (next.animationType !== undefined) setAnimationType(next.animationType);
		if (next.animateImages !== undefined) setAnimateImages(next.animateImages);
		if (next.textTransform) setTextTransform(next.textTransform);
		if (next.layers) setLayers(next.layers);
	};

	const history = useUndoHistory(snapshot, applySnapshot, isComposing);

	/** 打った文字はそのままに、見た目だけを変える */
	const applyLook = (look: EmojiLook) =>
		applySnapshot({
			fontFamily: look.fontFamily,
			fontWeight: look.fontWeight,
			textColor: look.textColor,
			backgroundColor: look.backgroundColor,
		});
	const isLookApplied = (look: EmojiLook) =>
		look.fontFamily === fontFamily &&
		look.fontWeight === fontWeight &&
		look.textColor === serializedTextColor &&
		look.backgroundColor === backgroundColor;

	// ログイン往復後の下書き復元（編集モードでは提案しない）
	const [availableDraft, setAvailableDraft] = useState<TextEditorDraft | null>(
		null,
	);
	// biome-ignore lint/correctness/useExhaustiveDependencies: 最初に開いたときだけ調べる
	useEffect(() => {
		if (initialValues) return;
		const draft = loadDraft();
		if (draft?.type !== "TEXT") return;
		if (resume) {
			restoreDraft(draft);
			setShouldOpenSave(true);
		} else {
			setAvailableDraft(draft);
		}
	}, []);

	// ログインの続きでは、ログイン状態が読めしだい保存フォームを開く
	const [shouldOpenSave, setShouldOpenSave] = useState(false);
	// biome-ignore lint/correctness/useExhaustiveDependencies: ログイン状態の変化だけを待つ
	useEffect(() => {
		if (!shouldOpenSave || !save.isLoggedIn) return;
		setShouldOpenSave(false);
		save.openSaveForm();
	}, [shouldOpenSave, save.isLoggedIn]);

	const restoreDraft = (draft: TextEditorDraft) => {
		setAvailableDraft(null);
		clearDraft();
		const restored = draft.layers ?? [];
		applySnapshot({
			...draft,
			layers: [
				...restored,
				...layers.filter((l) => !restored.some((r) => r.id === l.id)),
			].slice(0, MAX_IMAGE_LAYERS),
		});
		if (draft.imagesDropped) {
			toast.warning(
				"続きを開きました（画像は大きすぎたため、もう一度追加してください）",
			);
		} else {
			toast.success("続きを開きました");
		}
	};

	const discardDraft = () => {
		clearDraft();
		setAvailableDraft(null);
	};

	const handleSaveSubmit = async () => {
		const imageData = await buildImage();
		if (!imageData) return;
		save.submitSave({
			editorType: "TEXT",
			imageData,
			text,
			fontWeight: Number.parseInt(fontWeight, 10),
			fontFamily,
			textColor: serializedTextColor,
			backgroundColor: backgroundColor || undefined,
		});
	};

	// ---- キーボード / クリップボード ----

	// 最新のハンドラを ref 経由で参照し、リスナーは一度だけ張る
	const shortcutActionsRef = useRef({
		undo: () => {},
		redo: () => {},
		save: () => {},
		download: () => {},
		remove: (_id: string) => {},
		nudge: (_dx: number, _dy: number) => {},
		addFiles: (_files: File[]) => {},
		deselect: () => {},
		selectedId: null as string | null,
		active: true,
	});
	shortcutActionsRef.current = {
		undo: history.undo,
		redo: history.redo,
		save: handleOpenSave,
		download: handleDownload,
		remove: removeLayer,
		nudge: (dx, dy) => {
			if (!selectedId) return;
			const target = selectedId === TEXT_TARGET ? textTransform : selectedLayer;
			if (!target) return;
			transformTarget(
				selectedId,
				constrainPosition(target.x + dx, target.y + dy, false),
			);
		},
		addFiles: addImageFiles,
		deselect: () => setSelectedId(null),
		selectedId,
		active,
	};

	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			const actions = shortcutActionsRef.current;
			if (!actions.active) return;
			if (e.metaKey || e.ctrlKey) {
				const key = e.key.toLowerCase();
				// 入力欄では、ブラウザ標準の取り消しに任せる
				if ((key === "z" || key === "y") && !isTypingTarget(e.target)) {
					e.preventDefault();
					if (key === "y" || e.shiftKey) actions.redo();
					else actions.undo();
				} else if (key === "s") {
					e.preventDefault();
					actions.save();
				} else if (e.key === "Enter") {
					e.preventDefault();
					actions.download();
				}
				return;
			}
			if (!actions.selectedId || isTypingTarget(e.target)) return;
			// スライダー操作中の矢印キーはスライダーに任せる
			if (
				e.target instanceof HTMLElement &&
				e.target.closest("[role=slider]")
			) {
				return;
			}
			// ダイアログなどが開いているときはページ側の操作をしない
			if (
				e.defaultPrevented ||
				document.querySelector(
					"[role=dialog],[role=alertdialog],[role=listbox],[role=menu]",
				)
			) {
				return;
			}
			const step = (e.shiftKey ? 8 : 1) / EXPORT_SIZE;
			const arrows: Record<string, [number, number]> = {
				ArrowLeft: [-step, 0],
				ArrowRight: [step, 0],
				ArrowUp: [0, -step],
				ArrowDown: [0, step],
			};
			if (arrows[e.key]) {
				e.preventDefault();
				actions.nudge(...arrows[e.key]);
			} else if (
				(e.key === "Delete" || e.key === "Backspace") &&
				actions.selectedId !== TEXT_TARGET
			) {
				e.preventDefault();
				actions.remove(actions.selectedId);
			} else if (e.key === "Escape") {
				actions.deselect();
			}
		};
		const onPaste = (e: ClipboardEvent) => {
			if (!shortcutActionsRef.current.active) return;
			const files = imageFilesFrom(e.clipboardData);
			if (files.length === 0) return;
			// 入力欄へのテキスト貼り付け（Excel などは画像も同時に載る）は邪魔しない
			if (
				isTypingTarget(e.target) &&
				e.clipboardData?.types.includes("text/plain")
			) {
				return;
			}
			e.preventDefault();
			shortcutActionsRef.current.addFiles(files);
		};
		window.addEventListener("keydown", onKeyDown);
		window.addEventListener("paste", onPaste);
		return () => {
			window.removeEventListener("keydown", onKeyDown);
			window.removeEventListener("paste", onPaste);
		};
	}, []);

	const dropHandlers = {
		onDragOver: (e: React.DragEvent) => {
			if (!Array.from(e.dataTransfer.types).includes("Files")) return;
			e.preventDefault();
			setIsDragOver(true);
		},
		onDragLeave: (e: React.DragEvent) => {
			if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
				setIsDragOver(false);
			}
		},
		onDrop: (e: React.DragEvent) => {
			e.preventDefault();
			setIsDragOver(false);
			const files = imageFilesFrom(e.dataTransfer);
			if (files.length > 0) addImageFiles(files);
		},
	};

	/** モバイルでは選択中のセクションだけ表示し、PC では全部並べる */
	const sectionClass = (key: SettingsSection) =>
		cn(
			"lg:border-t lg:pt-6 lg:first:border-t-0 lg:first:pt-0",
			mobileSection !== key && "hidden lg:block",
		);

	const chooseAnimation = (type: AnimType | null) => {
		setAnimationType(type);
		// 選択中は動きを止めて見せるので、外さないと選んだ動きが見えない
		setSelectedId(null);
	};

	// PC では設定が縦に並ぶので、指定された設定が見える位置まで送る
	const settingsRef = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (initialSection === "text") return;
		if (!window.matchMedia("(min-width: 1024px)").matches) return;
		settingsRef.current
			?.querySelector(`[data-section="${initialSection}"]`)
			?.scrollIntoView({ block: "start" });
	}, [initialSection]);

	const invisibleTheme =
		hasText && layers.length === 0
			? hardToSeeTheme(colorValue, backgroundColor)
			: null;
	const weightOptions = fontWeightOptions(fontFamily);
	const brokenText = autoLineBreak(text);
	const sampleText = text.trim().split("\n")[0].slice(0, 2) || "あア";

	const selectionLabel = isTextSelected
		? "文字を選択中"
		: selectedLayer
			? `画像 ${layers.indexOf(selectedLayer) + 1} を選択中`
			: null;

	return (
		<div {...dropHandlers} className="flex flex-1 flex-col">
			{availableDraft && (
				<DraftBanner
					onRestore={() => restoreDraft(availableDraft)}
					onDiscard={discardDraft}
				/>
			)}

			<div className="grid grid-cols-[minmax(0,1fr)] gap-4 pb-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
				{/* ==== プレビュー（モバイルは上部に固定、PC は左に固定） ==== */}
				<div className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-30 -mx-4 self-start border-b bg-background px-4 pt-1 lg:top-24 lg:mx-0 lg:border-b-0 lg:p-0">
					<div className="relative flex items-stretch gap-3 lg:gap-4">
						<div
							className="shrink-0 self-start overflow-hidden rounded-md border"
							style={isTransparent ? CHECKER_STYLE : undefined}
						>
							<canvas
								ref={canvasRef}
								role="img"
								aria-label="絵文字プレビュー（ドラッグで文字や画像を移動）"
								className="block h-[min(46vw,11.5rem)] w-[min(46vw,11.5rem)] touch-none select-none sm:h-64 sm:w-64 lg:h-56 lg:w-56 xl:h-80 xl:w-80"
								{...gestures}
								onPointerEnter={(e) => {
									if (e.pointerType === "mouse") hoveringRef.current = true;
								}}
								onPointerLeave={() => {
									hoveringRef.current = false;
								}}
								onContextMenu={(e) => e.preventDefault()}
							/>
						</div>

						<div className="flex min-w-0 flex-1 flex-col gap-2 lg:gap-3">
							<div className="flex items-center gap-1">
								<Button
									variant="outline"
									size="sm"
									className="px-2.5"
									onClick={history.undo}
									disabled={!history.canUndo}
									aria-label="元に戻す"
									title="元に戻す (Ctrl+Z)"
								>
									<Undo2 />
								</Button>
								<Button
									variant="outline"
									size="sm"
									className="px-2.5"
									onClick={history.redo}
									disabled={!history.canRedo}
									aria-label="やり直す"
									title="やり直す (Ctrl+Shift+Z)"
								>
									<Redo2 />
								</Button>
								{selectionLabel && (
									<button
										type="button"
										onClick={() => setSelectedId(null)}
										aria-label={`選択を解除（${selectionLabel}）`}
										className="ml-auto hidden h-9 items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-xs hover:bg-accent sm:inline-flex lg:hidden xl:inline-flex"
									>
										{selectionLabel}
										<X className="h-4 w-4" />
									</button>
								)}
							</div>
							<div>
								<p className="mb-1 text-xs text-muted-foreground lg:text-sm">
									Slack での見え方
								</p>
								<ChatPreview ref={chatPreviewRef} />
							</div>
						</div>

						{isDragOver && (
							<div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-md border-2 border-dashed border-foreground bg-brand font-bold text-brand-foreground">
								<ImagePlus className="mr-2 h-5 w-5" />
								ここに落として画像を追加
							</div>
						)}
					</div>

					{invisibleTheme && (
						<p
							aria-live="polite"
							className="mt-2 text-xs leading-relaxed lg:mt-3 lg:text-sm"
						>
							<strong>
								{invisibleTheme === "dark" ? "暗い画面" : "明るい画面"}
								の人には、ほとんど見えません。
							</strong>
							文字色を変えるか、背景色を付けてください。
						</p>
					)}

					{/* モバイル用の設定セクション切り替え */}
					<nav
						aria-label="設定の切り替え"
						className="mt-2 grid grid-cols-5 lg:hidden"
					>
						{SETTINGS_SECTIONS.map(({ key, label }) => (
							<button
								key={key}
								type="button"
								onClick={() => setMobileSection(key)}
								aria-pressed={mobileSection === key}
								className={cn(
									"h-11 border-b-4 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
									mobileSection === key
										? "border-brand font-bold"
										: "border-transparent text-muted-foreground",
								)}
							>
								{label}
								{key === "image" && layers.length > 0 && (
									<span className="ml-1 tabular-nums">{layers.length}</span>
								)}
							</button>
						))}
					</nav>
				</div>

				{/* ==== 設定 ==== */}
				<div ref={settingsRef} className="space-y-6">
					{/* 文字と見た目 */}
					<section
						data-section="text"
						className={cn("space-y-3", sectionClass("text"))}
					>
						<div className="flex items-center justify-between">
							<label htmlFor="emoji-text" className="text-base font-bold">
								文字
							</label>
							<span
								className={cn(
									"text-xs tabular-nums",
									charCount >= TEXT_LIMITS.maxTotalChars
										? "font-bold text-destructive"
										: "text-muted-foreground",
								)}
							>
								{charCount}/{TEXT_LIMITS.maxTotalChars}文字・{lineCount}/
								{TEXT_LIMITS.maxLines}行
							</span>
						</div>
						<textarea
							id="emoji-text"
							value={text}
							onChange={handleTextChange}
							onCompositionStart={handleCompositionStart}
							onCompositionEnd={handleCompositionEnd}
							placeholder="例：おつかれさま（空のままなら画像だけの絵文字になります）"
							rows={2}
							className="block w-full resize-none rounded-md border border-input bg-background px-3.5 py-2.5 text-lg leading-snug [field-sizing:content] placeholder:text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						/>
						{!text.includes("\n") && brokenText !== text && (
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() => setText(brokenText)}
							>
								<WrapText />
								読みやすく改行する
							</Button>
						)}

						<div className="space-y-2 pt-2">
							<SectionLabel>見た目を選ぶ</SectionLabel>
							<div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
								{EMOJI_TEMPLATES.map((look) => {
									const isApplied = isLookApplied(look);
									return (
										<button
											key={look.id}
											type="button"
											onClick={() => applyLook(look)}
											aria-pressed={isApplied}
											aria-label={`「${look.label}」の見本と同じ見た目にする`}
											className={cn(
												"overflow-hidden rounded-md border bg-white transition-shadow",
												isApplied
													? "ring-2 ring-foreground ring-offset-2 ring-offset-background"
													: "hover:border-foreground",
											)}
										>
											<EmojiThumb text={text.trim() || look.text} look={look} />
										</button>
									);
								})}
							</div>
							<p className="text-xs text-muted-foreground">
								選んだあとに、書体や色を変えられます。
							</p>
						</div>

						<details className="group border-t pt-1">
							<summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-md text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
								文字の大きさと傾きを調整する
								<ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
							</summary>
							<div className="space-y-1 pb-2">
								<SliderRow
									id="text-scale"
									label="大きさ"
									value={textTransform.scale * 100}
									min={TEXT_SCALE_LIMITS.min * 100}
									max={TEXT_SCALE_LIMITS.max * 100}
									unit="%"
									onChange={(v) =>
										setTextTransform((t) => ({ ...t, scale: v / 100 }))
									}
								/>
								<SliderRow
									id="text-rotation"
									label="傾き"
									value={textTransform.rotation}
									min={-180}
									max={180}
									unit="°"
									onChange={(v) =>
										setTextTransform((t) => ({ ...t, rotation: v }))
									}
								/>
								<div className="flex flex-wrap items-center justify-between gap-2">
									<p className="text-xs text-muted-foreground">
										位置は、プレビューの文字をドラッグして動かせます。
									</p>
									<Button
										type="button"
										variant="ghost"
										size="sm"
										onClick={() => setTextTransform(DEFAULT_TEXT_TRANSFORM)}
										disabled={
											textTransform.x === DEFAULT_TEXT_TRANSFORM.x &&
											textTransform.y === DEFAULT_TEXT_TRANSFORM.y &&
											textTransform.scale === DEFAULT_TEXT_TRANSFORM.scale &&
											textTransform.rotation === DEFAULT_TEXT_TRANSFORM.rotation
										}
									>
										<RotateCcw />
										最初の位置に戻す
									</Button>
								</div>
							</div>
						</details>
					</section>

					{/* 動き */}
					<section
						data-section="anim"
						className={cn("scroll-mt-20 space-y-3", sectionClass("anim"))}
					>
						<div className="flex items-baseline justify-between gap-3">
							<SectionLabel>動き</SectionLabel>
							<span className="text-xs text-muted-foreground">
								動かすと GIF になります
							</span>
						</div>
						<div className="grid grid-cols-3 gap-2 min-[480px]:grid-cols-4 xl:grid-cols-6">
							{(
								[
									[null, "なし"],
									...(
										Object.entries(ANIM_CONFIGS) as [AnimType, AnimConfig][]
									).map(([key, cfg]) => [key, cfg.label] as const),
								] as const
							).map(([key, label]) => (
								<button
									key={key ?? "none"}
									type="button"
									onClick={() => chooseAnimation(key)}
									aria-pressed={animationType === key}
									className={cn(
										"min-h-11 px-1 text-xs min-[380px]:text-sm",
										choiceClass(animationType === key),
										animationType === key && "font-bold",
									)}
								>
									{label}
								</button>
							))}
						</div>
						{layers.length > 0 && (
							<div className="flex items-center justify-between gap-3">
								<Label
									htmlFor="animate-images"
									className="cursor-pointer text-sm"
								>
									画像も一緒に動かす
								</Label>
								<Switch
									id="animate-images"
									checked={animateImages}
									onCheckedChange={setAnimateImages}
								/>
							</div>
						)}
					</section>

					{/* 書体 */}
					<section
						data-section="font"
						className={cn("scroll-mt-20 space-y-3", sectionClass("font"))}
					>
						<SectionLabel>書体</SectionLabel>
						<div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-6">
							{FONTS.map((font) => (
								<FontButton
									key={font.value}
									font={font}
									sample={sampleText}
									isSelected={fontFamily === font.value}
									onSelect={() => setFontFamily(font.value)}
								/>
							))}
						</div>

						<div className="flex flex-wrap gap-x-6 gap-y-3 pt-1">
							{weightOptions.length > 0 ? (
								<div className="flex items-center gap-2.5">
									<span className="text-sm">太さ</span>
									<SegmentedControl
										ariaLabel="文字の太さ"
										value={
											weightOptions.some((w) => w.value === fontWeight)
												? fontWeight
												: "700"
										}
										onChange={setFontWeight}
										options={weightOptions.map((fw) => [fw.value, fw.label])}
									/>
								</div>
							) : (
								<p className="flex min-h-10 items-center text-sm text-muted-foreground sm:min-h-9">
									この書体の太さは1種類です。
								</p>
							)}
							<div className="flex items-center gap-2.5">
								<span className="text-sm">揃え</span>
								<SegmentedControl
									ariaLabel="文字揃え"
									value={textAlign}
									onChange={setTextAlign}
									options={TEXT_ALIGNS.map((a) => [
										a.value,
										a.label.replace("揃え", ""),
									])}
								/>
							</div>
						</div>
					</section>

					{/* 色 */}
					<section
						data-section="color"
						className={cn("scroll-mt-20 space-y-5", sectionClass("color"))}
					>
						<div className="space-y-3">
							<div className="flex flex-wrap items-center justify-between gap-3">
								<SectionLabel>文字の色</SectionLabel>
								<SegmentedControl
									ariaLabel="文字色の種類"
									value={colorMode}
									onChange={setColorMode}
									options={[
										["solid", "1色"],
										["gradient", "グラデーション"],
									]}
								/>
							</div>
							{colorMode === "solid" ? (
								<ColorPicker
									value={textColor}
									onChange={setTextColor}
									label="文字の色"
								/>
							) : (
								<div className="space-y-4">
									<div className="flex items-center gap-3">
										<SegmentedControl
											ariaLabel="グラデーションの向き"
											value={gradientDirection}
											onChange={setGradientDirection}
											options={[
												["vertical", "上から下へ"],
												["horizontal", "左から右へ"],
											]}
										/>
										{/* グラデーションのプレビュー */}
										<span
											aria-hidden="true"
											className="h-9 flex-1 rounded-md border"
											style={{
												background: `linear-gradient(${
													gradientDirection === "vertical"
														? "to bottom"
														: "to right"
												}, ${gradientFrom}, ${gradientTo})`,
											}}
										/>
									</div>
									<div className="space-y-2">
										<p className="text-sm">
											{gradientDirection === "vertical" ? "上の色" : "左の色"}
										</p>
										<ColorPicker
											value={gradientFrom}
											onChange={setGradientFrom}
											label={
												gradientDirection === "vertical" ? "上の色" : "左の色"
											}
										/>
									</div>
									<div className="space-y-2">
										<p className="text-sm">
											{gradientDirection === "vertical" ? "下の色" : "右の色"}
										</p>
										<ColorPicker
											value={gradientTo}
											onChange={setGradientTo}
											label={
												gradientDirection === "vertical" ? "下の色" : "右の色"
											}
										/>
									</div>
								</div>
							)}
						</div>
						<div className="space-y-3">
							<div className="flex items-baseline justify-between gap-3">
								<SectionLabel>背景の色</SectionLabel>
								{isTransparent && (
									<span className="text-xs text-muted-foreground">
										いまは透明です
									</span>
								)}
							</div>
							<ColorPicker
								value={backgroundColor}
								onChange={setBackgroundColor}
								allowTransparent
								label="背景の色"
							/>
						</div>
					</section>

					{/* 画像 */}
					<div
						data-section="image"
						className={cn("scroll-mt-20", sectionClass("image"))}
					>
						<ImageLayersPanel
							layers={layers}
							selectedId={selectedLayer?.id ?? null}
							onSelect={selectTarget}
							onAddFiles={addImageFiles}
							onUpdate={updateLayer}
							onRemove={removeLayer}
							onMove={(id, to) => setLayers((prev) => moveLayer(prev, id, to))}
							isLoading={isAddingImages}
						/>
					</div>
				</div>
			</div>

			<EditorActionBar
				leading={
					<>
						<span className="hidden sm:inline-flex">
							<ShortcutHelp shortcuts={TEXT_SHORTCUTS} enabled={active} />
						</span>
						<span className="hidden truncate text-sm text-muted-foreground md:block">
							{animationType
								? `動く画像（GIF）・${ANIM_CONFIGS[animationType].label}`
								: "動かない画像（PNG）"}
						</span>
					</>
				}
				onDownload={handleDownload}
				isBusy={isGeneratingGif}
				onSave={handleOpenSave}
			/>

			<DownloadedDialog
				file={downloads.file}
				open={downloads.showSteps}
				onOpenChange={downloads.setShowSteps}
			/>
			<SaveDialogs
				save={save}
				onSubmit={handleSaveSubmit}
				busyLabel={isGeneratingGif ? "GIF を作成中..." : undefined}
			/>
		</div>
	);
}

/** 書体を選ぶタイル。いま打っている文字で見せる */
function FontButton({
	font,
	sample,
	isSelected,
	onSelect,
}: {
	font: EmojiFont;
	sample: string;
	isSelected: boolean;
	onSelect: () => void;
}) {
	const ref = useRef<HTMLButtonElement>(null);
	// 書体の一覧が画面に出てくるまで、フォントを読み込まない
	useEffect(() => {
		const button = ref.current;
		if (!button) return;
		const observer = new IntersectionObserver((entries) => {
			if (!entries.some((e) => e.isIntersecting)) return;
			observer.disconnect();
			loadEmojiFont(font.value, "400", sample);
		});
		observer.observe(button);
		return () => observer.disconnect();
	}, [font.value, sample]);

	return (
		<button
			ref={ref}
			type="button"
			onClick={onSelect}
			aria-pressed={isSelected}
			title={font.value}
			className={cn(
				"flex min-w-0 flex-col items-center gap-1 px-1 pb-1.5 pt-2.5",
				choiceClass(isSelected),
			)}
		>
			<span
				aria-hidden="true"
				className="text-2xl leading-none"
				style={{ fontFamily: `'${font.value}', sans-serif` }}
			>
				{sample}
			</span>
			<span className="max-w-full truncate text-xs">{font.label}</span>
		</button>
	);
}
