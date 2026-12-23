/**
 * Categoría tal como la guarda lambda-categories-v1 en
 * ctv-tbl-categories-write-<env>. Este repo solo la lee (la categoría de cada
 * producto en GET /collections/{id}/products).
 */
export interface Category {
  tenantId: string;
  categoryId: string;
  /** null en las categorías BASE. */
  parentId: string | null;
  name: string;
  slug: string;
  /** Borrado lógico: solo existe en las categorías borradas. */
  deletedAt?: string;
}

/** { id, parentId, name, slug } de la categoría en las respuestas (como Nest). */
export interface CategoryAncestor {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
}
