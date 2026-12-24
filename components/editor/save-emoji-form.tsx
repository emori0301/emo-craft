"use client";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface SaveEmojiFormProps {
	saveName: string;
	onSaveNameChange: (name: string) => void;
	savePublic: boolean;
	onSavePublicChange: (isPublic: boolean) => void;
	onSubmit: () => void;
	onCancel: () => void;
	isSaving: boolean;
	/** 保存中よりさらに前段の処理中表示（GIF 生成中など） */
	busyLabel?: string;
}

/** テキスト/ピクセル両エディター共通の保存フォーム */
export function SaveEmojiForm({
	saveName,
	onSaveNameChange,
	savePublic,
	onSavePublicChange,
	onSubmit,
	onCancel,
	isSaving,
	busyLabel,
}: SaveEmojiFormProps) {
	return (
		<form
			className="space-y-5"
			onSubmit={(e) => {
				// Enter キーでも保存できるようにする
				e.preventDefault();
				if (saveName.trim() && !isSaving && !busyLabel) onSubmit();
			}}
		>
			<div className="space-y-1.5">
				<Label htmlFor="save-emoji-name">名前</Label>
				<input
					id="save-emoji-name"
					type="text"
					value={saveName}
					onChange={(e) => onSaveNameChange(e.target.value)}
					placeholder="例：おつかれさま"
					className="h-11 w-full rounded-md border border-input bg-background px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					maxLength={50}
					autoComplete="off"
					enterKeyHint="done"
				/>
			</div>
			<div className="flex items-start justify-between gap-4">
				<div className="space-y-1.5">
					<Label htmlFor="save-emoji-public" className="cursor-pointer">
						トップページで公開する
					</Label>
					<p
						id="save-emoji-public-note"
						className="text-xs leading-relaxed text-muted-foreground"
					>
						{savePublic
							? "「みんなの絵文字」に画像と名前が載り、誰でも見たりダウンロードしたりできます。あなたの名前は出ません。"
							: "自分だけが見られます。"}
					</p>
				</div>
				<Switch
					id="save-emoji-public"
					aria-describedby="save-emoji-public-note"
					checked={savePublic}
					onCheckedChange={onSavePublicChange}
				/>
			</div>
			<div className="flex justify-end gap-2">
				<Button type="button" variant="ghost" onClick={onCancel}>
					キャンセル
				</Button>
				<Button
					type="submit"
					disabled={!saveName.trim() || isSaving || !!busyLabel}
					className="min-w-28"
				>
					{busyLabel ?? (isSaving ? "保存中..." : "保存する")}
				</Button>
			</div>
		</form>
	);
}
