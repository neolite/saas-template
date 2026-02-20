# Add Database Table

Creates a new Drizzle ORM table in the PostgreSQL schema.

## Usage
```
/add-db-table <table-name>
```

## Steps

1. Edit `packages/db/src/schema.ts` — add `pgTable` definition
2. Add relations if needed via `relations()`
3. Export from `packages/db/src/index.ts`
4. Run `pnpm db:push` to sync schema

## Template

```typescript
import { pgTable, serial, varchar, text, timestamp, jsonb, integer, index } from "drizzle-orm/pg-core";

export const myTable = pgTable("my_table", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  userId: integer("user_id").notNull().references(() => users.id),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
}, (table) => ({
  userIdx: index("my_table_user_idx").on(table.userId),
}));

export const myTableRelations = relations(myTable, ({ one }) => ({
  user: one(users, { fields: [myTable.userId], references: [users.id] }),
}));
```

## Rules
- Use `serial()` for auto-increment PKs (PostgreSQL)
- Use `jsonb()` for JSON columns (not `json()`)
- Use `timestamp({ mode: "date" })` for all timestamps
- Add indexes for foreign keys and frequently queried columns
- Always add `createdAt` and `updatedAt`
