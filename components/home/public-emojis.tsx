"use client";

import { Download } from "lucide-react";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/trpc/react";

type Emoji = {
	id: string;
	name: string;
	imageMimeType: string;
};

function EmojiDialog({
	emoji,
	open,
	onClose,
}: {
	emoji: Emoji | null;
	open: boolean;
	onClose: () => void;
}) {
	const isGif = emoji?.imageMimeType === "image/gif";
	const imageUrl = emoji ? `/api/images/${emoji.id}` : "";

	const handleDownload = useCallback(async () => {
		if (!emoji) return;
		try {
			const res = await fetch(imageUrl);
			const blob = await res.blob();
			const url = URL.createObjectURL(blob);
			const a = document.createElement("a");
			a.href = url;
			a.download = `${emoji.name}.${isGif ? "gif" : "png"}`;
			a.click();
			URL.revokeObjectURL(url);
		} catch {
			window.open(imageUrl, "_blank");
		}
	}, [emoji, imageUrl, isGif]);

	return (
		<Dialog open={open && !!emoji} onOpenChange={(o) => !o && onClose()}>
			<DialogContent className="max-w-xs">
				{emoji && (
					<div className="flex min-w-0 flex-col items-center gap-5 pt-2">
						<DialogHeader>
							<DialogTitle className="break-all text-center leading-snug">
								{emoji.name}
							</DialogTitle>
						</DialogHeader>
						<img
							src={imageUrl}
							alt={emoji.name}
							className="h-32 w-32 rounded-md border bg-white object-contain p-2"
						/>
						<Button onClick={handleDownload} className="w-full" size="lg">
							<Download className="h-4 w-4" />
							ダウンロード
						</Button>
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
}

export function PublicEmojis() {
	const { data, isLoading } = api.emoji.listPublic.useQuery(
		{ limit: 12 },
		{ staleTime: 60 * 1000 },
	);
	const emojis = data?.items;
	// 閉じるアニメーション中も中身を表示し続けるため、選択と開閉を分けて持つ
	const [selected, setSelected] = useState<Emoji | null>(null);
	const [dialogOpen, setDialogOpen] = useState(false);

	if (!isLoading && !emojis?.length) return null;

	return (
		<>
			<section
				className="space-y-6 border-t pt-12 sm:pt-16"
				aria-busy={isLoading}
			>
				<div>
					<h2 className="text-2xl font-bold sm:text-3xl">みんなの絵文字</h2>
					<p className="mt-2 text-sm text-muted-foreground sm:text-base">
						公開された絵文字です。押すとダウンロードできます。
					</p>
				</div>
				<ul className="grid grid-cols-4 gap-x-3 gap-y-4 sm:grid-cols-6 lg:grid-cols-12">
					{isLoading
						? Array.from({ length: 12 }, (_, i) => `sk-${i}`).map((key) => (
								<li key={key}>
									<Skeleton className="aspect-square w-full rounded-md" />
								</li>
							))
						: emojis?.map((emoji) => (
								<li key={emoji.id} className="min-w-0">
									<button
										type="button"
										onClick={() => {
											setSelected(emoji);
											setDialogOpen(true);
										}}
										className="group block w-full rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
										title={emoji.name}
									>
										<img
											src={`/api/images/${emoji.id}`}
											alt=""
											loading="lazy"
											className="aspect-square w-full rounded-md border bg-white object-contain p-1.5 group-hover:border-foreground"
										/>
										<span className="mt-1.5 block truncate text-center text-xs">
											{emoji.name}
										</span>
									</button>
								</li>
							))}
				</ul>
			</section>

			<EmojiDialog
				emoji={selected}
				open={dialogOpen}
				onClose={() => setDialogOpen(false)}
			/>
		</>
	);
}
