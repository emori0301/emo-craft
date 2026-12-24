"use client";

import { useEffect, useState } from "react";
import { SegmentedControl } from "@/components/editor/editor-ui";

const HELP_URL = "https://slack.com/intl/ja-jp/help/articles/206870177";

type Device = "pc" | "iphone" | "android";

const STEPS: Record<Exclude<Device, "android">, string[]> = {
	pc: [
		"Slack のメッセージ欄にある、顔のマークを押す",
		"「絵文字を追加する」を押す",
		"「画像をアップロードする」で、ダウンロードした画像を選ぶ",
		"名前を付けて「保存」を押す",
	],
	iphone: [
		"Slack のメッセージ欄にある、顔のマークを押す",
		"付けたい名前を入力して「カスタム絵文字を追加する」を押す",
		"画面の案内に沿って、ダウンロードした画像を選ぶ",
		"右上の「追加」を押す",
	],
};

function detectDevice(): Device {
	const ua = navigator.userAgent;
	if (/Android/i.test(ua)) return "android";
	if (/iPhone|iPad|iPod/i.test(ua)) return "iphone";
	return "pc";
}

/** 作った画像を Slack に登録する手順（Slack 公式ヘルプの内容に合わせる） */
export function SlackSteps() {
	const [device, setDevice] = useState<Device>("pc");
	useEffect(() => setDevice(detectDevice()), []);

	return (
		<div className="space-y-4">
			<SegmentedControl
				ariaLabel="使っている端末"
				value={device}
				onChange={setDevice}
				options={[
					["pc", "パソコン"],
					["iphone", "iPhone"],
					["android", "Android"],
				]}
			/>
			{device === "android" ? (
				<p className="text-sm leading-relaxed">
					Android の Slack
					アプリからは、絵文字を追加できません。画像をパソコンに送り、パソコンの
					Slack から追加してください。
				</p>
			) : (
				<ol className="space-y-2.5">
					{STEPS[device].map((step, i) => (
						<li key={step} className="flex gap-3 text-sm leading-relaxed">
							<span className="w-4 shrink-0 text-right font-bold tabular-nums">
								{i + 1}
							</span>
							<span>{step}</span>
						</li>
					))}
				</ol>
			)}
			<p className="text-xs leading-relaxed text-muted-foreground">
				追加できる人は、職場の設定で限られていることがあります。
				<a
					href={HELP_URL}
					target="_blank"
					rel="noreferrer"
					className="underline underline-offset-4 hover:text-foreground"
				>
					Slack の公式ヘルプ
				</a>
			</p>
		</div>
	);
}
