import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // Chrome/WebView 107+, Safari 16+ — mặc định của Vite; app cũ hơn thì hạ `target` ở đây.
  build: {
    // App chặn <script> inline (CSP). Vite mặc định không sinh inline script; polyfill modulepreload nằm trong bundle.
    assetsInlineLimit: 0,
  },
});
