declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    TRUST_SITES_IDENTITY?: string;
    LUME_DATA_KEY: string;
    MAIL_ADMIN_EMAIL?: string;
    MAIL_FROM?: string;
    BREVO_API_KEY?: string;
    LUME_VAPID_PRIVATE: string;
    LUME_VAPID_PUBLIC: string;
  }
}
