import fs from "node:fs";
import path from "node:path";
import { getElectronPackageFiles } from "../server/electronPackage.js";
import { createZipBuffer } from "../server/zip.js";

const ROOT = process.cwd();
const DIST_DIR = path.resolve(ROOT, "dist");
const OUT_DIR = path.resolve(ROOT, "release-staging");
const RENDERER_DIR = path.join(OUT_DIR, "renderer");
const ZIP_OUT = path.resolve(ROOT, "release-artifacts", "AvaFlow-Windows-Desktop.zip");

function detectReleaseVersion(): string | null {
  const candidates = [
    process.env.RELEASE_VERSION,
    process.env.GITHUB_REF_NAME,
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    const m = raw.trim().match(/^v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/);
    if (m && m[1]) return m[1];
  }
  return null;
}

function copyRendererFiles(srcDir: string, destDir: string) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "src") continue;
      copyRendererFiles(srcPath, destPath);
    } else if (entry.isFile()) {
      if (
        entry.name.endsWith(".map") ||
        entry.name.endsWith(".ts") ||
        entry.name.endsWith(".tsx") ||
        entry.name === "server.mjs" ||
        entry.name === "server.js"
      ) {
        continue;
      }
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function main() {
  if (!fs.existsSync(path.join(DIST_DIR, "index.html"))) {
    throw new Error("dist/index.html not found. Run `npx vite build` first.");
  }

  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(RENDERER_DIR, { recursive: true });

  const versionOverride = detectReleaseVersion();
  const packageEntries = getElectronPackageFiles();

  for (const item of packageEntries) {
    let data = item.data;
    if (item.name === "package.json" && versionOverride) {
      const parsed = JSON.parse(data.toString("utf8")) as Record<string, unknown>;
      parsed.version = versionOverride;
      data = Buffer.from(JSON.stringify(parsed, null, 2), "utf8");
    }
    const target = path.join(OUT_DIR, item.name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, data);
  }

  copyRendererFiles(DIST_DIR, RENDERER_DIR);

  // Only generate the standalone ZIP when explicitly requested (CI only ships AvaFlow-Setup.exe)
  let fileCount = packageEntries.length;
  if (process.env.CREATE_ZIP === "1") {
    const zipEntries: Array<{ name: string; data: Buffer }> = [];
    const walk = (dir: string, prefix = "") => {
      for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, d.name);
        const rel = prefix ? `${prefix}/${d.name}` : d.name;
        if (d.isDirectory()) walk(full, rel);
        else if (d.isFile()) zipEntries.push({ name: rel, data: fs.readFileSync(full) });
      }
    };
    walk(OUT_DIR);
    fileCount = zipEntries.length;
    fs.mkdirSync(path.dirname(ZIP_OUT), { recursive: true });
    fs.writeFileSync(ZIP_OUT, createZipBuffer(zipEntries));
  }

  console.log(
    `Prepared release-staging (files=${fileCount}, version=${versionOverride || "default"})`,
  );
}

main();
