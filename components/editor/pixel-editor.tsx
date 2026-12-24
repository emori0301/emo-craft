"use client";

import {
	Circle,
	Eraser,
	ImagePlus,
	Loader2,
	Minus,
	PaintBucket,
	Pause,
	Pencil,
	Pipette,
	Play,
	Plus,
	Redo2,
	Square,
	Trash2,
	Triangle,
	Undo2,
	ZoomIn,
	ZoomOut,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { DownloadedDialog } from "@/components/editor/downloaded-dialog";
import {
	ChatPreview,
	CHECKER_SMALL_STYLE,
	COLOR_PRESETS,
	checkerStyle,
	colorName,
	DraftBanner,
	drawChatPreview,
	EditorActionBar,
	isTypingTarget,
	reportSlackSize,
	SaveDialogs,
	SectionLabel,
	SegmentedControl,
	swatchClass,
} from "@/components/editor/editor-ui";
import { PixelImportDialog } from "@/components/editor/pixel-import-dialog";
import {
	ShortcutHelp,
	type ShortcutItem,
} from "@/components/editor/shortcut-help";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useDownloadEmoji } from "@/hooks/use-download-emoji";
import { useSaveEmoji } from "@/hooks/use-save-emoji";
import { EXPORT_SIZE, SLACK_EMOJI_MAX_BYTES } from "@/lib/editor/constants";
import {
	clearDraft,
	loadDraft,
	type PixelEditorDraft,
} from "@/lib/editor/draft";
import { encodeGifWithinLimit, type GifFrame } from "@/lib/editor/gif";
import {
	createImageElement,
	ImageFileError,
	loadImageFile,
} from "@/lib/editor/image-file";
import {
	type Cell,
	createEmptyGrid,
	floodFill,
	plotCircle,
	plotLine,
	plotRect,
	plotTriangle,
} from "@/lib/pixel/shapes";
import {
	DEFAULT_FRAME_DELAY,
	hasTransparentCell,
	isTransparent,
	MAX_PIXEL_FRAMES,
	TRANSPARENT,
} from "@/lib/pixel/pixel-data";
import { cn, createId } from "@/lib/utils";

const FIXED_DISPLAY_SIZE = 512;
const MAX_FRAMES = MAX_PIXEL_FRAMES;

/** キャンバスの表示基準サイズ（ズーム 100% 時） */
const BASE_DISPLAY_SIZE = 384;
const ZOOM_MIN = 0.5;
const ZOOM_MAX = 2.5;
const ZOOM_STEP = 0.25;

const DEFAULT_COLORS = [
	...COLOR_PRESETS.filter((c) => c !== "#0891b2"),
	"#78716c",
];

type ToolType =
	| "pencil"
	| "eraser"
	| "bucket"
	| "eyedropper"
	| "line"
	| "rect"
	| "circle"
	| "triangle";

const TOOL_DEFS: {
	tool: ToolType;
	label: string;
	shortcut: string;
	icon: React.ReactNode;
}[] = [
	{
		tool: "pencil",
		label: "ペン",
		shortcut: "P",
		icon: <Pencil className="h-4 w-4" />,
	},
	{
		tool: "eraser",
		label: "消しゴム",
		shortcut: "E",
		icon: <Eraser className="h-4 w-4" />,
	},
	{
		tool: "bucket",
		label: "塗る",
		shortcut: "F",
		icon: <PaintBucket className="h-4 w-4" />,
	},
	{
		tool: "eyedropper",
		label: "スポイト",
		shortcut: "I",
		icon: <Pipette className="h-4 w-4" />,
	},
	{
		tool: "line",
		label: "直線",
		shortcut: "L",
		icon: <Minus className="h-4 w-4" />,
	},
	{
		tool: "rect",
		label: "四角",
		shortcut: "R",
		icon: <Square className="h-4 w-4" />,
	},
	{
		tool: "circle",
		label: "円",
		shortcut: "C",
		icon: <Circle className="h-4 w-4" />,
	},
	{
		tool: "triangle",
		label: "三角",
		shortcut: "T",
		icon: <Triangle className="h-4 w-4" />,
	},
];

const SHAPE_TOOLS: ToolType[] = ["line", "rect", "circle", "triangle"];

const PIXEL_SHORTCUTS: ShortcutItem[] = [
	{ keys: ["P"], description: "ペン" },
	{ keys: ["E"], description: "消しゴム" },
	{ keys: ["F"], description: "塗りつぶし" },
	{ keys: ["I"], description: "スポイト" },
	{ keys: ["L"], description: "直線" },
	{ keys: ["R"], description: "四角形" },
	{ keys: ["C"], description: "円" },
	{ keys: ["T"], description: "三角形" },
	{ keys: ["Alt", "クリック"], description: "その場でスポイト（色を拾う）" },
	{ keys: ["G"], description: "グリッド線の表示 / 非表示" },
	{ keys: ["+", "−"], description: "ズームイン / ズームアウト" },
	{ keys: ["⌘/Ctrl", "Z"], description: "元に戻す" },
	{ keys: ["⌘/Ctrl", "Shift", "Z"], description: "やり直す" },
	{ keys: ["Esc"], description: "図形の描画をキャンセル" },
	{ keys: ["1", "〜", "8"], description: "コマを選ぶ" },
	{ keys: ["Space"], description: "再生 / 停止（コマが2つ以上のとき）" },
	{ keys: ["⌘/Ctrl", "S"], description: "マイ絵文字に保存" },
	{ keys: ["⌘/Ctrl", "Enter"], description: "ダウンロード" },
	{ keys: ["?"], description: "ショートカット一覧を表示" },
];

