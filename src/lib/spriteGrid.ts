/** One SVG path per letter of a sprite drawn as rows of text; dots stay empty. */
export const spritePaths = (rows: string[]) => {
	const paths: Record<string, string> = {};
	rows.forEach((row, y) => {
		for (const { 0: run, index: x } of row.matchAll(/([^.])\1*/g)) {
			const ink = run.charAt(0);
			paths[ink] =
				`${paths[ink] ?? ""}M${x} ${y}h${run.length}v1h-${run.length}z`;
		}
	});
	return paths;
};
