#!/usr/bin/env node
/**
 * Sinh `dist/dmx-bundle.json`: danh sách file của bản build kèm sha256, cộng thông tin app và quyền khai trong `dmx.config.json`.
 * Chạy sau `vite build`. Nền tảng DMX Open Platform đọc file này khi bạn tải gói lên; quyền chỉ là XIN, DMX duyệt từng quyền.
 *
 *   node scripts/dmx-bundle.mjs dist                       # đọc ./dmx.config.json nếu có
 *   DMX_BUNDLE_PRIVATE_KEY="$(cat private.pem)" node …      # kèm dmx-bundle.json.sig (chỉ khi tự host; gói tải lên nền tảng KHÔNG được có chữ ký)
 *
 * 0 dependency, chép sang repo web nào cũng chạy (Vite, webpack, CRA, Next export…): chỉ cần thư mục build tĩnh có index.html.
 */
import { createHash, createSign } from "node:crypto";
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const NAME = "dmx-bundle.json";
const APP_KEYS = ["name", "logo", "description", "category", "homepageUrl", "privacyUrl"];
const LIMITS = { name: 100, description: 1000, category: 50, homepageUrl: 2048, privacyUrl: 2048 };
const sha256 = (data) => createHash("sha256").update(data).digest("hex");

/** Kiểm `dmx.config.json` theo đúng luật nền tảng áp khi nhận gói; sai thì ném lỗi trước khi đóng gói. */
export function checkConfig({ app, permissions, networkDomains } = {}, files) {
  const errors = [];
  if (app !== undefined) {
    if (typeof app !== "object" || app === null || Array.isArray(app)) errors.push("app phải là object");
    else {
      for (const k of Object.keys(app)) if (!APP_KEYS.includes(k)) errors.push(`app.${k}: khoá không hỗ trợ (chỉ ${APP_KEYS.join(", ")})`);
      for (const [k, max] of Object.entries(LIMITS))
        if (app[k] !== undefined && (typeof app[k] !== "string" || !app[k].trim() || app[k].length > max))
          errors.push(`app.${k}: chuỗi không rỗng, tối đa ${max} ký tự`);
      if (!app.name) errors.push("app.name: bắt buộc khi có khối app");
      for (const k of ["homepageUrl", "privacyUrl"])
        if (typeof app[k] === "string" && !/^https:\/\/[^\s]+$/.test(app[k])) errors.push(`app.${k}: phải là URL https://`);
      if (app.logo !== undefined) {
        const logo = files.find((f) => f.path === app.logo);
        if (!logo) errors.push(`app.logo: không thấy "${app.logo}" trong bản build (đặt ảnh vào public/)`);
        else if (!/\.(png|webp|jpe?g)$/i.test(app.logo)) errors.push("app.logo: chỉ nhận .png, .webp, .jpg (không nhận .svg)");
        else if (logo.size > 512 * 1024) errors.push("app.logo: tối đa 512 KB");
      }
    }
  }
  if (permissions !== undefined) {
    if (!Array.isArray(permissions)) errors.push("permissions phải là mảng");
    else {
      const seen = new Set();
      permissions.forEach((p, i) => {
        if (typeof p?.scope !== "string" || !p.scope) errors.push(`permissions[${i}].scope: bắt buộc`);
        else if (seen.has(p.scope)) errors.push(`permissions[${i}].scope: trùng "${p.scope}"`);
        else seen.add(p.scope);
        if (typeof p?.purpose !== "string" || !p.purpose.trim() || p.purpose.length > 1000)
          errors.push(`permissions[${i}].purpose: ghi rõ mục đích, tối đa 1000 ký tự`);
        for (const k of Object.keys(p ?? {})) if (k !== "scope" && k !== "purpose") errors.push(`permissions[${i}].${k}: khoá không hỗ trợ`);
      });
    }
  }
  if (networkDomains !== undefined) {
    // Luật của nền tảng + CSP host: https://host[:port] chữ thường, có dấu chấm, không IP; tối đa 20.
    if (!Array.isArray(networkDomains) || networkDomains.length > 20) errors.push("networkDomains phải là mảng, tối đa 20 domain");
    else
      networkDomains.forEach((d, i) => {
        if (typeof d !== "string" || !/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+(:[1-9][0-9]{0,4})?$/.test(d) || /\.[0-9]+(:|$)/.test(d))
          errors.push(`networkDomains[${i}]: chỉ nhận https://host[:port] chữ thường, không path, không IP`);
        else if (networkDomains.indexOf(d) !== i) errors.push(`networkDomains[${i}]: trùng "${d}"`);
      });
  }
  if (errors.length) throw new Error(`dmx.config.json chưa đúng:\n  - ${errors.join("\n  - ")}`);
}

