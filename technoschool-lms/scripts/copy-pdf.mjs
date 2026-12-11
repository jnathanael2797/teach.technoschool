// Puts the PDF reader where the browser can load it.
import { cpSync, mkdirSync } from "node:fs";
mkdirSync("public/pdf", { recursive: true });
for (const f of ["pdf.min.mjs", "pdf.worker.min.mjs"]) cpSync(`node_modules/pdfjs-dist/legacy/build/${f}`, `public/pdf/${f}`);
for (const d of ["cmaps", "standard_fonts", "wasm"]) cpSync(`node_modules/pdfjs-dist/${d}`, `public/pdf/${d}`, { recursive: true });
