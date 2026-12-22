import handler from "vinext/server/fetch-handler";

const worker = {
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext) {
    if (import.meta.env.DEV) return handler.fetch(request, env, ctx);
    // Vinext reads the request CSP to apply a unique nonce to hydration scripts.
    const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
    const policy = [
      "default-src 'self'",
      "script-src 'self' 'nonce-" + nonce + "'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "worker-src 'self'",
      "base-uri 'none'",
      "object-src 'none'",
      "frame-ancestors 'self' https://chatgpt.com https://*.chatgpt.com",
      "form-action 'self'",
    ].join("; ");
    const headers = new Headers(request.headers);
    headers.set("Content-Security-Policy", policy);
    const inbound = new Request(request, { headers });
    const response = await handler.fetch(inbound, env, ctx);
    const out = new Response(response.body, response);
    out.headers.set("X-Content-Type-Options", "nosniff");
    out.headers.set("Referrer-Policy", "no-referrer");
    out.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
    if (out.headers.get("Content-Type")?.includes("text/html")) {
      out.headers.set("Content-Security-Policy", policy);
      out.headers.set("Cache-Control", "private, no-store");
    }
    return out;
  },
};

export default worker;
