import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
export const images=sqliteTable("images",{id:text("id").primaryKey(),title:text("title").notNull(),src:text("src").notNull(),position:integer("position").notNull()});
export const votes=sqliteTable("votes",{id:text("id").primaryKey(),image:text("image").notNull().references(()=>images.id,{onDelete:"cascade"})});
export const settings=sqliteTable("settings",{key:text("key").primaryKey(),value:text("value").notNull()});
export const sessions=sqliteTable("studio_sessions",{id:text("id").primaryKey(),expires:integer("expires").notNull()});
