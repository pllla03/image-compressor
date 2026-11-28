import { sql } from "drizzle-orm";
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

// A member as the Gateway names them, recorded the first time they're seen.
export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(current_timestamp)`),
});

// Saved compression settings, private to their owner.
export const presets = sqliteTable(
  "presets",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    format: text("format", {
      enum: ["original", "jpeg", "webp", "avif", "png"],
    }).notNull(),
    quality: integer("quality").notNull(),
    maxWidth: integer("max_width"),
    maxHeight: integer("max_height"),
    optimizePng: integer("optimize_png", { mode: "boolean" })
      .notNull()
      .default(false),
    isDefault: integer("is_default", { mode: "boolean" })
      .notNull()
      .default(false),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(current_timestamp)`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(current_timestamp)`),
  },
  (table) => [
    index("presets_owner_idx").on(table.ownerId),
    // At most one default per owner.
    uniqueIndex("presets_one_default_idx")
      .on(table.ownerId)
      .where(sql`${table.isDefault} = 1`),
  ],
);
