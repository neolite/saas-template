import { combine, createEvent, createStore, sample } from "effector";
import type { Item } from "./types";

// ── Stores ───────────────────────────────────────────────────────────────────
export const $activeItemId = createStore<number | null>(null);
export const $items = createStore<Item[]>([]);

export const $activeItem = combine($activeItemId, $items, (id, items) => {
  if (id === null || !items.length) return items[0] ?? null;
  return items.find((i) => i.id === id) ?? items[0] ?? null;
});

// ── Events ───────────────────────────────────────────────────────────────────
export const itemsLoaded = createEvent<Item[]>();
export const itemAdded = createEvent<Item>();
export const itemEdited = createEvent<Item>();
export const itemDeleted = createEvent<{ id: number }>();
export const itemSelected = createEvent<{ id: number }>();

// ── Samples ──────────────────────────────────────────────────────────────────
sample({ clock: itemsLoaded, target: $items });

sample({
  clock: itemAdded,
  source: $items,
  fn: (items, newItem) => [...items, newItem],
  target: $items,
});

sample({
  clock: itemEdited,
  source: $items,
  fn: (items, updated) =>
    items.map((item) => (item.id === updated.id ? updated : item)),
  target: $items,
});

sample({
  clock: itemDeleted,
  source: $items,
  fn: (items, { id }) => items.filter((i) => i.id !== id),
  target: $items,
});

sample({
  clock: itemSelected,
  fn: ({ id }) => id,
  target: $activeItemId,
});

// Auto-select first after delete if active was removed
sample({
  clock: itemDeleted,
  source: { items: $items, activeId: $activeItemId },
  filter: ({ activeId }, { id }) => activeId === id,
  fn: ({ items }, { id }) => items.filter((i) => i.id !== id)[0]?.id ?? null,
  target: $activeItemId,
});

// Auto-select newly added item
sample({
  clock: itemAdded,
  fn: (item) => ({ id: item.id }),
  target: itemSelected,
});
