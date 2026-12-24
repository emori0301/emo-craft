"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { DownloadedFile } from "@/components/editor/downloaded-dialog";
import { downloadDataUrl } from "@/lib/editor/download";

/** 開いているあいだに一度案内したら、以後は邪魔をしない（画面を移っても覚えておく） */
let hasShownSteps = false;

/** ダウンロードと、そのあとの Slack への追加手順の案内をまとめる */
export function useDownloadEmoji() {
	const [file, setFile] = useState<DownloadedFile | null>(null);
	const [showSteps, setShowSteps] = useState(false);

	const download = (dataUrl: string, filename: string) => {
		downloadDataUrl(dataUrl, filename);
		setFile({ dataUrl, filename });
		if (hasShownSteps) {
			toast.success("ダウンロードしました", {
				action: { label: "追加の手順", onClick: () => setShowSteps(true) },
			});
			return;
		}
		hasShownSteps = true;
		setShowSteps(true);
	};

	return { download, file, showSteps, setShowSteps };
}
