import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
	title: "個人情報の扱い",
	description: "emoCraft が受け取る情報と、その使い道・消し方について。",
};

const CONTACT_URL = "https://github.com/emori0301/emo-craft/issues";

const linkClass =
	"text-foreground underline underline-offset-4 hover:opacity-80";

function Section({
	title,
	children,
}: Readonly<{ title: string; children: React.ReactNode }>) {
	return (
		<section className="space-y-3">
			<h2 className="text-lg font-semibold">{title}</h2>
			<div className="space-y-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
				{children}
			</div>
		</section>
	);
}

export default function PrivacyPage() {
	return (
		<div className="mx-auto max-w-2xl space-y-8 px-4 py-6 sm:py-8">
			<h1 className="text-2xl font-bold sm:text-4xl">個人情報の扱い</h1>

			<Section title="ログインしなくても使えます">
				<p>
					絵文字を作ってダウンロードするだけなら、ログインは要りません。作っている途中の文字や画像は、お使いのブラウザの中だけで処理し、サーバーには送りません。
				</p>
			</Section>

			<Section title="ログインすると保存する情報">
				<ul className="list-disc space-y-1 pl-5">
					<li>Google アカウントの名前、メールアドレス、アイコン画像の URL</li>
					<li>Google アカウントを見分けるための番号</li>
					<li>ログインした日時と、ログイン状態の有効期限</li>
					<li>
						「保存」を押した絵文字の画像、名前、編集内容、公開するかどうか
					</li>
				</ul>
				<p>
					Google のパスワードを受け取ることはありません。ログインのときに Google
					が発行する鍵は、本人確認に使うだけで保存しません。
				</p>
			</Section>

			<Section title="使い道">
				<p>
					ログインの確認と、保存した絵文字の表示・管理にだけ使います。広告やアクセス解析には使いません。
				</p>
				<p>
					「公開」にした絵文字は、画像と名前が誰でも見られるようになります。作った人の名前やメールアドレスは表示しません。
				</p>
			</Section>

			<Section title="ブラウザに保存するもの">
				<p>
					ログイン状態を保つための Cookie
					と、画面の明るさの設定、ログイン前に退避した編集中の下書きを、お使いのブラウザに保存します。
				</p>
			</Section>

			<Section title="利用している外部サービス">
				<ul className="list-disc space-y-1 pl-5">
					<li>Google: ログインと、文字の書体（Google Fonts）の読み込み</li>
					<li>
						Vercel と、データベースの提供会社:
						アプリの公開と、保存した情報の保管
					</li>
				</ul>
				<p>Google と Vercel には、通信のために IP アドレスなどが伝わります。</p>
			</Section>

			<Section title="情報を消すには">
				<p>
					<Link href="/my-emojis" className={linkClass}>
						マイ絵文字
					</Link>
					の「退会する」から、アカウントと保存した絵文字をすべて削除できます。絵文字を
					1 つずつ消すこともできます。公開していた絵文字の画像は、削除後も最大 1
					時間ほど表示されることがあります。
				</p>
			</Section>

			<Section title="問い合わせ">
				<p>
					<a
						href={CONTACT_URL}
						target="_blank"
						rel="noreferrer"
						className={linkClass}
					>
						GitHub の Issue
					</a>
					からお知らせください。誰でも読める場所なので、メールアドレスなどの個人情報は書かないでください。
				</p>
			</Section>
		</div>
	);
}
