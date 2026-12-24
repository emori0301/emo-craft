"use client";

import { Share } from "lucide-react";
import { useEffect, useState } from "react";
import { CHECKER_SMALL_STYLE } from "@/components/editor/editor-ui";
import { SlackSteps } from "@/components/slack-steps";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";

export type DownloadedFile = { dataUrl: string; filename: string };

async function toFile({ dataUrl, filename }: DownloadedFile): Promise<File> {
	const blob = await (await fetch(dataUrl)).blob();
	return new File([blob], filename, { type: blob.type });
}

/** ダウンロードのあとに、次にすること（Slack への追加手順）を案内する */
export function DownloadedDialog({
	file,
	open,
	onOpenChange,
}: {
	file: DownloadedFile | null;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	// スマホでは、共有メニューから写真アプリに保存できるようにする
	const [shareFile, setShareFile] = useState<File | null>(null);
	useEffect(() => {
		setShareFile(null);
		const isTouch = window.matchMedia("(pointer: coarse)").matches;
		if (!file || !isTouch || !navigator.canShare) return;
		let cancelled = false;
		toFile(file)
			.then((f) => {
				if (!cancelled && navigator.canShare({ files: [f] })) setShareFile(f);
			})
			.catch(() => undefined);
		return () => {
			cancelled = true;
		};
	}, [file]);

	return (
		<Dialog open={open && !!file} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				{file && (
					<>
						<div className="flex items-center gap-4 pr-6">
							<img
								src={file.dataUrl}
								alt=""
								className="h-16 w-16 shrink-0 rounded-md border"
								style={CHECKER_SMALL_STYLE}
							/>
							<DialogHeader className="min-w-0 text-left">
								<DialogTitle className="leading-snug">
									ダウンロードしました
								</DialogTitle>
								<DialogDescription className="break-all">
									{file.filename}
								</DialogDescription>
							</DialogHeader>
						</div>
						{shareFile && (
							<Button
								variant="outline"
								onClick={() =>
									// 共有メニューを閉じただけのときも例外になるので無視する
									navigator.share({ files: [shareFile] }).catch(() => undefined)
								}
							>
								<Share />
								写真に保存・ほかのアプリに送る
							</Button>
						)}
						<div className="space-y-3 border-t pt-4">
							<h3 className="font-bold">次は Slack に追加します</h3>
							<SlackSteps />
						</div>
						<Button onClick={() => onOpenChange(false)}>
							閉じて続きを作る
						</Button>
					</>
				)}
			</DialogContent>
		</Dialog>
	);
}
