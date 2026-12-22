declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    TRUST_SITES_IDENTITY?: string;
    LUME_DATA_KEY: string;
    LUME_VAPID_PRIVATE: string;
    LUME_VAPID_PUBLIC: string;
  }
}
