import Link from "next/link";

const CAT = [
	"..k.....k...",
	".kwk...kwk..",
	".kwwkkkwwk..",
	".kwwwwwwwk..",
	"kwwwwwwwwwk.",
	"kwwkwwwkwwk.",
	"kwwkwwwkwwk.",
	"kpwwwkwwwpk.",
	"kwwwkwkwwwk.",
	".kwwwwwwwk..",
	"..kkkkkkk...",
];
const CAT_COLORS: Record<string, string> = {
	k: "#161616",
	w: "#ffffff",
	p: "#f9a8b4",
};

function PixelCat() {
	return (
		<svg
			viewBox="-1 -1 13 12.5"
			shapeRendering="crispEdges"
			aria-hidden="true"
			className="h-full w-full bg-[#8fd0e8]"
		>
			{CAT.flatMap((row, y) =>
				[...row].map((c, x) =>
					CAT_COLORS[c] ? (
						<rect
							key={`${x}-${y}`}
							x={x}
							y={y}
							width="1"
							height="1"
							fill={CAT_COLORS[c]}
						/>
					) : null,
				),
			)}
		</svg>
	);
}

function OnigiriPhoto() {
	return (
		<svg
			viewBox="0 0 96 96"
			aria-hidden="true"
			className="h-full w-full bg-[#4c8c5a]"
		>
			<path
				d="M48 12c5 0 8 3 11 8l23 40c5 9 1 20-10 20H24c-11 0-15-11-10-20l23-40c3-5 6-8 11-8z"
				fill="#dcdcd4"
			/>
			<path
				d="M46 12c5 0 8 3 11 8l22 40c4 8 1 17-8 17H22c-9 0-12-9-8-17l22-40c3-5 5-8 10-8z"
				fill="#ffffff"
			/>
			<path d="M31 50h31v27H31z" fill="#1d2a24" />
			<text
				x="48"
				y="90"
				textAnchor="middle"
				fontSize="25"
				fontWeight="700"
				fill="#ffe14d"
				stroke="#161616"
				strokeWidth="5"
				paintOrder="stroke"
			>
				昼休み
			</text>
		</svg>
	);
}

function MovingText() {
	return (
		<span className="flex h-full w-full items-center justify-center bg-[#d7263d] text-[3.25rem] font-bold leading-none text-white md:text-8xl">
			<span className="animate-bounce motion-reduce:animate-none">祝</span>
		</span>
	);
}

const WAYS = [
	{
		href: "/editor?mode=image",
		title: "写真やイラストを使う",
		description:
			"手持ちの画像に文字を重ねたり、画像だけで絵文字にしたりできます。",
		Picture: OnigiriPhoto,
	},
	{
		href: "/editor?preset=iwai&mode=anim",
		title: "文字を動かす",
		description: "はねる、ゆれる、虹色など16種類。動く GIF になります。",
		Picture: MovingText,
	},
	{
		href: "/editor?mode=pixel",
		title: "ドット絵を描く",
		description: "一から描くことも、写真をドット絵に変えることもできます。",
		Picture: PixelCat,
	},
];

/** 文字以外の作り方への入口 */
export function OtherWays() {
	return (
		<ul className="grid gap-x-10 gap-y-6 md:grid-cols-3">
			{WAYS.map(({ href, title, description, Picture }) => (
				<li key={href}>
					<Link
						href={href}
						className="group flex items-start gap-4 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring md:block"
					>
						<span className="block h-24 w-24 shrink-0 overflow-hidden rounded-md md:aspect-[16/9] md:h-auto md:w-full">
							<Picture />
						</span>
						<span className="block md:mt-4">
							<span className="block text-lg font-bold underline-offset-4 group-hover:underline">
								{title}
							</span>
							<span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
								{description}
							</span>
						</span>
					</Link>
				</li>
			))}
		</ul>
	);
}
