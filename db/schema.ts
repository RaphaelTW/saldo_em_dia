import { integer, sqliteTable, text, index } from "drizzle-orm/sqlite-core";

export const accounts = sqliteTable("accounts", {
  owner: text("owner").primaryKey(),
  password: text("password").notNull(),
  backup: text("backup").notNull(),
  failures: integer("failures").notNull().default(0),
  blocked: integer("blocked").notNull().default(0),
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
