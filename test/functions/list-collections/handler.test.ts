import { collectionsRepo } from '../../../src/data/collections.repository';
import { productsReader } from '../../../src/data/products.reader';
import { handler } from '../../../src/functions/list-collections';
import {
  collection,
  httpEvent,
  ID,
  image,
  OTHER_ID,
  P1,
  P2,
  P3,
  parse,
  product,
  silenceConsole,
} from '../../support/mocks';

jest.mock('../../../src/data/collections.repository', () =>
  require('../../support/mocks').repositoryModule(),
);
jest.mock('../../../src/data/products.reader', () =>
  require('../../support/mocks').productsModule(),
);
jest.mock('../../../src/data/categories.reader', () =>
  require('../../support/mocks').categoriesModule(),
);

const repo = jest.mocked(collectionsRepo);
const products = jest.mocked(productsReader);

beforeEach(() => {
  jest.resetAllMocks();
  silenceConsole();
});

it('las activas, más nuevas primero, con productos activos contados y hasta 4 fotos', async () => {
  repo.listByTenant.mockResolvedValue([
    collection({
      products: [
        { productId: P1, addedAt: '2026-01-01T00:00:00.000Z' },
        { productId: P2, addedAt: '2026-01-02T00:00:00.000Z' },
        { productId: P3, addedAt: '2026-01-03T00:00:00.000Z' },
      ],
    }),
    collection({ collectionId: OTHER_ID, createdAt: '2026-02-01T00:00:00.000Z' }),
    collection({ collectionId: 'borrada', deletedAt: '2026-02-02T00:00:00.000Z' }),
  ]);
  products.listByTenant.mockResolvedValue([
    product(P1, { images: [image(0), image(1), image(2)] }),
    product(P2, {
      createdAt: '2026-01-02T00:00:00.000Z',
      images: [image(0, { id: 'p2-0', url: 'https://cdn.example.net/p2.jpg' }), image(5)],
    }),
    product(P3, { deletedAt: '2026-01-05T00:00:00.000Z', images: [image(0)] }),
  ]);

  const { status, body } = parse(await handler(httpEvent()));

  expect(status).toBe(200);
  expect(body.data.map((c: { id: string }) => c.id)).toEqual([OTHER_ID, ID]);
  const [, withProducts] = body.data;
  expect(withProducts.productsCount).toBe(2);
  expect(withProducts.previewImageUrls).toEqual([
    'https://cdn.example.net/k/0.jpg',
    'https://cdn.example.net/p2.jpg',
    'https://cdn.example.net/k/1.jpg',
    'https://cdn.example.net/k/2.jpg',
  ]);
});
