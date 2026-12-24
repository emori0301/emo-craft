import { describe, expect, it } from "vitest";
import { emojiFilename } from "./download";

describe("emojiFilename", () => {
	it("改行を除いた文字をファイル名にする", () => {
		expect(emojiFilename("おつ\nかれ", "png")).toBe("おつかれ.png");
	});

	it("ファイル名に使えない記号を除く", () => {
		expect(emojiFilename('a/b\\c:d*e?f"g<h>i|', "gif")).toBe("abcdefghi.gif");
		expect(emojiFilename("..env", "png")).toBe("env.png");
	});

	it("文字がなければ日時で名付ける", () => {
		expect(emojiFilename(" \n", "png")).toMatch(/^emoji_\d+\.png$/);
		expect(emojiFilename("？！", "png")).toBe("？！.png");
	});
});
