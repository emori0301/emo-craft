"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useLayoutEffect, useState } from "react";
import { PixelEditor } from "@/components/editor/pixel-editor";
import {
	type SettingsSection,
	TextEditor,
} from "@/components/editor/text-editor";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { loadDraft } from "@/lib/editor/draft";
import { autoLineBreak } from "@/lib/editor/text-config";
import { parseTypedTextHash } from "@/lib/editor/typed-text";
import { parsePixelData } from "@/lib/pixel/pixel-data";
import { findTemplate } from "@/lib/templates";
import { api } from "@/lib/trpc/react";

function EditorContent() {
	const searchParams = useSearchParams();
	const editId = searchParams.get("edit");
	const presetId = searchParams.get("preset");
	const preset = presetId ? findTemplate(presetId) : undefined;

	const { data: editEmoji, isLoading: isEditLoading } =
		api.emoji.getById.useQuery({ id: editId ?? "" }, { enabled: !!editId });

	const mode = searchParams.get("mode");
	const resume = searchParams.has("resume");
	/** トップで打った言葉（URL の # 以降は、画面を移り終えるまで読めない） */
	const [typedText, setTypedText] = useState<string | null>(null);
	useLayoutEffect(
		() => setTypedText(parseTypedTextHash(window.location.hash)),
		[],
	);

	const [activeTab, setActiveTab] = useState<"text" | "pixel">(
		mode === "pixel" ? "pixel" : "text",
	);

	// ドット絵を描いている途中でログインした人を、ドット絵の画面に戻す
	// （エディター側が下書きを開いて消すより先に調べる）
	useLayoutEffect(() => {
		if (!editId && loadDraft()?.type === "PIXEL") setActiveTab("pixel");
	}, [editId]);

	useEffect(() => {
		if (editEmoji?.editorType === "PIXEL") setActiveTab("pixel");
		else if (editEmoji?.editorType === "TEXT") setActiveTab("text");
	}, [editEmoji?.editorType]);

	const textInitial =
		editEmoji?.editorType === "TEXT"
			? {
					text: editEmoji.text ?? undefined,
					fontFamily: editEmoji.fontFamily ?? undefined,
					fontWeight: editEmoji.fontWeight
						? String(editEmoji.fontWeight)
						: undefined,
					textColor: editEmoji.textColor ?? undefined,
					backgroundColor: editEmoji.backgroundColor ?? undefined,
				}
			: preset
				? {
						text: typedText ? autoLineBreak(typedText) : preset.text,
						fontFamily: preset.fontFamily,
						fontWeight: preset.fontWeight,
						textColor: preset.textColor,
						backgroundColor: preset.backgroundColor,
					}
				: undefined;

	const pixelDoc =
		editEmoji?.editorType === "PIXEL"
			? parsePixelData(editEmoji.pixelData)
			: null;
	const pixelInitial =
		editEmoji?.editorType === "PIXEL"
			? {
					frames: pixelDoc?.frames,
					frameDelay: pixelDoc?.frameDelay,
					pixelCanvasSize: editEmoji.pixelCanvasSize ?? undefined,
					outputFormat:
						editEmoji.imageMimeType === "image/gif"
							? ("gif" as const)
							: ("png" as const),
				}
			: undefined;

	const initialSection: SettingsSection =
		mode === "image" || mode === "anim" ? mode : "text";

	return (
		<div className="container flex min-h-[calc(100dvh-4rem)] flex-col px-4 pt-3 sm:pt-6">
			<h1 className="sr-only">{editId ? "絵文字を編集" : "絵文字を作る"}</h1>

			{editId && isEditLoading ? (
				// 編集対象の読み込み中はデフォルト値のエディターを一瞬見せない
				<div className="space-y-6" aria-busy="true">
					<div className="h-10 w-full max-w-sm animate-pulse rounded-md bg-muted" />
					<div className="grid gap-6 lg:grid-cols-3">
						<div className="h-96 animate-pulse rounded-md bg-muted" />
						<div className="h-96 animate-pulse rounded-md bg-muted lg:col-span-2" />
					</div>
				</div>
			) : (
				<Tabs
					value={activeTab}
					onValueChange={(v) => setActiveTab(v as "text" | "pixel")}
					className="flex flex-1 flex-col"
				>
					<TabsList className="mb-3 self-start sm:mb-6">
						<TabsTrigger value="text">文字・写真で作る</TabsTrigger>
						<TabsTrigger value="pixel">ドット絵を描く</TabsTrigger>
					</TabsList>
					{editEmoji && (
						<p className="mb-4 rounded-md bg-muted px-4 py-3 text-sm leading-relaxed">
							「{editEmoji.name}
							」をもとに作っています。保存すると、元の絵文字は残したまま、新しい絵文字として追加されます。
							{editEmoji.editorType === "TEXT" &&
								"重ねた画像、動き、位置の調整は引き継がれません。"}
						</p>
					)}
					{/* forceMount + hidden で両エディタをマウントしたままにし、
					    タブを行き来しても編集中の内容が消えないようにする */}
					<TabsContent
						value="text"
						forceMount
						className="mt-0 flex flex-1 flex-col data-[state=inactive]:hidden"
					>
						<TextEditor
							key={`${editId ?? presetId ?? "new"}:${typedText ?? ""}`}
							initialValues={textInitial}
							active={activeTab === "text"}
							initialSection={initialSection}
							resume={resume}
						/>
					</TabsContent>
					<TabsContent
						value="pixel"
						forceMount
						className="mt-0 flex flex-1 flex-col data-[state=inactive]:hidden"
					>
						<PixelEditor
							key={editId ?? "new"}
							initialValues={pixelInitial}
							active={activeTab === "pixel"}
							resume={resume}
						/>
					</TabsContent>
				</Tabs>
			)}
		</div>
	);
}

export default function EditorPage() {
	return (
		<Suspense>
			<EditorContent />
		</Suspense>
	);
}
