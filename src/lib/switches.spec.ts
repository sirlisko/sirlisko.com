import { afterEach, describe, expect, test } from "vitest";
import { initSwitches } from "./switches";

const mount = () => {
	document.body.innerHTML = `
		<button aria-pressed="true" data-switch id="lamp">lamp</button>
		<button aria-pressed="true" data-switch id="glasses">glasses</button>`;
	return {
		lamp: document.querySelector("#lamp") as HTMLButtonElement,
		glasses: document.querySelector("#glasses") as HTMLButtonElement,
		cleanup: initSwitches(document),
	};
};

describe("switches", () => {
	afterEach(() => {
		document.body.innerHTML = "";
	});

	test("each click flips the switch", () => {
		const { lamp, cleanup } = mount();

		lamp.click();
		expect(lamp).toHaveAttribute("aria-pressed", "false");
		lamp.click();
		expect(lamp).toHaveAttribute("aria-pressed", "true");

		cleanup();
	});

	test("one switch leaves the others alone", () => {
		const { lamp, glasses, cleanup } = mount();

		glasses.click();
		expect(glasses).toHaveAttribute("aria-pressed", "false");
		expect(lamp).toHaveAttribute("aria-pressed", "true");

		cleanup();
	});

	test("cleanup disconnects every switch", () => {
		const { lamp, glasses, cleanup } = mount();

		cleanup();
		lamp.click();
		glasses.click();
		expect(lamp).toHaveAttribute("aria-pressed", "true");
		expect(glasses).toHaveAttribute("aria-pressed", "true");
	});

	test("does nothing without a switch", () => {
		document.body.innerHTML = "";
		expect(() => initSwitches(document)()).not.toThrow();
	});
});
