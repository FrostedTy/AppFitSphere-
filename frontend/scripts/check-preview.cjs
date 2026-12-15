const raw = process.env.EXPO_PUBLIC_API_URL;
let url;
try { url = new URL(raw); } catch { throw Error("Configure uma API isolada em preview."); }
if (url.protocol !== "https:" || url.username || url.password ||
    url.hostname.replace(/\.$/, "") === "api-fitsphere.onrender.com") {
  throw Error("URL de preview inválida ou de produção.");
}
