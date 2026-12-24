import type { Metadata } from "next";

export const metadata: Metadata = {
	title: "絵文字を作る",
	description:
		"文字・写真・ドット絵から Slack のカスタム絵文字を作れます。動く GIF にも対応。",
};

export default function EditorLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return children;
}
