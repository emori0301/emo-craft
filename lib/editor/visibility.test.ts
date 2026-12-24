import { describe, expect, it } from "vitest";
import { hardToSeeTheme } from "./visibility";

const solid = (color: string) => ({ type: "solid", color }) as const;

describe("hardToSeeTheme", () => {
	it("透明背景の黒い文字はダークモードで見えにくい", () => {
		expect(hardToSeeTheme(solid("#000000"), "")).toBe("dark");
	});

	it("透明背景の白い文字はライトモードで見えにくい", () => {
		expect(hardToSeeTheme(solid("#ffffff"), "")).toBe("light");
	});

	it("背景色があれば警告しない", () => {
		expect(hardToSeeTheme(solid("#000000"), "#ffffff")).toBeNull();
	});

	it("中間の色はどちらでも見える", () => {
		expect(hardToSeeTheme(solid("#ef4444"), "")).toBeNull();
		expect(hardToSeeTheme(solid("#2563eb"), "")).toBeNull();
	});

	it("グラデーションは片方でも見える色があれば警告しない", () => {
		const base = { type: "gradient", direction: "vertical" } as const;
		expect(
			hardToSeeTheme({ ...base, from: "#000000", to: "#ef4444" }, ""),
		).toBeNull();
		expect(
			hardToSeeTheme({ ...base, from: "#000000", to: "#111111" }, ""),
		).toBe("dark");
	});
});
