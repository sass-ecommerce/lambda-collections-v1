import { fromCollectionItem, toCollectionItem } from '../../src/data/collections.table';
import { fromProductItem } from '../../src/data/products.table';
import { collection, ID, P1 } from '../support/mocks';

it('ítem COLLECTION#<id> con sus productos en el mismo ítem', () => {
  const value = collection({ products: [{ productId: P1, addedAt: '2026-01-01T00:00:00.000Z' }] });
  const item = toCollectionItem(value);
  expect(item).toEqual({ ...value, sk: `COLLECTION#${ID}`, entity: 'COLLECTION' });
  expect(fromCollectionItem(item)).toEqual(value);
  expect(fromCollectionItem({ entity: 'OTRO' })).toBeNull();
});

// La copia del formato de products-write (lambda-products-v1) lee su ítem.
it('lee un ítem de products-write', () => {
  expect(
    fromProductItem({
      tenantId: 't',
      sk: `PRODUCT#${P1}`,
      entity: 'PRODUCT',
      productId: P1,
      categoryId: 'c',
      category: [],
      name: 'Polo',
      description: null,
      basePrice: 10,
      isActive: true,
      attributes: [],
      images: [],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    }),
  ).toEqual({
    tenantId: 't',
    productId: P1,
    categoryId: 'c',
    name: 'Polo',
    description: null,
    basePrice: 10,
    isActive: true,
    images: [],
    createdAt: '2026-01-01T00:00:00.000Z',
  });
});
