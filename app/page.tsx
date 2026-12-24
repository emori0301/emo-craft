import { OtherWays } from "@/components/home/other-ways";
import { PublicEmojis } from "@/components/home/public-emojis";
import { QuickMaker } from "@/components/home/quick-maker";
import { SlackSteps } from "@/components/slack-steps";

const HEADING_CLASS = "text-2xl font-bold sm:text-3xl";

export default function Home() {
	return (
		<>
			<section className="bg-brand text-brand-foreground">
				<div className="container px-4 py-7 sm:py-14 lg:py-16">
					<QuickMaker />
				</div>
			</section>

			<div className="container space-y-14 px-4 py-12 sm:space-y-20 sm:py-16">
				<section className="space-y-6 sm:space-y-8">
					<h2 className={HEADING_CLASS}>文字以外でも作れます</h2>
					<OtherWays />
				</section>

				<section className="grid gap-5 border-t pt-12 sm:pt-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
					<div>
						<h2 className={HEADING_CLASS}>Slack に追加するには</h2>
						<p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
							画像は Slack 用の大きさ（128px
							四方）で書き出します。大きさを直さずに、そのまま登録できます。
						</p>
					</div>
					<SlackSteps />
				</section>

				<PublicEmojis />
			</div>
		</>
	);
}
