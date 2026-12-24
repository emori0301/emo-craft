import { describe, expect, it } from "vitest";
import { parseTypedTextHash, typedTextHash } from "./typed-text";

describe("typedTextHash", () => {
	it("改行や記号を含む文字をそのまま受け渡す", () => {
		for (const text of ["おつか\nれさま", "100%", "a&b#c", "？"]) {
			expect(parseTypedTextHash(typedTextHash(text))).toBe(text);
		}
	});

	it("関係のない値や壊れた値は無視する", () => {
		expect(parseTypedTextHash("")).toBeNull();
		expect(parseTypedTextHash("#templates")).toBeNull();
		expect(parseTypedTextHash("#text=")).toBeNull();
		expect(parseTypedTextHash("#text=%E3%81")).toBeNull();
	});
});
