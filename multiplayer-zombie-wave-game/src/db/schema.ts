import { pgTable, serial, varchar, integer, timestamp, text } from "drizzle-orm/pg-core";

export const scores = pgTable("scores", {
  id: serial("id").primaryKey(),
  playerName: varchar("player_name", { length: 40 }).notNull(),
  mode: varchar("mode", { length: 20 }).notNull().default("arsenal"),
  score: integer("score").notNull().default(0),
  waveReached: integer("wave_reached").notNull().default(1),
  zombiesKilled: integer("zombies_killed").notNull().default(0),
  bossesKilled: integer("bosses_killed").notNull().default(0),
  weaponObtained: varchar("weapon_obtained", { length: 80 }),
  title: varchar("title", { length: 80 }),
  bestCombo: integer("best_combo").notNull().default(0),
  playersCount: integer("players_count").notNull().default(1),
  color: varchar("color", { length: 20 }),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type Score = typeof scores.$inferSelect;
export type NewScore = typeof scores.$inferInsert;
