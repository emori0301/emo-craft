import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { TRPCReactProvider } from "@/lib/trpc/react";

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
	metadataBase: new URL(appUrl),
	title: {
		default: "emoCraft — Slack絵文字メーカー",
		template: "%s | emoCraft",
	},
	description:
		"言葉を打つだけで Slack のカスタム絵文字が作れます。写真やドット絵、動く GIF にも対応。ログインなしで使えます。",
	openGraph: {
		title: "emoCraft — Slack絵文字メーカー",
		description:
			"言葉を打つだけで Slack のカスタム絵文字が作れます。写真やドット絵、動く GIF にも対応。ログインなしで使えます。",
		url: appUrl,
		siteName: "emoCraft",
		locale: "ja_JP",
		type: "website",
	},
	twitter: {
		card: "summary",
		title: "emoCraft — Slack絵文字メーカー",
		description: "言葉を打つだけで Slack のカスタム絵文字が作れます。",
	},
};

export const viewport: Viewport = {
	width: "device-width",
	initialScale: 1,
	// iPhone のノッチ / ホームインジケーター領域まで使い、safe-area で余白を取る
	viewportFit: "cover",
	themeColor: [
		{ media: "(prefers-color-scheme: light)", color: "#ffffff" },
		{ media: "(prefers-color-scheme: dark)", color: "#171717" },
	],
};

export default function RootLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return (
		<html lang="ja" suppressHydrationWarning>
			<head>
				<link rel="preconnect" href="https://fonts.googleapis.com" />
				<link
					rel="preconnect"
					href="https://fonts.gstatic.com"
					crossOrigin=""
				/>
			</head>
			<body className="font-sans">
				<ThemeProvider
					attribute="class"
					defaultTheme="system"
					enableSystem
					disableTransitionOnChange
				>
					<TRPCReactProvider>
						<div className="flex min-h-dvh flex-col">
							<Header />
							<main className="flex-1 overflow-x-clip">{children}</main>
							<Footer />
						</div>
						<Toaster />
					</TRPCReactProvider>
				</ThemeProvider>
			</body>
		</html>
	);
}
