import { DynamoStoreCollectionsReader } from '../../src/data/store-collections.reader';

// Ítem tal como lo guarda event-rule-collections: el mismo de
// test/contract/read-items.ts en lambda-event-rule-v1. Si cambia allá, cambia aquí.
const stored = {
  tenantId: 't1',
  collectionId: 'x1',
  name: 'Verano',
  coverImageKey: 't1/collections/x1/portada.jpg',
  coverImageUrl: 'https://cdn.test/t1/collections/x1/portada.jpg',
  productIds: ['p2', 'p1'],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  sourceUpdatedAt: '2026-01-02T00:00:00.000Z',
};

const visible = {
  collectionId: 'x1',
  name: 'Verano',
  coverImageUrl: 'https://cdn.test/t1/collections/x1/portada.jpg',
  productIds: ['p2', 'p1'],
  createdAt: '2026-01-01T00:00:00.000Z',
};

const row = (n: number, overrides: object = {}) => ({
  ...stored,
  collectionId: `id${n}`,
  ...overrides,
});

const send = jest.fn();
const reader = new DynamoStoreCollectionsReader({ send }, () => 'tbl');
const queries = () => send.mock.calls.map(([command]) => command.input);

beforeEach(() => send.mockReset());

describe('findById', () => {
  it('entrega solo los campos públicos', async () => {
    send.mockResolvedValue({ Item: stored });

    expect(await reader.findById('t1', 'x1')).toEqual(visible);
    expect(queries()[0]).toEqual({ TableName: 'tbl', Key: { tenantId: 't1', collectionId: 'x1' } });
  });

  it.each([
    ['inexistente', undefined],
    ['borrada', { ...stored, deletedAt: '2026-02-01T00:00:00.000Z' }],
  ])('%s → null', async (_, item) => {
    send.mockResolvedValue({ Item: item });
    expect(await reader.findById('t1', 'x1')).toBeNull();
  });
});

describe('listPage', () => {
  it('pide uno más que el límite; si sobra, hay otra página', async () => {
    send.mockResolvedValue({ Items: [row(1), row(2), row(3)] });

    const page = await reader.listPage('t1', 2);

    expect(page.items.map((item) => item.collectionId)).toEqual(['id1', 'id2']);
    expect(page.lastId).toBe('id2');
    expect(queries()[0]).toMatchObject({
      TableName: 'tbl',
      KeyConditionExpression: 'tenantId = :tenantId',
      FilterExpression: 'attribute_not_exists(deletedAt)',
      ExpressionAttributeValues: { ':tenantId': 't1' },
      Limit: 3,
    });
  });

  it('con justo el límite no anuncia otra página, aunque DynamoDB deje la consulta abierta', async () => {
    send
      .mockResolvedValueOnce({ Items: [row(1), row(2)], LastEvaluatedKey: { collectionId: 'id2' } })
      .mockResolvedValueOnce({ Items: [] });

    const page = await reader.listPage('t1', 2);

    expect(page.items).toHaveLength(2);
    expect(page.lastId).toBeNull();
    expect(queries()[1].ExclusiveStartKey).toEqual({ collectionId: 'id2' });
  });

  it('sigue leyendo si el filtro dejó la página corta', async () => {
    send
      .mockResolvedValueOnce({ Items: [], LastEvaluatedKey: { collectionId: 'id9' } })
      .mockResolvedValueOnce({ Items: [row(10)] });

    expect((await reader.listPage('t1', 2)).items).toHaveLength(1);
  });

  it('continúa después del id recibido, siempre en la misma tienda', async () => {
    send.mockResolvedValue({ Items: [] });
    await reader.listPage('t1', 2, 'id2');
    expect(queries()[0].ExclusiveStartKey).toEqual({ tenantId: 't1', collectionId: 'id2' });
  });

  it('la lista trae productCount en lugar de productIds', async () => {
    send.mockResolvedValue({ Items: [stored] });
    const { productIds, ...collection } = visible;
    expect((await reader.listPage('t1', 2)).items).toEqual([
      { ...collection, productCount: productIds.length },
    ]);
  });
});
