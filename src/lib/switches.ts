/** Makes every [data-switch] button flip its aria-pressed; CSS does the rest. */
export const initSwitches = (root: ParentNode = document) => {
	const switches = [
		...root.querySelectorAll<HTMLButtonElement>("[data-switch]"),
	];

	const onClick = ({ currentTarget }: Event) => {
		const button = currentTarget as HTMLButtonElement;
		const on = button.getAttribute("aria-pressed") === "true";
		button.setAttribute("aria-pressed", String(!on));
	};

	for (const button of switches) {
		button.addEventListener("click", onClick);
	}
	return () => {
		for (const button of switches) {
			button.removeEventListener("click", onClick);
		}
	};
};
