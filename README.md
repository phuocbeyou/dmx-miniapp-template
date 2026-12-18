# dmx-miniapp-template

Mẫu Mini App web cho **DMX Open Platform**: một bản build chạy được cả trên trình duyệt lẫn trong app DMX.
Tên, logo, mô tả và các quyền cần xin khai một lần trong `dmx.config.json`; `pnpm release` đóng ra file zip để tải lên nền tảng.

```sh
corepack pnpm@11.5.0 install
pnpm dev          # sửa giao diện trên trình duyệt
pnpm release      # build + đóng gói ⇒ release/dmx-miniapp-template-<version>.zip
pnpm preview      # chạy bản build ở http://localhost:4173
pnpm check        # tự kiểm script sinh dmx-bundle.json
```

## Khai thông tin app và quyền — `dmx.config.json`

```json
{
  "app": {
    "name": "Shop web mẫu",
    "logo": "logo.png",
    "description": "…",
    "category": "shopping",
    "homepageUrl": "https://example.com",
    "privacyUrl": "https://example.com/privacy"
  },
  "permissions": [
    { "scope": "userInfo", "purpose": "Điền sẵn tên người nhận khi đặt mua" },
    { "scope": "camera", "purpose": "Quét mã QR giảm giá trên tờ rơi" }
  ],
  "networkDomains": ["https://dummyjson.com", "https://cdn.dummyjson.com"]
}
```

- **`app`** (không bắt buộc): có khối này thì bắt buộc `name` (≤ 100 ký tự). `logo` là đường dẫn file trong bản build: đặt ảnh vào
  `public/` (Vite chép ra gốc `dist/`). Logo `.png` / `.webp` / `.jpg`, vuông, 192–1024 px, ≤ 512 KB; **không nhận SVG**.
  `description` ≤ 1000, `category` ≤ 50, hai link phải là `https://`.
  Nền tảng lưu theo từng phiên bản; tên và logo mới chỉ áp dụng sau khi DMX duyệt và phát hành bản đó.
- **`permissions`** (không bắt buộc): chỉ khai quyền code thật sự gọi, mỗi quyền kèm mục đích rõ ràng (người duyệt và khách đều đọc).
  Khai ở đây là **xin**, không phải được cấp: DMX duyệt từng quyền. Mã quyền: `userInfo`, `phoneNumber`, `userLocation`, `camera`,
  `photoLibrary`, `microphone`, `payment`, `biometric`.
- **`networkDomains`** (không bắt buộc): domain ngoài mà code gọi API / tải ảnh, dạng `https://host[:port]` chữ thường, không path,
  không IP, không `localhost`, tối đa 20. Trong app, CSP chặn mọi domain không khai. Vắng khoá = giữ danh sách cũ, `[]` = không gọi domain ngoài nào.

`pnpm build` báo lỗi ngay nếu file này sai luật (thiếu tên, logo không có trong bản build, logo SVG, link không https, quyền trùng,
thiếu mục đích, khoá gõ sai…), để không phải tải lên mới biết.

## Tải lên DMX Open Platform

1. `pnpm release` → `release/dmx-miniapp-template-<version>.zip`. Zip chứa **nội dung** của `dist/` (ở gốc có `index.html` và
   `dmx-bundle.json`), không có file `.map`, không có chữ ký (nền tảng tự ký khi phát hành).
2. Web đối tác → Mini App của bạn → tab **Phiên bản** → **Tải lên phiên bản** → kéo file zip vào.
3. Gửi duyệt → DMX duyệt → Phát hành.

`version` trong `dmx-bundle.json` là hash nội dung (cả file, thông tin app và quyền): build lại y hệt thì version không đổi và nền tảng
báo trùng. Đổi code, logo, tên hay quyền thì version đổi.

## Xem trong app (bản dev của super-dmx)

Host bản dev khai sẵn mini-app `demo.shop` trỏ vào `http://localhost:4173`. Để `pnpm preview` chạy, rồi:

```sh
xcrun simctl openurl booted "superdmx://w/demo.shop"              # iOS simulator
adb reverse tcp:4173 tcp:4173                                     # Android, chạy một lần
adb shell am start -a android.intent.action.VIEW -d "superdmx://w/demo.shop/san-pham/3"
```

## Code

- `src/platform.ts` là chỗ duy nhất biết trang đang chạy trên web hay trong app (`isInSuperApp()` lúc chạy, không tách bằng biến
  môi trường lúc build). Màn hình chỉ gọi hàm ở đây: `getJson`, `getCustomerName` (quyền `userInfo`), `scanCode` (quyền `camera`), `notify`.
- Trong app, URL API phải **tuyệt đối**: `/api/x` trỏ vào file của bundle chứ không tới server.
- App chặn `<script>` inline (CSP); Vite mặc định không sinh inline script.

## Gắn vào web có sẵn

Chép `scripts/dmx-bundle.mjs`, `scripts/pack-zip.mjs` và `dmx.config.json`, thêm vào build:
`<lệnh build cũ> && node scripts/dmx-bundle.mjs dist && node scripts/pack-zip.mjs dist` (thay `dist` bằng thư mục build của bạn).

## SDK

`@dmx/mini-sdk` là alias của `@super-dmx/mini-sdk@2.1.0` trên GitLab Package Registry nội bộ (`.npmrc`). Máy cần credential GitLab có
quyền đọc package. Không commit token.
