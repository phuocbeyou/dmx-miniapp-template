#!/usr/bin/env node
/**
 * Đóng `dist/` thành `release/<tên>-<version>.zip` để tải lên DMX Open Platform (tab Phiên bản → Tải lên phiên bản).
 * Nén NỘI DUNG của dist (index.html, dmx-bundle.json nằm ở gốc zip), bỏ *.map và chữ ký: nền tảng tự ký khi phát hành.
 *   node scripts/pack-zip.mjs [dist]
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";

const dir = process.argv[2] ?? "dist";
const manifest = path.join(dir, "dmx-bundle.json");
if (!existsSync(manifest)) { console.error(`❌ Chưa có ${manifest}. Chạy pnpm build trước.`); process.exit(1); }
const { version } = JSON.parse(readFileSync(manifest, "utf8"));
const name = JSON.parse(readFileSync("package.json", "utf8")).name;
mkdirSync("release", { recursive: true });
const out = path.resolve("release", `${name}-${version}.zip`);
rmSync(out, { force: true });
// ponytail: dùng lệnh `zip` có sẵn trên macOS / Linux; Windows thì nén tay nội dung dist hoặc chạy trong WSL.
execFileSync("zip", ["-q", "-r", "-X", out, ".", "-x", "*.map", "dmx-bundle.json.sig", ".*"], { cwd: dir, stdio: "inherit" });
console.log(`📦 ${path.relative(process.cwd(), out)}`);
