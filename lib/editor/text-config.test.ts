import { describe, expect, it } from "vitest";
import {
	ANIM_CONFIGS,
	autoLineBreak,
	fitTypedText,
	availableFontWeight,
	fontWeightOptions,
	resolveFontWeight,
	trimToLimit,
} from "./text-config";

describe("trimToLimit", () => {
	it("keeps text within limits unchanged", () => {
		expect(trimToLimit("よろ\nしく")).toBe("よろ\nしく");
		expect(trimToLimit("あ\nい\nう")).toBe("あ\nい\nう");
	});

	it("caps each line to 6 chars", () => {
		expect(trimToLimit("あいうえおかき")).toBe("あいうえおか");
	});

	it("caps to 3 lines", () => {
		expect(trimToLimit("あ\nい\nう\nえ")).toBe("あ\nい\nう");
	});

	it("caps total to 18 chars", () => {
		expect(trimToLimit("あいうえおか\nきくけこさし\nすせそたちつて")).toBe(
			"あいうえおか\nきくけこさし\nすせそたちつ",
		);
	});

	it("preserves empty lines while editing (trailing Enter)", () => {
		expect(trimToLimit("あい\n")).toBe("あい\n");
		expect(trimToLimit("あ\nい\n")).toBe("あ\nい\n");
		expect(trimToLimit("\nあい")).toBe("\nあい");
	});

	it("handles empty string", () => {
		expect(trimToLimit("")).toBe("");
	});
});

describe("ANIM_CONFIGS", () => {
	it("every animation produces finite params for all frames", () => {
		const SIZE = 512;
		for (const [name, cfg] of Object.entries(ANIM_CONFIGS)) {
			for (let f = 0; f < cfg.frames; f++) {
				const p = cfg.getParams(f, cfg.frames, SIZE);
				for (const [key, v] of Object.entries(p)) {
					if (typeof v === "number") {
						expect(Number.isFinite(v), `${name} frame ${f} ${key}`).toBe(true);
					}
				}
				expect(p.alpha).toBeGreaterThanOrEqual(0);
				expect(p.alpha).toBeLessThanOrEqual(1);
			}
		}
	});
});

describe("autoLineBreak", () => {
	it("短い言葉は1行のままにする", () => {
		expect(autoLineBreak("草")).toBe("草");
		expect(autoLineBreak("了解")).toBe("了解");
		expect(autoLineBreak("LGTM")).toBe("LGTM");
		expect(autoLineBreak("THANKS")).toBe("THANKS");
	});

	it("長い言葉は2〜3行に分ける", () => {
		expect(autoLineBreak("なるほど")).toBe("なる\nほど");
		expect(autoLineBreak("おつかれさま")).toBe("おつか\nれさま");
		expect(autoLineBreak("確認お願いします")).toBe("確認お\n願いし\nます");
	});

	it("空白があれば、そこで分ける", () => {
		expect(autoLineBreak("GOOD JOB")).toBe("GOOD\nJOB");
		expect(autoLineBreak("本日　休業")).toBe("本日\n休業");
	});

	it("小さいかなや長音を行頭に置かない", () => {
		expect(autoLineBreak("サンキュー")).toBe("サン\nキュー");
		expect(autoLineBreak("さすが！")).toBe("さす\nが！");
		expect(autoLineBreak("最高！")).toBe("最高！");
	});

	it("自分で入れた改行は変えない", () => {
		expect(autoLineBreak("お\nつかれ")).toBe("お\nつかれ");
	});

	it("上限を超えた分は切り、各行は6文字以内に収める", () => {
		for (let n = 1; n <= 30; n++) {
			for (const c of ["あ", "ー", "a"]) {
				const lines = autoLineBreak(c.repeat(n)).split("\n");
				expect(lines.length).toBeLessThanOrEqual(3);
				expect(Math.max(...lines.map((l) => l.length))).toBeLessThanOrEqual(6);
				expect(lines.join("").length).toBe(Math.min(n, 18));
			}
		}
	});
});

describe("fitTypedText", () => {
	it("6文字までは打ったまま残す", () => {
		expect(fitTypedText("おつかれさま")).toBe("おつかれさま");
	});

	it("1行で7文字以上になったら、捨てずに次の行へ送る", () => {
		expect(fitTypedText("おつかれさまで")).toBe("おつか\nれさ\nまで");
	});
});

describe("フォントの太さ", () => {
	it("極太のフォントは太字を合成しない", () => {
		expect(resolveFontWeight("Dela Gothic One", "700")).toBe("400");
		expect(resolveFontWeight("Noto Sans JP", "900")).toBe("900");
		expect(fontWeightOptions("Dela Gothic One")).toEqual([]);
	});

	it("配信されていない太さのファイルは読みにいかない", () => {
		expect(availableFontWeight("BIZ UDPGothic", "900")).toBe("700");
		expect(availableFontWeight("Yomogi", "700")).toBe("400");
		expect(availableFontWeight("Noto Sans JP", "900")).toBe("900");
	});
});
