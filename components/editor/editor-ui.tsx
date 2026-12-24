"use client";

import { Download, FolderPlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { LoginDialog } from "@/components/editor/login-dialog";
import { SaveEmojiForm } from "@/components/editor/save-emoji-form";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import type { useSaveEmoji } from "@/hooks/use-save-emoji";
import { SLACK_EMOJI_MAX_BYTES } from "@/lib/editor/constants";
import { dataUrlByteSize } from "@/lib/editor/gif";
import { CHAT_BACKGROUNDS } from "@/lib/editor/visibility";
import { cn } from "@/lib/utils";

/** テキスト / ピクセル両エディター共通の小さな UI 部品 */

/** 透明背景を示す市松模様（1マス = tile の半分） */
export const checkerStyle = (tile: string): React.CSSProperties => ({
	backgroundImage: "repeating-conic-gradient(#e4e4e4 0% 25%, #ffffff 0% 50%)",
	backgroundSize: `${tile} ${tile}`,
});
export const CHECKER_STYLE = checkerStyle("16px");
export const CHECKER_SMALL_STYLE = checkerStyle("8px");

/** 色のプリセットパレット */
export const COLOR_PRESETS = [
	"#000000",
	"#ffffff",
	"#ef4444",
	"#f97316",
	"#eab308",
	"#22c55e",
	"#0891b2",
	"#3b82f6",
	"#8b5cf6",
	"#ec4899",
];

const COLOR_NAMES: Record<string, string> = {
	"#000000": "黒",
	"#ffffff": "白",
	"#ef4444": "赤",
	"#f97316": "オレンジ",
	"#eab308": "黄",
	"#22c55e": "緑",
	"#0891b2": "青緑",
	"#3b82f6": "青",
	"#8b5cf6": "紫",
	"#ec4899": "ピンク",
	"#78716c": "グレー",
};

/** 読み上げ用の色の名前 */
export const colorName = (color: string) => COLOR_NAMES[color] ?? color;

/** 一覧から1つ選ぶタイルの見た目（書体・動き・見本などで共通） */
export const choiceClass = (isSelected: boolean) =>
	cn(
		"rounded-md border transition-colors",
		isSelected
			? "border-foreground bg-brand text-brand-foreground outline outline-1 outline-foreground"
			: "border-border bg-card hover:border-foreground",
	);

/** 色見本の見た目 */
export const swatchClass = (isSelected: boolean) =>
	cn(
		"h-10 w-10 shrink-0 rounded-md border border-black/25 transition-shadow dark:border-white/30 sm:h-9 sm:w-9",
		isSelected && "ring-2 ring-foreground ring-offset-2 ring-offset-background",
	);

/** セクション見出し */
export function SectionLabel({
	children,
	className,
}: {
	children: React.ReactNode;
	className?: string;
}) {
	return <h3 className={cn("text-base font-bold", className)}>{children}</h3>;
}

/** 2〜3択の切り替えボタン */
export function SegmentedControl<T extends string>({
	value,
	onChange,
	options,
	ariaLabel,
	className,
}: {
	value: T;
	onChange: (value: T) => void;
	options: readonly (readonly [T, React.ReactNode])[];
	ariaLabel?: string;
	className?: string;
}) {
	return (
		<fieldset
			aria-label={ariaLabel}
			className={cn(
				"inline-flex min-w-0 overflow-hidden rounded-md border border-input",
				className,
			)}
		>
			{options.map(([key, label]) => (
				<button
					key={key}
					type="button"
					onClick={() => onChange(key)}
					aria-pressed={value === key}
					className={cn(
						"inline-flex min-h-10 items-center justify-center gap-1 border-l border-input px-3 py-1 text-sm transition-colors first:border-l-0 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:min-h-9",
						value === key
							? "bg-brand font-bold text-brand-foreground"
							: "bg-card hover:bg-accent",
					)}
				>
					{label}
				</button>
			))}
		</fieldset>
	);
}

/** 色スウォッチ（パレット + カスタム + 任意で透明チップ） */
export function ColorPicker({
	value,
	onChange,
	allowTransparent = false,
	label,
	colors = COLOR_PRESETS,
}: {
	value: string;
	onChange: (color: string) => void;
	allowTransparent?: boolean;
	label: string;
	colors?: string[];
}) {
	const isCustom = !!value && !colors.includes(value);
	return (
		<div className="flex flex-wrap items-center gap-2.5">
			{allowTransparent && (
				<button
					type="button"
					onClick={() => onChange("")}
					aria-label="透明にする"
					aria-pressed={value === ""}
					title="透明"
					className={swatchClass(value === "")}
					style={CHECKER_SMALL_STYLE}
				/>
			)}
			{colors.map((color) => (
				<button
					key={color}
					type="button"
					onClick={() => onChange(color)}
					aria-label={`${label}を${colorName(color)}にする`}
					aria-pressed={value === color}
					title={colorName(color)}
					className={swatchClass(value === color)}
					style={{ backgroundColor: color }}
				/>
			))}
			<label
				className="relative inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border border-input px-2.5 text-sm focus-within:ring-2 focus-within:ring-ring hover:bg-accent sm:h-9"
				title="好きな色を選ぶ"
			>
				<span
					className={cn(
						"h-5 w-5 rounded-sm border border-black/25 dark:border-white/30",
						isCustom && "ring-2 ring-foreground ring-offset-2 ring-offset-card",
					)}
					style={{ background: value || "#ffffff" }}
				/>
				ほかの色
				<input
					type="color"
					value={value || "#ffffff"}
					onChange={(e) => onChange(e.target.value)}
					aria-label={`${label}をほかの色から選ぶ`}
					className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
				/>
			</label>
		</div>
	);
}

/** ログイン往復後の下書き復元バナー */
export function DraftBanner({
	onRestore,
	onDiscard,
}: {
	onRestore: () => void;
	onDiscard: () => void;
}) {
	return (
		<div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md bg-brand px-4 py-3 text-brand-foreground">
			<p className="text-sm font-bold">
				ログイン前に作っていた絵文字があります
			</p>
			<div className="flex gap-2">
				<Button
					size="sm"
					onClick={onRestore}
					className="bg-brand-foreground text-white hover:bg-brand-foreground/85"
				>
					続きから作る
				</Button>
				<Button
					size="sm"
					variant="ghost"
					onClick={onDiscard}
					className="hover:bg-black/10 hover:text-brand-foreground"
				>
					消す
				</Button>
			</div>
		</div>
	);
}

/**
 * 画面下部に固定する操作バー（ダウンロード / 保存）。
 * iPhone のホームインジケーターに被らないよう safe-area 分の余白を取る。
 */
export function EditorActionBar({
	leading,
	onDownload,
	isBusy,
	onSave,
}: {
	leading?: React.ReactNode;
	onDownload: () => void;
	isBusy: boolean;
	onSave: () => void;
}) {
	return (
		<div className="sticky bottom-0 z-40 mt-auto pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 before:absolute before:inset-y-0 before:-left-[100vmax] before:-right-[100vmax] before:-z-10 before:border-t before:bg-background">
			<div className="flex items-center justify-end gap-2">
				{leading && (
					<div className="mr-auto flex min-w-0 items-center gap-1.5">
						{leading}
					</div>
				)}
				<Button
					onClick={onSave}
					variant="outline"
					size="lg"
					className="flex-1 px-3 sm:flex-none sm:px-6"
				>
					<FolderPlus className="hidden sm:block" />
					マイ絵文字に保存
				</Button>
				<Button
					onClick={onDownload}
					size="lg"
					disabled={isBusy}
					className="flex-1 px-3 sm:flex-none sm:px-8"
				>
					{isBusy ? <Loader2 className="animate-spin" /> : <Download />}
					{isBusy ? "作成中..." : "ダウンロード"}
				</Button>
			</div>
		</div>
	);
}

/**
 * チャットの中での見え方。絵文字は実際には 20px ほどで表示されるので、
 * 明るい画面と暗い画面の両方で、その大きさのまま見せる。
 * 中の canvas には drawChatPreview で描く。
 */
export function ChatPreview({
	ref,
	className,
}: {
	ref: React.Ref<HTMLDivElement>;
	className?: string;
}) {
	return (
		<div
			ref={ref}
			role="img"
			aria-label="Slack での見え方（明るい画面と暗い画面）"
			className={cn("overflow-hidden rounded-md border", className)}
		>
			{(["light", "dark"] as const).map((theme) => (
				<div
					key={theme}
					className="px-3 py-2 sm:px-3.5 sm:py-2.5"
					style={{
						backgroundColor: CHAT_BACKGROUNDS[theme],
						color: theme === "light" ? "#1d1c1d" : "#d1d2d3",
					}}
				>
					<p className="flex items-center gap-1 whitespace-nowrap text-sm">
						了解です
						<canvas width={64} height={64} className="h-[22px] w-[22px]" />
					</p>
					<span
						className="mt-1 inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs"
						style={{
							backgroundColor: theme === "light" ? "#efefef" : "#2c2f33",
						}}
					>
						<canvas width={64} height={64} className="h-4 w-4" />3
					</span>
				</div>
			))}
		</div>
	);
}

/** ChatPreview の中のすべての絵文字に、書き出す内容を描く */
export function drawChatPreview(
	container: HTMLElement | null,
	source: CanvasImageSource,
	pixelated = false,
) {
	for (const canvas of container?.querySelectorAll("canvas") ?? []) {
		const ctx = canvas.getContext("2d");
		if (!ctx) continue;
		ctx.imageSmoothingEnabled = !pixelated;
		ctx.imageSmoothingQuality = "high";
		ctx.clearRect(0, 0, canvas.width, canvas.height);
		ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
	}
}

/** 保存ダイアログ + 未ログイン時のログインダイアログ */
export function SaveDialogs({
	save,
	onSubmit,
	busyLabel,
}: {
	save: ReturnType<typeof useSaveEmoji>;
	onSubmit: () => void;
	busyLabel?: string;
}) {
	return (
		<>
			<Dialog open={save.showSaveForm} onOpenChange={save.setShowSaveForm}>
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle>マイ絵文字に保存</DialogTitle>
						<DialogDescription>
							あとからダウンロードし直したり、直して使い回したりできます。
						</DialogDescription>
					</DialogHeader>
					<SaveEmojiForm
						saveName={save.saveName}
						onSaveNameChange={save.setSaveName}
						savePublic={save.savePublic}
						onSavePublicChange={save.setSavePublic}
						onSubmit={onSubmit}
						onCancel={() => save.setShowSaveForm(false)}
						isSaving={save.isSaving}
						busyLabel={busyLabel}
					/>
				</DialogContent>
			</Dialog>
			<LoginDialog
				open={save.showLoginDialog}
				onOpenChange={save.setShowLoginDialog}
				onLogin={save.loginAndContinue}
			/>
		</>
	);
}

/** 入力欄にフォーカスがあるか（1文字ショートカットの誤爆防止） */
export function isTypingTarget(target: EventTarget | null): boolean {
	return (
		target instanceof HTMLInputElement ||
		target instanceof HTMLTextAreaElement ||
		target instanceof HTMLSelectElement ||
		(target instanceof HTMLElement && target.isContentEditable)
	);
}

/**
 * 書き出した画像が Slack の容量上限（128KB）に収まったかを知らせる。
 * 収めるために品質を落とした場合と、それでも超えている場合だけ通知する。
 */
export function reportSlackSize(
	result: string | { bytes: number; reduced?: boolean; overLimit?: boolean },
) {
	// data URL を渡したときはサイズだけで判定する（PNG 用）
	if (typeof result === "string") result = { bytes: dataUrlByteSize(result) };
	const kb = Math.ceil(result.bytes / 1024);
	const limitKb = SLACK_EMOJI_MAX_BYTES / 1024;
	if (result.overLimit ?? result.bytes > SLACK_EMOJI_MAX_BYTES) {
		toast.warning(
			`ファイルサイズが ${kb}KB あり、Slack の上限（${limitKb}KB）を超えています。画像の枚数を減らすか、動きを変えると収まります`,
		);
	} else if (result.reduced) {
		toast.info(
			`Slack の上限（${limitKb}KB）に収めるため、色数やコマ数を減らしました（${kb}KB）`,
		);
	}
}