/** 描画色のパレット（プリセット + カスタム + カラーコード入力） */
function PixelPalette({
	drawColor,
	customColor,
	isEraser,
	onPick,
	onCustomText,
	compact = false,
}: {
	drawColor: string;
	customColor: string;
	isEraser: boolean;
	onPick: (color: string) => void;
	onCustomText: (text: string) => void;
	/** モバイル用: 1行の横スクロール表示 */
	compact?: boolean;
}) {
	return (
		<div className={cn(compact ? "flex items-center gap-1.5" : "space-y-2.5")}>
			<div
				className={cn(
					"flex gap-2",
					compact
						? "min-w-0 flex-1 overflow-x-auto p-1 [scrollbar-width:none]"
						: "flex-wrap",
				)}
			>
				{DEFAULT_COLORS.map((color) => {
					const selected = drawColor === color && !isEraser;
					return (
						<button
							key={color}
							type="button"
							onClick={() => onPick(color)}
							aria-label={`${colorName(color)}で描く`}
							aria-pressed={selected}
							title={colorName(color)}
							className={swatchClass(selected)}
							style={{ backgroundColor: color }}
						/>
					);
				})}
			</div>
			<div className="flex shrink-0 items-center gap-2">
				<input
					type="color"
					value={customColor}
					onChange={(e) => onPick(e.target.value)}
					aria-label="ほかの色で描く"
					title="ほかの色"
					className="h-10 w-11 flex-shrink-0 cursor-pointer rounded-md border border-input bg-background p-1 sm:h-9"
				/>
				{!compact && (
					<input
						type="text"
						value={customColor}
						onChange={(e) => onCustomText(e.target.value)}
						aria-label="カラーコード"
						className="h-9 w-28 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						placeholder="#000000"
					/>
				)}
			</div>
		</div>
	);
}

/** フレームのサムネイル（グリッド線なしの縮小プレビュー） */
function FrameThumb({
	frame,
	gridSize,
	selected,
	index,
	onClick,
}: {
	frame: string[][];
	gridSize: number;
	selected: boolean;
	index: number;
	onClick: () => void;
}) {
	const ref = useRef<HTMLCanvasElement>(null);

	useEffect(() => {
		const canvas = ref.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		const T = 64;
		canvas.width = canvas.height = T;
		const cs = T / gridSize;
		for (let row = 0; row < gridSize; row++) {
			for (let col = 0; col < gridSize; col++) {
				ctx.fillStyle = frame[row][col];
				ctx.fillRect(col * cs, row * cs, cs, cs);
			}
		}
	}, [frame, gridSize]);

	return (
		<button
			type="button"
			onClick={onClick}
			aria-label={`${index + 1} コマ目を選ぶ`}
			aria-pressed={selected}
			className={cn(
				"relative shrink-0 overflow-hidden rounded-md border",
				selected
					? "border-foreground outline outline-2 outline-foreground"
					: "hover:border-foreground",
			)}
		>
			<canvas
				ref={ref}
				className="block h-14 w-14"
				style={{ ...CHECKER_SMALL_STYLE, imageRendering: "pixelated" }}
			/>
			<span className="absolute bottom-0 right-0 rounded-tl bg-background px-1 text-xs tabular-nums">
				{index + 1}
			</span>
		</button>
	);
}

interface PixelEditorInitialValues {
	/** 全フレーム（保存済みの絵文字を編集するとき） */
	frames?: string[][][];
	frameDelay?: number;
	pixelCanvasSize?: number;
	/** 保存されていた画像の形式（アニメーションを PNG で保存していた場合もある） */
	outputFormat?: "png" | "gif";
}

