"use client";

import { Download, Globe, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { DeleteAccount } from "@/components/account/delete-account";
import { SlackSteps } from "@/components/slack-steps";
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
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { authClient } from "@/lib/auth/client";
import { api } from "@/lib/trpc/react";

const GRID_CLASS =
	"grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5";

export default function MyEmojisPage() {
	const { data: session, isPending: sessionPending } = authClient.useSession();
	const {
		data,
		isLoading,
		refetch,
		fetchNextPage,
		hasNextPage,
		isFetchingNextPage,
	} = api.emoji.listMine.useInfiniteQuery(
		{ limit: 30 },
		{
			enabled: !!session?.user,
			getNextPageParam: (lastPage) => lastPage.nextCursor,
		},
	);
	const emojis = data?.pages.flatMap((page) => page.items);
	const deleteEmoji = api.emoji.delete.useMutation({
		onSuccess: () => refetch(),
	});
	const [deletingId, setDeletingId] = useState<string | null>(null);
	const [deleteTarget, setDeleteTarget] = useState<{
		id: string;
		name: string;
	} | null>(null);

	const [stepsOpen, setStepsOpen] = useState(false);

	const handleDeleteConfirmed = async () => {
		if (!deleteTarget) return;
		const { id, name } = deleteTarget;
		setDeleteTarget(null);
		setDeletingId(id);
		try {
			await deleteEmoji.mutateAsync({ id });
			toast.success(`「${name}」を削除しました`);
		} catch (error) {
			toast.error(
				`削除に失敗しました: ${error instanceof Error ? error.message : "不明なエラー"}`,
			);
		} finally {
			setDeletingId(null);
		}
	};

	if (sessionPending) {
		return (
			<div className="container px-4 py-6 sm:py-8">
				<Skeleton className="h-10 w-48 mb-8" />
				<Skeleton className="h-64 w-full rounded-md" />
			</div>
		);
	}

	if (!session?.user) {
		return (
			<div className="container px-4 py-10 sm:py-16">
				<div className="max-w-lg">
					<h1 className="text-2xl font-bold sm:text-3xl">マイ絵文字</h1>
					<p className="mt-4 leading-relaxed">
						ログインすると、作った絵文字を保存しておき、あとからダウンロードし直したり、直して使い回したりできます。
					</p>
					<p className="mt-2 text-sm leading-relaxed text-muted-foreground">
						作ってダウンロードするだけなら、ログインはいりません。
					</p>
					<div className="mt-7 flex flex-col gap-3 sm:flex-row">
						<Button
							onClick={() =>
								authClient.signIn.social({
									provider: "google",
									callbackURL: "/my-emojis",
								})
							}
							size="lg"
						>
							Googleでログイン
						</Button>
						<Button asChild variant="outline" size="lg">
							<Link href="/editor">ログインせずに作る</Link>
						</Button>
					</div>
					<Link
						href="/privacy"
						className="mt-5 inline-block text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
					>
						ログインで受け取る情報について
					</Link>
				</div>
			</div>
		);
	}

	return (
		<div className="container px-4 py-6 sm:py-10">
			<div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3 sm:mb-8">
				<h1 className="text-2xl font-bold sm:text-3xl">マイ絵文字</h1>
				{!!emojis?.length && (
					<button
						type="button"
						onClick={() => setStepsOpen(true)}
						className="order-last text-sm underline underline-offset-4 sm:order-none"
					>
						Slack に追加する手順
					</button>
				)}
				<Button asChild className="ml-auto">
					<Link href="/editor">
						<Plus />
						新しく作る
					</Link>
				</Button>
			</div>

			{isLoading ? (
				<div className={GRID_CLASS}>
					{Array.from({ length: 10 }, (_, i) => `sk-${i}`).map((key) => (
						<Skeleton key={key} className="h-56 rounded-md" />
					))}
				</div>
			) : !emojis?.length ? (
				<div className="rounded-md bg-brand px-6 py-12 text-brand-foreground sm:px-10">
					<p className="text-xl font-bold">まだ絵文字がありません</p>
					<p className="mt-2 leading-relaxed">
						作った絵文字を「マイ絵文字に保存」すると、ここに並びます。
					</p>
					<Button
						asChild
						size="lg"
						className="mt-6 bg-brand-foreground text-white hover:bg-brand-foreground/85"
					>
						<Link href="/editor">最初の絵文字を作る</Link>
					</Button>
				</div>
			) : (
				<ul className={GRID_CLASS}>
					{emojis.map((emoji) => {
						const isGif = emoji.imageMimeType === "image/gif";
						const imageUrl = `/api/images/${emoji.id}`;
						return (
							<li
								key={emoji.id}
								className="flex min-w-0 flex-col overflow-hidden rounded-md border"
							>
								<div className="flex justify-center border-b bg-white py-5">
									<img
										src={imageUrl}
										alt={emoji.name}
										loading="lazy"
										className="h-20 w-20 object-contain"
									/>
								</div>
								<div className="flex flex-1 flex-col gap-3 p-3">
									<div className="min-w-0">
										<p className="truncate font-bold" title={emoji.name}>
											{emoji.name}
										</p>
										<p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
											{emoji.isPublic ? (
												<>
													<Globe className="h-3.5 w-3.5" />
													トップで公開中
												</>
											) : (
												"自分だけ"
											)}
										</p>
									</div>
									<div className="mt-auto flex gap-1.5">
										<Button
											asChild
											size="sm"
											variant="outline"
											className="h-10 min-w-0 flex-1 px-2"
										>
											<a
												href={imageUrl}
												download={`${emoji.name}.${isGif ? "gif" : "png"}`}
												aria-label={`「${emoji.name}」をダウンロード`}
											>
												<Download />
												<span className="hidden sm:inline">ダウンロード</span>
											</a>
										</Button>
										<Button
											asChild
											variant="ghost"
											size="sm"
											className="h-10 w-10 p-0"
										>
											<Link
												href={`/editor?edit=${emoji.id}`}
												title="これをもとに作る"
												aria-label={`「${emoji.name}」をもとに作る`}
											>
												<Pencil />
											</Link>
										</Button>
										<Button
											variant="ghost"
											size="sm"
											className="h-10 w-10 p-0 hover:text-destructive"
											title="削除"
											aria-label={`「${emoji.name}」を削除`}
											onClick={() =>
												setDeleteTarget({ id: emoji.id, name: emoji.name })
											}
											disabled={deletingId === emoji.id}
										>
											{deletingId === emoji.id ? (
												<Loader2 className="animate-spin" />
											) : (
												<Trash2 />
											)}
										</Button>
									</div>
								</div>
							</li>
						);
					})}
				</ul>
			)}
			{hasNextPage && (
				<div className="mt-6 flex justify-center">
					<Button
						variant="outline"
						onClick={() => fetchNextPage()}
						disabled={isFetchingNextPage}
					>
						{isFetchingNextPage ? "読み込み中..." : "もっと見る"}
					</Button>
				</div>
			)}

			<DeleteAccount />

			<Dialog open={stepsOpen} onOpenChange={setStepsOpen}>
				<DialogContent className="sm:max-w-md">
					<DialogHeader className="text-left">
						<DialogTitle>Slack に追加する手順</DialogTitle>
					</DialogHeader>
					<SlackSteps />
				</DialogContent>
			</Dialog>

			<AlertDialog
				open={!!deleteTarget}
				onOpenChange={(open) => {
					if (!open) setDeleteTarget(null);
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>絵文字を削除しますか？</AlertDialogTitle>
						<AlertDialogDescription>
							「{deleteTarget?.name}」を削除します。この操作は元に戻せません。
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>キャンセル</AlertDialogCancel>
						<AlertDialogAction
							onClick={handleDeleteConfirmed}
							className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
						>
							削除する
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
