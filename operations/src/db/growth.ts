import { pgTable, integer, jsonb, text, timestamp } from "drizzle-orm/pg-core";
import type { Board } from "../lib/growth/model";

// One owner, one bounded pilot. All changes use the previous revision as a write condition.
export const GROWTH_BOARD = pgTable("growth_board", {
  key: text("key").primaryKey(),
  revision: integer("revision").notNull(),
  payload: jsonb("payload").$type<Board>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