export function PixelEditor({
	initialValues,
	active = true,
	resume = false,
}: {
	initialValues?: PixelEditorInitialValues;
	/** タブが表示中かどうか（非表示中はショートカットを無効化） */
	active?: boolean;
	/** ログインから戻ってきたので、下書きを開いて保存の続きへ進む */
	resume?: boolean;
} = {}) {
	const initFrames = initialValues?.frames?.length
		? initialValues.frames
		: [createEmptyGrid(initialValues?.pixelCanvasSize ?? 32)];
	const initSize = initFrames[0].length;
	const copyFrames = (fs: string[][][]) => fs.map((f) => f.map((r) => [...r]));

	const [canvasSize, setCanvasSize] = useState(String(initSize));
	const [frames, setFrames] = useState<string[][][]>(() =>
		copyFrames(initFrames),
	);
	const [frameIds, setFrameIds] = useState<string[]>(() =>
		initFrames.map(() => createId()),
	);
	const [currentFrame, setCurrentFrame] = useState(0);
	// stack と index を1つの state にまとめ、非同期更新での不整合を防ぐ
	const [history, setHistory] = useState<{
		stack: string[][][][];
		index: number;
	}>(() => ({
		stack: [copyFrames(initFrames)],
		index: 0,
	}));
	const [drawColor, setDrawColor] = useState("#000000");
	const [customColor, setCustomColor] = useState("#000000");
	const [activeTool, setActiveTool] = useState<ToolType>("pencil");
	const [isFilled, setIsFilled] = useState(true);
	const [isDrawing, setIsDrawing] = useState(false);
	const [shapeAnchor, setShapeAnchor] = useState<Cell | null>(null);
	const [previewCells, setPreviewCells] = useState<Cell[]>([]);
	const [frameDelay, setFrameDelay] = useState(
		initialValues?.frameDelay ?? DEFAULT_FRAME_DELAY,
	);
	const [isPlaying, setIsPlaying] = useState(false);
	const [outputFormat, setOutputFormat] = useState<"png" | "gif">(
		initialValues?.outputFormat ?? "png",
	);
	const [isSavingGif, setIsSavingGif] = useState(false);
	const [zoom, setZoom] = useState(1);
	const [showGrid, setShowGrid] = useState(true);
	const [hoverCell, setHoverCell] = useState<Cell | null>(null);

	const canvasRef = useRef<HTMLCanvasElement>(null);
	const chatPreviewRef = useRef<HTMLDivElement>(null);

	const size = Number.parseInt(canvasSize, 10);
	const cellSize = FIXED_DISPLAY_SIZE / size;

	// ---- History ----

	const saveToHistory = useCallback((snapshot: string[][][]) => {
		const copy = snapshot.map((f) => f.map((row) => [...row]));
		setHistory((h) => {
			const stack = [...h.stack.slice(0, h.index + 1), copy].slice(-50);
			return { stack, index: stack.length - 1 };
		});
	}, []);

	const undo = useCallback(() => {
		if (history.index <= 0) return;
		const snap = history.stack[history.index - 1];
		setFrames(snap.map((f) => f.map((row) => [...row])));
		setCurrentFrame((cf) => Math.min(cf, snap.length - 1));
		setHistory((h) => ({ ...h, index: h.index - 1 }));
	}, [history]);

	const redo = useCallback(() => {
		if (history.index >= history.stack.length - 1) return;
		const snap = history.stack[history.index + 1];
		setFrames(snap.map((f) => f.map((row) => [...row])));
		setCurrentFrame((cf) => Math.min(cf, snap.length - 1));
		setHistory((h) => ({ ...h, index: h.index + 1 }));
	}, [history]);

	// ---- Canvas size ----

	/** 描いたものが消えるため、確認を待っている変更先のサイズ */
	const [pendingSize, setPendingSize] = useState<string | null>(null);
	const isBlank = frames.every((f) =>
		f.every((row) => row.every(isTransparent)),
	);

	const requestCanvasSize = (newSize: string) => {
		if (isBlank) changeCanvasSize(newSize);
		else setPendingSize(newSize);
	};

	const changeCanvasSize = (newSize: string) => {
		const n = Number.parseInt(newSize, 10);
		const newFrames = [createEmptyGrid(n)];
		setCanvasSize(newSize);
		setFrames(newFrames);
		setFrameIds([createId()]);
		setCurrentFrame(0);
		setHistory({
			stack: [newFrames.map((f) => f.map((row) => [...row]))],
			index: 0,
		});
	};

	// ---- Clear ----

	const clearCanvas = useCallback(() => {
		const newFrames = frames.map((f, i) =>
			i === currentFrame ? createEmptyGrid(size) : f,
		);
		setFrames(newFrames);
		saveToHistory(newFrames);
	}, [size, frames, currentFrame, saveToHistory]);

	// ---- Pencil drawing ----

	// ストロークで実際にセルが変化したかどうか（no-op を履歴に積まないため）
	const strokeDirtyRef = useRef(false);
	/** 直前に塗ったマス。速く動かしても線が途切れないよう、ここから結ぶ */
	const lastCellRef = useRef<Cell | null>(null);

	const drawCell = useCallback(
		(row: number, col: number) => {
			if (row < 0 || row >= size || col < 0 || col >= size) return;
			const color = activeTool === "eraser" ? TRANSPARENT : drawColor;
			setFrames((prev) => {
				const frame = prev[currentFrame];
				if (!frame || frame[row][col] === color) return prev;
				strokeDirtyRef.current = true;
				return prev.map((f, i) => {
					if (i !== currentFrame) return f;
					return f.map((r, ri) => {
						if (ri !== row) return r;
						const next = [...r];
						next[col] = color;
						return next;
					});
				});
			});
		},
		[size, activeTool, drawColor, currentFrame],
	);

	// ---- Shape tools ----

	const computeShapeCells = useCallback(
		(r0: number, c0: number, r1: number, c1: number): Cell[] => {
			switch (activeTool) {
				case "line":
					return plotLine(r0, c0, r1, c1);
				case "rect":
					return plotRect(r0, c0, r1, c1, isFilled);
				case "circle":
					return plotCircle(r0, c0, r1, c1, isFilled);
				case "triangle":
					return plotTriangle(r0, c0, r1, c1, isFilled);
				default:
					return [];
			}
		},
		[activeTool, isFilled],
	);

	const getGridPos = useCallback(
		(e: React.PointerEvent<HTMLCanvasElement>): Cell => {
			const canvas = canvasRef.current;
			if (!canvas) return [-1, -1];
			const rect = canvas.getBoundingClientRect();
			return [
				Math.floor(((e.clientY - rect.top) / rect.height) * size),
				Math.floor(((e.clientX - rect.left) / rect.width) * size),
			];
		},
		[size],
	);

	/**
	 * クリック位置の色を拾って描画色にする（スポイト / Alt+クリック）。
	 * スポイトツールで透明なセルを拾ったときだけ消しゴムに切り替える
	 * （Alt+クリックは一時的な色取りなのでツールは変えない）。
	 */
	const pickColorAt = useCallback(
		(row: number, col: number, switchToEraser: boolean) => {
			const picked = frames[currentFrame]?.[row]?.[col];
			if (!picked) return;
			if (isTransparent(picked)) {
				if (switchToEraser) setActiveTool("eraser");
				return;
			}
			setDrawColor(picked);
			setCustomColor(picked);
		},
		[frames, currentFrame],
	);

	const handlePointerDown = useCallback(
		(e: React.PointerEvent<HTMLCanvasElement>) => {
			e.preventDefault();
			// キャンバス外までドラッグしてもイベントを受け続ける（タッチ操作の安定化）
			e.currentTarget.setPointerCapture(e.pointerId);
			const [row, col] = getGridPos(e);
			if (row < 0 || row >= size || col < 0 || col >= size) return;

			// Alt+クリックはツールに関わらずその場でスポイト
			if (e.altKey || activeTool === "eyedropper") {
				pickColorAt(row, col, activeTool === "eyedropper");
				// スポイトツールで拾ったらペンに戻す（すぐ描ける）
				if (activeTool === "eyedropper")
					setActiveTool((t) => (t === "eraser" ? t : "pencil"));
				return;
			}

			if (activeTool === "bucket") {
				const cells = floodFill(frames[currentFrame], row, col, drawColor);
				if (cells.length > 0) {
					const newFrames = frames.map((f, fi) => {
						if (fi !== currentFrame) return f;
						const g = f.map((r) => [...r]);
						for (const [cr, cc] of cells) g[cr][cc] = drawColor;
						return g;
					});
					setFrames(newFrames);
					saveToHistory(newFrames);
				}
				return;
			}

			if (SHAPE_TOOLS.includes(activeTool)) {
				setShapeAnchor([row, col]);
				setPreviewCells([[row, col]]);
				return;
			}
			strokeDirtyRef.current = false;
			setIsDrawing(true);
			lastCellRef.current = [row, col];
			drawCell(row, col);
		},
		[
			getGridPos,
			size,
			activeTool,
			drawCell,
			pickColorAt,
			frames,
			currentFrame,
			drawColor,
			saveToHistory,
		],
	);

	const handlePointerMove = useCallback(
		(e: React.PointerEvent<HTMLCanvasElement>) => {
			const [row, col] = getGridPos(e);
			// ホバー中のセルをハイライト（描画精度の向上）
			setHoverCell(
				row >= 0 && row < size && col >= 0 && col < size ? [row, col] : null,
			);
			if (shapeAnchor) {
				setPreviewCells(
					computeShapeCells(shapeAnchor[0], shapeAnchor[1], row, col).filter(
						([r, c]) => r >= 0 && r < size && c >= 0 && c < size,
					),
				);
				return;
			}
			if (isDrawing && row >= 0 && row < size && col >= 0 && col < size) {
				const [lastRow, lastCol] = lastCellRef.current ?? [row, col];
				for (const [r, c] of plotLine(lastRow, lastCol, row, col)) {
					drawCell(r, c);
				}
				lastCellRef.current = [row, col];
			}
		},
		[shapeAnchor, computeShapeCells, size, isDrawing, drawCell, getGridPos],
	);

	const commitShape = useCallback(() => {
		if (!shapeAnchor || previewCells.length === 0) {
			setShapeAnchor(null);
			setPreviewCells([]);
			return;
		}
		const color = activeTool === "eraser" ? TRANSPARENT : drawColor;
		const newFrames = frames.map((f, fi) => {
			if (fi !== currentFrame) return f;
			const g = f.map((row) => [...row]);
			for (const [r, c] of previewCells) g[r][c] = color;
			return g;
		});
		setFrames(newFrames);
		saveToHistory(newFrames);
		setShapeAnchor(null);
		setPreviewCells([]);
	}, [
		shapeAnchor,
		previewCells,
		activeTool,
		drawColor,
		frames,
		currentFrame,
		saveToHistory,
	]);

	const handlePointerLeaveCanvas = useCallback(() => {
		setHoverCell(null);
	}, []);

	const handlePointerUpOrLeave = useCallback(() => {
		if (shapeAnchor) {
			commitShape();
			return;
		}
		if (!isDrawing) return;
		// 何も変わらなかったストロークは履歴に積まない
		if (strokeDirtyRef.current) {
			setFrames((current) => {
				saveToHistory(current);
				return current;
			});
			strokeDirtyRef.current = false;
		}
		setIsDrawing(false);
	}, [shapeAnchor, commitShape, isDrawing, saveToHistory]);

	// ---- Keyboard shortcuts ----
	// 最新の状態・ハンドラを ref 経由で参照し、リスナーは一度だけ張る
	const shortcutRef = useRef({
		undo: () => {},
		redo: () => {},
		save: () => {},
		download: () => {},
		togglePlay: () => {},
		selectFrame: (_i: number) => {},
		frameCount: 1,
		active: true,
	});

	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if (!shortcutRef.current.active) return;
			if (isTypingTarget(e.target)) return;
			const actions = shortcutRef.current;

			if (e.metaKey || e.ctrlKey) {
				const key = e.key.toLowerCase();
				if (key === "z") {
					e.preventDefault();
					if (e.shiftKey) actions.redo();
					else actions.undo();
				} else if (key === "y") {
					e.preventDefault();
					actions.redo();
				} else if (key === "s") {
					e.preventDefault();
					actions.save();
				} else if (e.key === "Enter") {
					e.preventDefault();
					actions.download();
				}
				return;
			}

			if (e.key === "Escape") {
				// 描画中の図形をキャンセル
				setShapeAnchor(null);
				setPreviewCells([]);
				return;
			}
			if (e.key === " ") {
				if (actions.frameCount > 1) {
					e.preventDefault();
					actions.togglePlay();
				}
				return;
			}

			// ズーム / グリッド表示
			if (e.key === "+" || e.key === "=") {
				setZoom((z) => Math.min(ZOOM_MAX, z + ZOOM_STEP));
				return;
			}
			if (e.key === "-") {
				setZoom((z) => Math.max(ZOOM_MIN, z - ZOOM_STEP));
				return;
			}
			if (e.key.toLowerCase() === "g") {
				setShowGrid((v) => !v);
				return;
			}

			// ツール切替
			const toolByKey: Record<string, ToolType> = {
				p: "pencil",
				e: "eraser",
				f: "bucket",
				i: "eyedropper",
				l: "line",
				r: "rect",
				c: "circle",
				t: "triangle",
			};
			const tool = toolByKey[e.key.toLowerCase()];
			if (tool) {
				setActiveTool(tool);
				return;
			}

			// 数字キーでフレーム選択
			const num = Number.parseInt(e.key, 10);
			if (num >= 1 && num <= actions.frameCount) {
				actions.selectFrame(num - 1);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, []);

	// Ctrl/⌘ + ホイールでズーム（ブラウザのページズームは抑止）
	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const onWheel = (e: WheelEvent) => {
			if (!(e.ctrlKey || e.metaKey)) return;
			e.preventDefault();
			setZoom((z) =>
				Math.min(
					ZOOM_MAX,
					Math.max(ZOOM_MIN, z + (e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP)),
				),
			);
		};
		canvas.addEventListener("wheel", onWheel, { passive: false });
		return () => canvas.removeEventListener("wheel", onWheel);
	}, []);

	// ---- Frame management ----

	const addFrame = useCallback(() => {
		if (frames.length >= MAX_FRAMES) return;
		const duplicate = frames[currentFrame].map((row) => [...row]);
		const newFrames = [
			...frames.slice(0, currentFrame + 1),
			duplicate,
			...frames.slice(currentFrame + 1),
		];
		const newIds = [
			...frameIds.slice(0, currentFrame + 1),
			createId(),
			...frameIds.slice(currentFrame + 1),
		];
		setFrames(newFrames);
		setFrameIds(newIds);
		setCurrentFrame(currentFrame + 1);
		saveToHistory(newFrames);
		// コマを足した人は動かしたいので、書き出しも GIF にする
		if (frames.length === 1) setOutputFormat("gif");
	}, [frames, frameIds, currentFrame, saveToHistory]);

	const deleteFrame = useCallback(() => {
		if (frames.length <= 1) return;
		const newFrames = frames.filter((_, i) => i !== currentFrame);
		const newIds = frameIds.filter((_, i) => i !== currentFrame);
		setFrames(newFrames);
		setFrameIds(newIds);
		setCurrentFrame(Math.min(currentFrame, newFrames.length - 1));
		saveToHistory(newFrames);
	}, [frames, frameIds, currentFrame, saveToHistory]);

	// ---- Animation playback ----

	useEffect(() => {
		if (!isPlaying || frames.length <= 1) return;
		const id = setInterval(
			() => setCurrentFrame((f) => (f + 1) % frames.length),
			frameDelay,
		);
		return () => clearInterval(id);
	}, [isPlaying, frames.length, frameDelay]);

	useEffect(() => {
		if (frames.length <= 1) setIsPlaying(false);
	}, [frames.length]);

	// ---- Canvas rendering ----
	// コミット済みセルとグリッド線をオフスクリーンにキャッシュし、
	// ドラッグ中のプレビュー更新では合成のみ行う（64×64 で全セル再描画しない）。

	const baseLayerRef = useRef<HTMLCanvasElement | null>(null);
	const baseLayerKeyRef = useRef<{
		frame: string[][] | undefined;
		size: number;
	} | null>(null);
	const gridLayerRef = useRef<HTMLCanvasElement | null>(null);
	const gridLayerSizeRef = useRef<number | null>(null);

	const renderCanvas = useCallback(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		// base layer: フレーム内容が変わったときだけ再描画（frames は不変更新なので同一性比較で足りる）
		const frame = frames[currentFrame];
		if (
			!baseLayerRef.current ||
			baseLayerKeyRef.current?.frame !== frame ||
			baseLayerKeyRef.current?.size !== size
		) {
			const base = baseLayerRef.current ?? document.createElement("canvas");
			base.width = base.height = FIXED_DISPLAY_SIZE;
			const baseCtx = base.getContext("2d");
			if (!baseCtx) return;
			const cells = frame ?? createEmptyGrid(size);
			for (let row = 0; row < size; row++) {
				for (let col = 0; col < size; col++) {
					baseCtx.fillStyle = cells[row][col];
					baseCtx.fillRect(col * cellSize, row * cellSize, cellSize, cellSize);
				}
			}
			baseLayerRef.current = base;
			baseLayerKeyRef.current = { frame, size };
		}

		// grid layer: サイズが変わったときだけ再描画
		if (!gridLayerRef.current || gridLayerSizeRef.current !== size) {
			const grid = gridLayerRef.current ?? document.createElement("canvas");
			grid.width = grid.height = FIXED_DISPLAY_SIZE;
			const gridCtx = grid.getContext("2d");
			if (!gridCtx) return;
			gridCtx.strokeStyle = "#cfcfcf";
			gridCtx.lineWidth = 0.5;
			gridCtx.beginPath();
			for (let i = 0; i <= size; i++) {
				const p = i * cellSize;
				gridCtx.moveTo(p, 0);
				gridCtx.lineTo(p, FIXED_DISPLAY_SIZE);
				gridCtx.moveTo(0, p);
				gridCtx.lineTo(FIXED_DISPLAY_SIZE, p);
			}
			gridCtx.stroke();
			gridLayerRef.current = grid;
			gridLayerSizeRef.current = size;
		}

		// 合成
		if (
			canvas.width !== FIXED_DISPLAY_SIZE ||
			canvas.height !== FIXED_DISPLAY_SIZE
		) {
			canvas.width = FIXED_DISPLAY_SIZE;
			canvas.height = FIXED_DISPLAY_SIZE;
		} else {
			ctx.clearRect(0, 0, FIXED_DISPLAY_SIZE, FIXED_DISPLAY_SIZE);
		}
		ctx.drawImage(baseLayerRef.current, 0, 0);

		if (previewCells.length > 0) {
			ctx.globalAlpha = 0.65;
			// 消しゴムのプレビューは透明だと見えないので白で示す
			ctx.fillStyle = activeTool === "eraser" ? "#ffffff" : drawColor;
			for (const [r, c] of previewCells) {
				ctx.fillRect(c * cellSize, r * cellSize, cellSize, cellSize);
			}
			ctx.globalAlpha = 1;
		}

		if (showGrid) {
			ctx.drawImage(gridLayerRef.current, 0, 0);
		}

		// ホバー中のセルを枠でハイライト
		if (hoverCell && !isPlaying) {
			const [hr, hc] = hoverCell;
			// 白と黒の線を重ね、どの色のマスの上でも見えるようにする
			for (const [color, inset] of [
				["#ffffff", 3],
				["#161616", 1],
			] as const) {
				ctx.strokeStyle = color;
				ctx.lineWidth = 2;
				ctx.strokeRect(
					hc * cellSize + inset,
					hr * cellSize + inset,
					cellSize - inset * 2,
					cellSize - inset * 2,
				);
			}
		}
	}, [
		frames,
		currentFrame,
		previewCells,
		drawColor,
		activeTool,
		size,
		cellSize,
		showGrid,
		hoverCell,
		isPlaying,
	]);

	useEffect(() => {
		renderCanvas();
	}, [renderCanvas]);

	// ---- Export ----

	const renderFrameToCanvas = useCallback(
		(frame: string[][]): HTMLCanvasElement => {
			const canvas = document.createElement("canvas");
			canvas.width = EXPORT_SIZE;
			canvas.height = EXPORT_SIZE;
			const ctx = canvas.getContext("2d");
			if (!ctx) return canvas;
			// 透明なセルは塗らない（背景を透過で書き出す）
			const cs = EXPORT_SIZE / size;
			for (let row = 0; row < size; row++) {
				for (let col = 0; col < size; col++) {
					ctx.fillStyle = frame[row][col];
					ctx.fillRect(col * cs, row * cs, cs, cs);
				}
			}
			return canvas;
		},
		[size],
	);

	// チャットでの見え方（グリッド線なし）
	useEffect(() => {
		const frame = frames[currentFrame];
		if (!frame) return;
		drawChatPreview(chatPreviewRef.current, renderFrameToCanvas(frame));
	}, [frames, currentFrame, renderFrameToCanvas]);

	const getImageData = useCallback(
		() => renderFrameToCanvas(frames[currentFrame]).toDataURL("image/png"),
		[frames, currentFrame, renderFrameToCanvas],
	);

	const buildGifDataUrl = useCallback(async (): Promise<string> => {
		const gifFrames: GifFrame[] = [];
		for (const frame of frames) {
			const canvas = renderFrameToCanvas(frame);
			const ctx = canvas.getContext("2d");
			if (!ctx) continue;
			gifFrames.push({
				imageData: ctx.getImageData(0, 0, EXPORT_SIZE, EXPORT_SIZE),
				delay: frameDelay,
			});
		}
		const fitted = await encodeGifWithinLimit(
			gifFrames,
			EXPORT_SIZE,
			EXPORT_SIZE,
			SLACK_EMOJI_MAX_BYTES,
			{ transparent: hasTransparentCell(frames) },
		);
		reportSlackSize(fitted);
		return fitted.dataUrl;
	}, [frames, renderFrameToCanvas, frameDelay]);

	const [isDownloading, setIsDownloading] = useState(false);
	const downloads = useDownloadEmoji();

	/** 何も描かずに書き出そうとしていたら知らせる */
	const rejectIfBlank = () => {
		if (!isBlank) return false;
		toast.error("まだ何も描かれていません");
		return true;
	};

	const handleDownload = async () => {
		if (isDownloading || rejectIfBlank()) return;
		if (outputFormat === "gif" && frames.length > 1) {
			setIsDownloading(true);
			try {
				downloads.download(await buildGifDataUrl(), `dot_${Date.now()}.gif`);
			} catch {
				toast.error("GIF を作れませんでした");
			} finally {
				setIsDownloading(false);
			}
			return;
		}
		const png = getImageData();
		reportSlackSize(png);
		downloads.download(png, `dot_${Date.now()}.png`);
	};

	// ---- Save ----

	const save = useSaveEmoji({
		collectDraft: () => ({
			type: "PIXEL",
			frames,
			canvasSize: size,
			frameDelay,
			outputFormat,
			savedAt: Date.now(),
		}),
	});

	// ログイン往復後の下書き復元（編集モードでは提案しない）
	const [availableDraft, setAvailableDraft] = useState<PixelEditorDraft | null>(
		null,
	);
	// biome-ignore lint/correctness/useExhaustiveDependencies: 最初に開いたときだけ調べる
	useEffect(() => {
		if (initialValues) return;
		const draft = loadDraft();
		if (draft?.type !== "PIXEL") return;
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

	const handleOpenSave = () => {
		if (!rejectIfBlank()) save.openSaveForm();
	};

	const restoreDraft = (draft: PixelEditorDraft) => {
		const restored = draft.frames.map((f) => f.map((row) => [...row]));
		setCanvasSize(String(draft.canvasSize));
		setFrames(restored);
		setFrameIds(restored.map(() => createId()));
		setCurrentFrame(0);
		setFrameDelay(draft.frameDelay);
		if (draft.outputFormat) setOutputFormat(draft.outputFormat);
		setHistory({
			stack: [restored.map((f) => f.map((row) => [...row]))],
			index: 0,
		});
		clearDraft();
		setAvailableDraft(null);
		toast.success("続きを開きました");
	};

	const discardDraft = () => {
		clearDraft();
		setAvailableDraft(null);
	};

	const handleSaveSubmit = async () => {
		let imageData: string;
		if (outputFormat === "gif" && frames.length > 1) {
			setIsSavingGif(true);
			try {
				imageData = await buildGifDataUrl();
			} finally {
				setIsSavingGif(false);
			}
		} else {
			imageData = getImageData();
			reportSlackSize(imageData);
		}
		save.submitSave({
			editorType: "PIXEL",
			imageData,
			// 全フレームを保存し、編集時にアニメーションごと復元できるようにする
			pixelData: { frames, frameDelay },
			pixelCanvasSize: size,
		});
	};

	// ---- Image import ----

	const importInputRef = useRef<HTMLInputElement>(null);
	const [isImporting, setIsImporting] = useState(false);
	// 読み込みを待つ間に描画やサイズ変更があっても最新の状態に取り込むための ref
	const latestRef = useRef({ frames, currentFrame, size });
	latestRef.current = { frames, currentFrame, size };

	/** 変換設定ダイアログに渡す、読み込み済みの画像 */
	const [importSource, setImportSource] = useState<HTMLImageElement | null>(
		null,
	);

	/** 画像を読み込み、変換設定ダイアログを開く */
	const importImage = async (file: File) => {
		setIsImporting(true);
		try {
			const loaded = await loadImageFile(file);
			setImportSource(await createImageElement(loaded.src));
		} catch (error) {
			toast.error(
				error instanceof ImageFileError
					? error.message
					: "画像を読み込めませんでした",
			);
		} finally {
			setIsImporting(false);
		}
	};

	/** ダイアログで確定したグリッドを、いま選んでいるフレームに取り込む */
	const applyImportedGrid = (grid: string[][]) => {
		setImportSource(null);
		const latest = latestRef.current;
		if (grid.length !== latest.size) {
			toast.error("キャンバスサイズが変わったため取り込めませんでした");
			return;
		}
		const newFrames = latest.frames.map((f, i) =>
			i === latest.currentFrame ? grid : f,
		);
		setFrames(newFrames);
		saveToHistory(newFrames);
		toast.success("写真をドット絵にしました");
	};

	const pickColor = (color: string) => {
		setActiveTool((t) => (t === "eraser" ? "pencil" : t));
		setDrawColor(color);
		setCustomColor(color);
	};

	const handleCustomColorText = (value: string) => {
		setCustomColor(value);
		if (/^#[0-9a-fA-F]{6}$/.test(value)) {
			setActiveTool((t) => (t === "eraser" ? "pencil" : t));
			setDrawColor(value);
		}
	};

	const isShapeTool = SHAPE_TOOLS.includes(activeTool);
	const isAnimated = frames.length > 1;

	// ショートカットから最新のハンドラを呼べるように毎レンダー更新
	shortcutRef.current = {
		undo,
		redo,
		save: handleOpenSave,
		download: handleDownload,
		togglePlay: () => setIsPlaying((p) => !p),
		selectFrame: (i: number) => setCurrentFrame(i),
		frameCount: frames.length,
		active,
	};

	return (
		<div className="flex flex-1 flex-col">
			{availableDraft && (
				<DraftBanner
					onRestore={() => restoreDraft(availableDraft)}
					onDiscard={discardDraft}
				/>
			)}

			<div className="grid grid-cols-[minmax(0,1fr)] gap-6 pb-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:gap-12">
				{/* ==== ワークスペース（左） ==== */}
				<div className="space-y-3">
					{/* 道具 */}
					<div className="grid grid-cols-8 overflow-hidden rounded-md border border-input">
						{TOOL_DEFS.map(({ tool, label, shortcut, icon }) => (
							<button
								key={tool}
								type="button"
								onClick={() => setActiveTool(tool)}
								title={`${label} (${shortcut})`}
								aria-pressed={activeTool === tool}
								className={cn(
									"flex h-14 min-w-0 flex-col items-center justify-center gap-1 border-l border-input text-[11px] leading-none first:border-l-0 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:text-xs",
									activeTool === tool
										? "bg-brand font-bold text-brand-foreground"
										: "bg-card hover:bg-accent",
								)}
							>
								{icon}
								<span className="whitespace-nowrap tracking-tighter">
									{label}
								</span>
							</button>
						))}
					</div>

					{/* 操作 */}
					<div className="flex flex-wrap items-center gap-1">
						<Button
							variant="outline"
							size="sm"
							onClick={undo}
							disabled={history.index <= 0}
							title="元に戻す (Ctrl+Z)"
							aria-label="元に戻す"
							className="px-2.5"
						>
							<Undo2 />
						</Button>
						<Button
							variant="outline"
							size="sm"
							onClick={redo}
							disabled={history.index >= history.stack.length - 1}
							title="やり直す (Ctrl+Shift+Z)"
							aria-label="やり直す"
							className="px-2.5"
						>
							<Redo2 />
						</Button>
						{/* 元に戻せるので、確認は挟まない */}
						<Button
							variant="ghost"
							size="sm"
							onClick={clearCanvas}
							disabled={frames[currentFrame]?.every((row) =>
								row.every(isTransparent),
							)}
							className="px-2.5"
						>
							<Trash2 />
							全部消す
						</Button>
						{isShapeTool && (
							<Label
								htmlFor="fill-toggle"
								className="flex cursor-pointer items-center gap-2 whitespace-nowrap px-1"
							>
								<Switch
									checked={isFilled}
									onCheckedChange={setIsFilled}
									id="fill-toggle"
								/>
								中も塗る
							</Label>
						)}
						<Button
							variant="outline"
							size="sm"
							onClick={() => importInputRef.current?.click()}
							disabled={isImporting || isPlaying}
							className="ml-auto px-2.5"
						>
							{isImporting ? (
								<Loader2 className="animate-spin" />
							) : (
								<ImagePlus />
							)}
							<span className="sm:hidden">写真から作る</span>
							<span className="hidden sm:inline">写真をドット絵にする</span>
						</Button>
						<input
							ref={importInputRef}
							type="file"
							accept="image/*"
							className="hidden"
							onChange={(e) => {
								const file = e.target.files?.[0];
								if (file) importImage(file);
								e.target.value = "";
							}}
						/>
					</div>

					{/* モバイル: 描画色をキャンバスのすぐ上で選べるようにする */}
					<div className="lg:hidden">
						<PixelPalette
							compact
							drawColor={drawColor}
							customColor={customColor}
							isEraser={activeTool === "eraser"}
							onPick={pickColor}
							onCustomText={handleCustomColorText}
						/>
					</div>

					{/* キャンバス（ズーム時はスクロールでパン） */}
					<div
						className="w-full overflow-auto rounded-md border bg-muted sm:p-3"
						style={{ maxHeight: "min(72vh, 640px)" }}
					>
						<canvas
							ref={canvasRef}
							aria-label="ピクセル描画キャンバス"
							width={FIXED_DISPLAY_SIZE}
							height={FIXED_DISPLAY_SIZE}
							className={`block touch-none select-none mx-auto ${isPlaying ? "cursor-default" : "cursor-crosshair"}`}
							style={{
								// 透明なマスは市松模様で示す（模様の1つを1マスに合わせる）
								...checkerStyle(`${200 / size}%`),
								imageRendering: "pixelated",
								// 高さは縦横比から決める（狭い画面で幅だけ縮んで歪まないように）
								width: Math.round(BASE_DISPLAY_SIZE * zoom),
								height: "auto",
								aspectRatio: "1 / 1",
								maxWidth: zoom <= 1 ? "100%" : undefined,
							}}
							onPointerDown={isPlaying ? undefined : handlePointerDown}
							onPointerMove={isPlaying ? undefined : handlePointerMove}
							onPointerUp={isPlaying ? undefined : handlePointerUpOrLeave}
							onPointerLeave={() => {
								handlePointerLeaveCanvas();
								if (!isPlaying) handlePointerUpOrLeave();
							}}
							onContextMenu={(e) => e.preventDefault()}
						/>
					</div>

					{/* 表示の調整 */}
					<div className="flex items-center gap-1">
						<Button
							variant="ghost"
							size="sm"
							onClick={() => setZoom((z) => Math.max(ZOOM_MIN, z - ZOOM_STEP))}
							disabled={zoom <= ZOOM_MIN}
							title="縮小 (−)"
							aria-label="縮小"
							className="px-2.5"
						>
							<ZoomOut />
						</Button>
						<button
							type="button"
							onClick={() => setZoom(1)}
							title="100% に戻す"
							className="h-9 min-w-12 rounded-md text-center text-sm tabular-nums hover:bg-accent"
						>
							{Math.round(zoom * 100)}%
						</button>
						<Button
							variant="ghost"
							size="sm"
							onClick={() => setZoom((z) => Math.min(ZOOM_MAX, z + ZOOM_STEP))}
							disabled={zoom >= ZOOM_MAX}
							title="拡大 (+)"
							aria-label="拡大"
							className="px-2.5"
						>
							<ZoomIn />
						</Button>
						<Label
							htmlFor="grid-toggle"
							className="ml-auto flex cursor-pointer items-center gap-2"
						>
							マス目の線
							<Switch
								id="grid-toggle"
								checked={showGrid}
								onCheckedChange={setShowGrid}
							/>
						</Label>
					</div>

					{/* コマ */}
					<div className="space-y-3 border-t pt-5">
						<div className="flex items-baseline justify-between gap-3">
							<SectionLabel>動かす</SectionLabel>
							<span className="text-xs text-muted-foreground">
								{isAnimated
									? `${currentFrame + 1} / ${frames.length} コマ`
									: "コマを足して少し描き変えると、動く絵文字になります"}
							</span>
						</div>

						<div className="flex items-center gap-2 overflow-x-auto p-0.5">
							{frameIds.map((fid, i) => (
								<FrameThumb
									key={fid}
									frame={frames[i]}
									gridSize={size}
									selected={currentFrame === i}
									index={i}
									onClick={() => setCurrentFrame(i)}
								/>
							))}
							{frames.length < MAX_FRAMES && (
								<Button
									variant="outline"
									onClick={addFrame}
									title="いまのコマを複製して足す"
									className="h-[58px] shrink-0 px-3"
								>
									<Plus />
									コマを足す
								</Button>
							)}
						</div>

						{isAnimated && (
							<div className="flex flex-wrap items-center gap-3">
								<Button
									variant="outline"
									size="sm"
									onClick={() => setIsPlaying((p) => !p)}
								>
									{isPlaying ? <Pause /> : <Play />}
									{isPlaying ? "停止" : "再生"}
								</Button>
								<Button variant="ghost" size="sm" onClick={deleteFrame}>
									<Trash2 />
									このコマを消す
								</Button>
								<label className="flex min-w-[200px] flex-1 items-center gap-2 whitespace-nowrap text-sm">
									1コマの長さ
									<input
										type="range"
										min={50}
										max={1000}
										step={50}
										value={frameDelay}
										onChange={(e) => setFrameDelay(Number(e.target.value))}
										className="w-full accent-foreground"
									/>
									<span className="tabular-nums text-muted-foreground">
										{(frameDelay / 1000).toFixed(2)}秒
									</span>
								</label>
								<div className="flex w-full items-center gap-3 text-sm">
									書き出す画像
									<SegmentedControl
										ariaLabel="書き出す画像"
										value={outputFormat}
										onChange={setOutputFormat}
										options={[
											["gif", "動く画像"],
											["png", "このコマだけ"],
										]}
									/>
								</div>
							</div>
						)}
					</div>
				</div>

				{/* ==== 設定（右） ==== */}
				<div className="space-y-6">
					{/* 色（モバイルはキャンバスの上に表示） */}
					<section className="hidden space-y-3 lg:block">
						<SectionLabel>色</SectionLabel>
						<PixelPalette
							drawColor={drawColor}
							customColor={customColor}
							isEraser={activeTool === "eraser"}
							onPick={pickColor}
							onCustomText={handleCustomColorText}
						/>
					</section>

					<section className="space-y-3">
						<SectionLabel>Slack での見え方</SectionLabel>
						<ChatPreview ref={chatPreviewRef} className="grid grid-cols-2" />
					</section>

					<section className="space-y-3">
						<SectionLabel>マス目の細かさ</SectionLabel>
						<SegmentedControl
							ariaLabel="マス目の細かさ"
							value={canvasSize}
							onChange={(v) => v !== canvasSize && requestCanvasSize(v)}
							className="flex [&>button]:flex-1"
							options={[
								["16", "粗い（16）"],
								["32", "ふつう（32）"],
								["64", "細かい（64）"],
							]}
						/>
					</section>
				</div>
			</div>

			<AlertDialog
				open={!!pendingSize}
				onOpenChange={(open) => !open && setPendingSize(null)}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							描いたものを消して変更しますか？
						</AlertDialogTitle>
						<AlertDialogDescription>
							マス目の細かさを変えると、いまの絵はすべて消えます。元に戻せません。
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>やめる</AlertDialogCancel>
						<AlertDialogAction
							onClick={() => pendingSize && changeCanvasSize(pendingSize)}
						>
							消して変更する
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			<EditorActionBar
				leading={
					<>
						<span className="hidden sm:inline-flex">
							<ShortcutHelp shortcuts={PIXEL_SHORTCUTS} enabled={active} />
						</span>
						<span className="hidden truncate text-sm text-muted-foreground md:block">
							{isAnimated && outputFormat === "gif"
								? `動く画像（GIF）・${frames.length}コマ`
								: "動かない画像（PNG）"}
						</span>
					</>
				}
				onDownload={handleDownload}
				isBusy={isDownloading}
				onSave={handleOpenSave}
			/>

			<DownloadedDialog
				file={downloads.file}
				open={downloads.showSteps}
				onOpenChange={downloads.setShowSteps}
			/>

			<PixelImportDialog
				image={importSource}
				gridSize={size}
				onCancel={() => setImportSource(null)}
				onConfirm={applyImportedGrid}
			/>

			<SaveDialogs
				save={save}
				onSubmit={handleSaveSubmit}
				busyLabel={isSavingGif ? "GIF を作成中..." : undefined}
			/>
		</div>
	);
}
