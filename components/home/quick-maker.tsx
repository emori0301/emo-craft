"use client";

import Link from "next/link";
import { useState } from "react";
import { EmojiThumb } from "@/components/editor/emoji-thumb";
import { autoLineBreak, TEXT_LIMITS } from "@/lib/editor/text-config";
import { typedTextHash } from "@/lib/editor/typed-text";
import { EMOJI_TEMPLATES } from "@/lib/templates";

/**
 * トップの主役。打った言葉をすべての見た目で並べ、選ぶとエディターへ進む。
 * 何も打っていないあいだは、よく使う言葉の見本を並べる。
 */
export function QuickMaker() {
	const [value, setValue] = useState("");
	const text = autoLineBreak(value);

	return (
		<div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-14">
			<div>
				<h1 className="text-balance text-[1.9rem] font-bold leading-tight tracking-tight min-[400px]:text-[2rem] sm:text-5xl sm:leading-[1.2] lg:text-[2.1rem] lg:leading-[1.2] xl:text-[2.7rem] xl:leading-[1.2]">
					言葉を打つと、
					<br />
					Slack の絵文字になる。
				</h1>
				<p className="mt-3 text-sm leading-relaxed sm:mt-5 sm:text-base">
					気に入った見た目を選んで、ダウンロードするだけ。ログインはいりません。
				</p>

				<label htmlFor="quick-text" className="mt-5 block font-bold sm:mt-8">
					絵文字にする言葉
				</label>
				<input
					id="quick-text"
					type="text"
					value={value}
					onChange={(e) => setValue(e.target.value)}
					maxLength={TEXT_LIMITS.maxTotalChars}
					placeholder="おつかれさま"
					autoComplete="off"
					enterKeyHint="done"
					className="mt-2 h-14 w-full rounded-md border-2 border-brand-foreground bg-white px-4 text-xl text-neutral-900 placeholder:text-neutral-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-foreground"
				/>
				<p className="mt-4 hidden text-sm lg:block">
					<Link href="/editor" className="underline underline-offset-4">
						見本を使わず、白紙から作る
					</Link>
				</p>
			</div>

			<div>
				<p className="mb-2 text-sm font-bold" aria-live="polite">
					{text ? "好きな見た目を選んでください" : "見本から選んで作る"}
				</p>
				<ul className="grid grid-cols-4 gap-2 sm:gap-3">
					{EMOJI_TEMPLATES.map((template) => (
						<li key={template.id}>
							<Link
								href={`/editor?preset=${template.id}${
									text ? typedTextHash(text) : ""
								}`}
								aria-label={
									text
										? `「${value}」を「${template.label}」の見本の見た目で作る`
										: `「${template.label}」の見本から作る`
								}
								className="block overflow-hidden rounded-md bg-white outline-offset-2 transition-transform hover:-translate-y-0.5 hover:outline hover:outline-2 hover:outline-brand-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-foreground motion-reduce:transform-none"
							>
								<EmojiThumb
									text={text || template.text}
									look={template}
									isTemplateText={!text}
								/>
							</Link>
						</li>
					))}
				</ul>
				<p className="mt-4 text-sm lg:hidden">
					<Link href="/editor" className="underline underline-offset-4">
						見本を使わず、白紙から作る
					</Link>
				</p>
			</div>
		</div>
	);
}
