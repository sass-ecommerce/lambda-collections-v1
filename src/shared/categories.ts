import type { Category, CategoryAncestor } from '../models/category';

/** Categorías activas del tenant, por id. */
export const activeById = (categories: Category[]): Map<string, Category> =>
  new Map(
    categories.filter((category) => !category.deletedAt).map((c) => [c.categoryId, c] as const),
  );

const toAncestor = (category: Category): CategoryAncestor => ({
  id: category.categoryId,
  parentId: category.parentId,
  name: category.name,
  slug: category.slug,
});

/** { id, parentId, name, slug } de la categoría, o null si no existe o está borrada (LEFT JOIN de Nest). */
export const categorySummary = (
  byId: Map<string, Category>,
  categoryId: string,
): CategoryAncestor | null => {
  const category = byId.get(categoryId);
  return category ? toAncestor(category) : null;
};
