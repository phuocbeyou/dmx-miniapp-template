// Tự kiểm script sinh danh sách: `pnpm check`.
import assert from "node:assert/strict";
import { createVerify, generateKeyPairSync } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createBundleManifest } from "./dmx-bundle.mjs";

const dir = mkdtempSync(path.join(tmpdir(), "dmx-bundle-"));
try {
  assert.throws(() => createBundleManifest(dir), /index\.html/);
  mkdirSync(path.join(dir, "assets"));
  writeFileSync(path.join(dir, "index.html"), '<script type="module" src="/assets/a.js"></script>');
  writeFileSync(path.join(dir, "assets/a.js"), "1");
  writeFileSync(path.join(dir, "assets/a.js.map"), "{}");
  writeFileSync(path.join(dir, ".htaccess"), "x");

  const a = createBundleManifest(dir);
  assert.deepEqual(a.files.map((f) => f.path), ["assets/a.js", "index.html"]);
  assert.equal(createBundleManifest(dir).version, a.version, "chạy lại không đổi version");
  writeFileSync(path.join(dir, "assets/a.js"), "2");
  assert.notEqual(createBundleManifest(dir).version, a.version, "đổi nội dung thì đổi version");

  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  createBundleManifest(dir, { privateKey: privateKey.export({ type: "pkcs8", format: "pem" }) });
  const read = (n) => readFileSync(path.join(dir, n), "utf8");
  assert.ok(
    createVerify("RSA-SHA256").update(read("dmx-bundle.json")).verify(publicKey, read("dmx-bundle.json.sig"), "base64"),
  );
  // Thông tin app + quyền: vào manifest, đổi thì đổi version; sai luật thì ném lỗi trước khi đóng gói.
  writeFileSync(path.join(dir, "logo.png"), "png");
  const config = { app: { name: "Mẫu", logo: "logo.png" }, permissions: [{ scope: "camera", purpose: "Quét mã" }] };
  const c = createBundleManifest(dir, { config });
  assert.deepEqual(JSON.parse(read("dmx-bundle.json")).permissions, config.permissions);
  assert.notEqual(createBundleManifest(dir, { config: { ...config, app: { name: "Khác", logo: "logo.png" } } }).version, c.version);
  const bad = (cfg, re) => assert.throws(() => createBundleManifest(dir, { config: cfg }), re);
  bad({ app: { name: "x", logo: "khong-co.png" } }, /app\.logo/);
  bad({ app: { name: "x", logo: "index.html" } }, /\.png/);
  bad({ app: { logo: "logo.png" } }, /app\.name/);
  bad({ app: { name: "x", ten: "y" } }, /app\.ten/);
  bad({ app: { name: "x", homepageUrl: "http://a.b" } }, /https/);
  bad({ permissions: [{ scope: "camera", purpose: " " }] }, /purpose/);
  bad({ permissions: [{ scope: "camera", purpose: "a" }, { scope: "camera", purpose: "b" }] }, /trùng/);
  for (const d of ["http://a.com", "https://A.com", "https://localhost", "https://1.2.3.4", "https://a.com/x", "https://*.a.com"])
    bad({ networkDomains: [d] }, /networkDomains\[0\]/);
  bad({ networkDomains: ["https://a.com", "https://a.com"] }, /trùng/);
  createBundleManifest(dir, { config: { networkDomains: ["https://api.a.com:8443", "https://b.vn"] } });
  console.log("✅ dmx-bundle.check");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
