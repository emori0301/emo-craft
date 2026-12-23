"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth/client";

/** 退会ボタンと確認ダイアログ。ログインから 1 日以上たっていると再ログインを求める */
export function DeleteAccount() {
	const router = useRouter();
	const [open, setOpen] = useState(false);
	const [isDeleting, setIsDeleting] = useState(false);
	const [needsLogin, setNeedsLogin] = useState(false);

	const handleDelete = async () => {
		setIsDeleting(true);
		const { error } = await authClient.deleteUser();
		setIsDeleting(false);
		if (error?.code === "SESSION_EXPIRED") {
			setNeedsLogin(true);
			return;
		}
		if (error) {
			toast.error("退会できませんでした。時間をおいてもう一度お試しください");
			return;
		}
		setOpen(false);
		toast.success("退会しました。保存していた情報を削除しました");
		router.push("/");
	};

	const handleLogin = () =>
		authClient.signIn.social({ provider: "google", callbackURL: "/my-emojis" });

	return (
		<div className="mt-8 flex justify-end">
			<Button
				variant="ghost"
				size="sm"
				className="text-muted-foreground"
				onClick={() => {
					setNeedsLogin(false);
					setOpen(true);
				}}
			>
				退会する
			</Button>

			<AlertDialog
				open={open}
				onOpenChange={(next) => {
					if (!isDeleting) setOpen(next);
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							{needsLogin ? "もう一度ログインしてください" : "退会しますか？"}
						</AlertDialogTitle>
						<AlertDialogDescription>
							{needsLogin
								? "本人確認のため、ログインから 1 日以上たっている場合は、ログインし直してから退会してください。"
								: "アカウントと、保存した絵文字をすべて削除します。公開した絵文字もギャラリーから消えます。この操作は元に戻せません。"}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={isDeleting}>
							キャンセル
						</AlertDialogCancel>
						{needsLogin ? (
							<Button key="login" onClick={handleLogin}>
								Googleでログイン
							</Button>
						) : (
							<Button
								key="delete"
								variant="destructive"
								onClick={handleDelete}
								disabled={isDeleting}
							>
								{isDeleting ? "削除中..." : "退会して削除する"}
							</Button>
						)}
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
