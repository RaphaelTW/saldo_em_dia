import { integer, sqliteTable, text, index } from "drizzle-orm/sqlite-core";

export const accounts = sqliteTable("accounts", {
  owner: text("owner").primaryKey(),
  password: text("password").notNull(),
  email: text("email"),
  emailVerifiedAt: integer("email_verified_at"),
  emailChallenge: text("email_challenge"),
  emailExpires: integer("email_expires").notNull().default(0),
  emailSent: integer("email_sent").notNull().default(0),
  backup: text("backup").notNull(),
  failures: integer("failures").notNull().default(0),
  blocked: integer("blocked").notNull().default(0),
  lockReason: text("lock_reason"),
  codeFailures: integer("code_failures").notNull().default(0),
  generation: integer("generation").notNull().default(1),
  channel: text("channel"),
  challenge: text("challenge"),
  expires: integer("expires").notNull().default(0),
  sent: integer("sent").notNull().default(0),
  authenticator: text("authenticator"),
  lastStep: integer("last_step").notNull().default(0),
  pending: text("pending"),
  pendingUntil: integer("pending_until").notNull().default(0),
  ledger: text("ledger").notNull(),
  revision: integer("revision").notNull().default(0),
  created: integer("created").notNull(),
});
export const sessions = sqliteTable(
  "sessions",
  {
    token: text("token").primaryKey(),
    owner: text("owner")
      .notNull()
      .references(() => accounts.owner, { onDelete: "cascade" }),
    generation: integer("generation").notNull(),
    expires: integer("expires").notNull(),
  },
  (t) => [index("by_owner").on(t.owner, t.expires)],
);

// Usada apenas se o proprietário habilitar a configuração do remetente pelo site.
export const mailSettings = sqliteTable("mail_settings", {
  id: integer("id").primaryKey(),
  encrypted: text("encrypted").notNull(),
});
