import { itemsLoaded, type Item } from "@saas-app/domain";

/**
 * Initializes the Effector item-list model from API data.
 * Call this from a client component after fetching items.
 */
export function initializeItems(items: Item[]) {
  itemsLoaded(items);
}
