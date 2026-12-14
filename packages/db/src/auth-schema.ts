import { index, pgTable } from "drizzle-orm/pg-core";

export const user = pgTable("user", (t) => ({
  id: t.text().primaryKey(),
  name: t.text().notNull(),
  email: t.text().notNull().unique(),
  emailVerified: t.boolean().notNull(),
  image: t.text(),
  createdAt: t.timestamp().notNull(),
  updatedAt: t.timestamp().notNull(),
}));

export const session = pgTable("session", (t) => ({
  id: t.text().primaryKey(),
  expiresAt: t.timestamp().notNull(),
  token: t.text().notNull().unique(),
  createdAt: t.timestamp().notNull(),
  updatedAt: t.timestamp().notNull(),
  ipAddress: t.text(),
  userAgent: t.text(),
  userId: t
    .text()
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
}));

export const account = pgTable("account", (t) => ({
  id: t.text().primaryKey(),
  accountId: t.text().notNull(),
  providerId: t.text().notNull(),
  userId: t
    .text()
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: t.text(),
  refreshToken: t.text(),
  idToken: t.text(),
  accessTokenExpiresAt: t.timestamp(),
  refreshTokenExpiresAt: t.timestamp(),
  scope: t.text(),
  password: t.text(),
  createdAt: t.timestamp().notNull(),
  updatedAt: t.timestamp().notNull(),
}));

/** Better Auth's passkey plugin. `aaguid` names the passkey provider when it says. */
export const passkey = pgTable(
  "passkey",
  (t) => ({
    id: t.text().primaryKey(),
    name: t.text(),
    publicKey: t.text().notNull(),
    userId: t
      .text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    credentialID: t.text().notNull().unique(),
    counter: t.integer().notNull(),
    deviceType: t.text().notNull(),
    backedUp: t.boolean().notNull(),
    transports: t.text(),
    createdAt: t.timestamp(),
    aaguid: t.text(),
  }),
  (table) => [index("passkey_user_id_idx").on(table.userId)],
);

/** Better Auth's rate limiter counts here, so every server instance shares it. */
export const rateLimit = pgTable("rate_limit", (t) => ({
  id: t.text().primaryKey(),
  key: t.text().notNull().unique(),
  count: t.integer().notNull(),
  lastRequest: t.bigint({ mode: "number" }).notNull(),
}));

export const verification = pgTable("verification", (t) => ({
  id: t.text().primaryKey(),
  identifier: t.text().notNull(),
  value: t.text().notNull(),
  expiresAt: t.timestamp().notNull(),
  createdAt: t.timestamp(),
  updatedAt: t.timestamp(),
}));
