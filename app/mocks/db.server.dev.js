// Proxy-based Prisma client mock — returns safe empty defaults for all models
const methodMock = {
  findMany:   async ()          => [],
  findFirst:  async ()          => null,
  findUnique: async ()          => null,
  create:     async ({ data })  => ({ id: 'mock-id', ...data, createdAt: new Date(), updatedAt: new Date() }),
  update:     async ({ data })  => ({ id: 'mock-id', ...data, updatedAt: new Date() }),
  upsert:     async ({ create: c }) => ({ id: 'mock-id', ...c, createdAt: new Date(), updatedAt: new Date() }),
  delete:     async ()          => null,
  deleteMany: async ()          => ({ count: 0 }),
  count:      async ()          => 0,
  aggregate:  async ()          => ({}),
  groupBy:    async ()          => [],
};

const modelProxy = new Proxy({}, {
  get: (_, prop) => methodMock[prop] ?? (async () => null),
});

const prisma = new Proxy({}, {
  get: (_, prop) => {
    if (prop === '$connect' || prop === '$disconnect') return async () => {};
    if (prop === '$transaction') return async (fn) => (typeof fn === 'function' ? fn(prisma) : Promise.all(fn));
    if (prop === '$queryRaw' || prop === '$executeRaw') return async () => [];
    return modelProxy;
  },
});

export default prisma;