/** @param {string} dir @param {{ privateKey?: string, minHostSdk?: string, config?: { app?: object, permissions?: object[], networkDomains?: string[] } }} [opts] */
export function createBundleManifest(dir, { privateKey, minHostSdk, config = {} } = {}) {
  rmSync(path.join(dir, NAME), { force: true });
  rmSync(path.join(dir, `${NAME}.sig`), { force: true });

  const all = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.join(e.parentPath, e.name))
    .map((abs) => ({ abs, path: path.relative(dir, abs).split(path.sep).join("/") }))
    // Source map và file cấu hình host tĩnh (.htaccess, .DS_Store…): web có thể cần, app thì không.
    .filter((f) => !f.path.endsWith(".map") && !f.path.split("/").some((s) => s.startsWith(".")))
    .sort((a, b) => (a.path < b.path ? -1 : 1))
    .map((f) => { const data = readFileSync(f.abs); return { path: f.path, sha256: sha256(data), size: data.length }; });

  if (!all.some((f) => f.path === "index.html")) throw new Error(`Không thấy index.html ở gốc ${dir}`);
  const odd = all.find((f) => /[\\%?#]/.test(f.path));
  if (odd) throw new Error(`Tên file có ký tự app không nhận (\\ % ? #): ${odd.path}`);
  if (/<script(?![^>]*\bsrc=)[^>]*>\s*\S/i.test(readFileSync(path.join(dir, "index.html"), "utf8")))
    console.warn("⚠️  index.html có <script> inline: web chạy, trong app bị CSP chặn. Chuyển nó vào file .js.");
  checkConfig(config, all);

  const files = all.map(({ path, sha256 }) => ({ path, sha256 }));
  const { app, permissions, networkDomains } = config;
  // Version = hash nội dung (cả thông tin app và quyền) ⇒ build ra y hệt thì app không tải lại gì.
  const version = sha256(JSON.stringify([minHostSdk, files, app, permissions, networkDomains])).slice(0, 16);
  const raw = JSON.stringify({ version, minHostSdk, files, app, permissions, networkDomains }, null, 1);
  writeFileSync(path.join(dir, NAME), raw);
  if (privateKey)
    writeFileSync(path.join(dir, `${NAME}.sig`), createSign("RSA-SHA256").update(raw).sign(privateKey, "base64"));
  return { version, files, app, permissions };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2] ?? "dist";
  const privateKey = process.env.DMX_BUNDLE_PRIVATE_KEY;
  const config = existsSync("dmx.config.json") ? JSON.parse(readFileSync("dmx.config.json", "utf8")) : {};
  try {
    const { version, files, permissions } = createBundleManifest(dir, { privateKey, minHostSdk: process.env.DMX_MIN_HOST_SDK, config });
    console.log(`✅ ${dir}/${NAME} · ${version} · ${files.length} file · ${permissions?.length ?? 0} quyền${privateKey ? " · đã ký" : ""}`);
  } catch (e) {
    console.error(`❌ ${e.message}`);
    process.exit(1);
  }
}
