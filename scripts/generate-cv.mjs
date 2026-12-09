import { execSync, spawn } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { PDFDocument, PDFName } from "pdf-lib";
import puppeteer from "puppeteer";

const SITE_URL = "https://sirlisko.com";
const PUBLIC_DIR = "public/cv";
// Gitignored and outside public/, so no build ever copies it into dist/.
const PRIVATE_DIR = "private";
const ENV_FILE = ".env";

for (const dir of [PUBLIC_DIR, PRIVATE_DIR]) {
	mkdirSync(dir, { recursive: true });
}

if (!existsSync(ENV_FILE)) {
	throw new Error(`${ENV_FILE} not found — create it with PHONE_NUMBER=...`);
}

const detectBaseUrl = (proc, timeout = 15000) =>
	new Promise((resolve, reject) => {
		let output = "";
		const timer = setTimeout(() => {
			proc.stdout.off("data", onData);
			proc.stderr.off("data", onData);
			reject(
				new Error(
					`Preview server did not report a port within ${timeout}ms:\n${output}`,
				),
			);
		}, timeout);
		const onData = (chunk) => {
			output += chunk.toString();
			// The server's own "Local" line, not one it started alongside.
			const match = output.match(/Local\s+http:\/\/localhost:(\d+)/);
			if (match) {
				clearTimeout(timer);
				proc.stdout.off("data", onData);
				proc.stderr.off("data", onData);
				resolve(`http://localhost:${match[1]}`);
			}
		};
		// Astro reports a refusal to start on stderr, so read both.
		proc.stdout.on("data", onData);
		proc.stderr.on("data", onData);
	});

const compress = (filePath) => {
	const tmp = `${filePath}.tmp.pdf`;
	try {
		execSync(
			`gs -sDEVICE=pdfwrite -dCompatibilityLevel=1.7 -dPDFSETTINGS=/ebook -dNOPAUSE -dQUIET -dBATCH -sOutputFile="${tmp}" "${filePath}"`,
		);
		execSync(`mv "${tmp}" "${filePath}"`);
	} catch {
		console.warn(
			"  ⚠ Ghostscript not found, skipping compression (install with: brew install ghostscript)",
		);
		if (existsSync(tmp)) execSync(`rm "${tmp}"`);
	}
};

// Runs after Ghostscript, which keeps only the title and mangles its em dash.
// Its XMP copy is dropped so readers fall back to these fields.
const setMetadata = async (filePath, meta) => {
	const pdf = await PDFDocument.load(readFileSync(filePath), {
		updateMetadata: false,
	});
	pdf.setTitle(meta.title, { showInWindowTitleBar: true });
	pdf.setAuthor(meta.author);
	pdf.setSubject(meta.description);
	pdf.setCreator(SITE_URL);
	pdf.setLanguage(meta.lang);
	pdf.catalog.delete(PDFName.of("Metadata"));
	writeFileSync(filePath, await pdf.save());
};

const generatePdf = async (browser, baseUrl, path, outPath) => {
	const page = await browser.newPage();
	await page.setRequestInterception(true);
	page.on("request", async (request) => {
		const url = request.url();
		if (url.startsWith(baseUrl) && url.endsWith(".webp")) {
			try {
				const res = await fetch(url.replace(".webp", ".png"));
				if (res.ok) {
					request.respond({
						status: 200,
						contentType: "image/png",
						body: Buffer.from(await res.arrayBuffer()),
					});
					return;
				}
			} catch {}
		}
		request.continue();
	});
	const response = await page.goto(`${baseUrl}${path}`, {
		waitUntil: "networkidle0",
	});
	if (!response.ok()) {
		throw new Error(
			`${baseUrl}${path} returned ${response.status()}, expected a successful response`,
		);
	}
	// UTMs only on our own sites, where Umami can see them; utm_content tells
	// the public PDF from the private one sent out directly.
	await page.evaluate(
		(from, to, content) => {
			for (const el of document.querySelectorAll("a[href]")) {
				const url = new URL(el.href.replace(from, to));
				if (/(^|\.)(sirlisko|talelock)\.com$/.test(url.hostname)) {
					url.searchParams.set("utm_source", "cv");
					url.searchParams.set("utm_medium", "pdf");
					url.searchParams.set("utm_content", content);
				}
				el.href = url.href;
			}
		},
		baseUrl,
		SITE_URL,
		basename(outPath, ".pdf"),
	);
	const meta = await page.evaluate(() => {
		const content = (selector) =>
			document.querySelector(selector)?.getAttribute("content") ?? "";
		return {
			title: document.title,
			author: [
				content('meta[property="profile:first_name"]'),
				content('meta[property="profile:last_name"]'),
			].join(" "),
			description: content('meta[name="description"]'),
			lang: document.documentElement.lang,
		};
	});
	await page.pdf({ path: outPath, format: "A4", printBackground: true });
	await page.close();
	compress(outPath);
	await setMetadata(outPath, meta);
	console.log(`  ✓ ${outPath}`);
};

// The phone number is baked in at build time by CV_BUILD, so the public and
// private PDFs need a build each rather than a querystring on one preview.
const withPreview = async (env, outDir, run) => {
	console.log("Building...");
	execSync(`pnpm exec astro build --outDir "${outDir}"`, {
		stdio: "inherit",
		env: { ...process.env, ...env },
	});

	console.log("Starting preview server...");
	// --ignore-lock keeps the server in the foreground, where the kill below
	// reaches it: Astro backgrounds a locked preview when an agent runs it,
	// and refuses to start one while another is up.
	const server = spawn(
		"pnpm",
		["exec", "astro", "preview", "--outDir", outDir, "--ignore-lock"],
		{
			stdio: ["ignore", "pipe", "pipe"],
			detached: true,
		},
	);
	try {
		console.log("Waiting for server...");
		const baseUrl = await detectBaseUrl(server);
		console.log(`  Preview server at ${baseUrl}`);
		await run(baseUrl);
	} finally {
		if (server.pid) {
			try {
				process.kill(-server.pid, "SIGTERM");
			} catch {}
		}
	}
};

console.log("Launching browser...");
const systemChrome =
	"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const browser = await puppeteer.launch({
	executablePath: existsSync(systemChrome) ? systemChrome : undefined,
});

try {
	// Explicitly empty, not merely absent: a stray CV_BUILD in the shell or in
	// .env would otherwise leak the phone number into the public PDFs.
	await withPreview({ CV_BUILD: "" }, "dist", async (baseUrl) => {
		console.log("Generating public PDFs...");
		await generatePdf(
			browser,
			baseUrl,
			"/resume",
			join(PUBLIC_DIR, "luca-lischetti-resume.pdf"),
		);
	});

	// Built outside dist/, so a manual deploy after this script can't ship the phone number.
	const privateBuild = mkdtempSync(join(tmpdir(), "sirlisko-cv-"));
	try {
		await withPreview({ CV_BUILD: "1" }, privateBuild, async (baseUrl) => {
			console.log("Generating private PDFs...");
			await generatePdf(
				browser,
				baseUrl,
				"/resume",
				join(PRIVATE_DIR, "luca-lischetti-resume-full.pdf"),
			);
		});
	} finally {
		rmSync(privateBuild, { recursive: true, force: true });
	}
	console.log("Done!");
} finally {
	await browser.close();
}
