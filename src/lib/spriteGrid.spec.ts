import { describe, expect, test } from "vitest";
import { spritePaths } from "./spriteGrid";

describe("spritePaths", () => {
	test("merges each run of a letter into one rectangle", () => {
		expect(spritePaths(["aab"])).toEqual({
			a: "M0 0h2v1h-2z",
			b: "M2 0h1v1h-1z",
		});
	});

	test("collects a letter's runs from every row", () => {
		expect(spritePaths(["a.a", ".a."])).toEqual({
			a: "M0 0h1v1h-1zM2 0h1v1h-1zM1 1h1v1h-1z",
		});
	});

	test("draws nothing for an empty grid", () => {
		expect(spritePaths(["...", "..."])).toEqual({});
	});
});
