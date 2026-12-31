// Admin Console access configuration (salted SHA-256 hash — no plain-text password)
// NOTE: On static hosting (like public GitHub Pages), browser-side login deters casual
// visitors only. For true server-side protection, use SSO, Cloudflare Access, or a backend API.
window.ADMIN_AUTH_CONFIG = {
  userId: "doaadmin",
  salt: "keralam-doa-v1",
  passwordHash: "3dde31d071679c189b929b290edbba7df56b05e7fbf09ec055a4a66bf4e4bc95"
};
