/** Reglas de arquitectura (docs/04-arquitectura). Se ejecutan en CI con `npm run check:boundaries`. */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Sin dependencias circulares.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'modules-only-via-index',
      severity: 'error',
      comment: 'Un módulo solo puede importar de otro a través de su index.ts.',
      from: { path: '^src/modules/([^/]+)/' },
      to: {
        path: '^src/modules/([^/]+)/',
        pathNot: ['^src/modules/$1/', '^src/modules/[^/]+/index\\.ts$'],
      },
    },
    {
      name: 'domain-no-frameworks',
      severity: 'error',
      comment: 'El dominio no depende de frameworks ni de infraestructura.',
      from: { path: '^src/modules/[^/]+/domain/' },
      to: { path: '^node_modules/(express|pg|zod|socket\\.io|ioredis|pino)(/|$)' },
    },
    {
      name: 'domain-isolated',
      severity: 'error',
      comment: 'El dominio no importa application, infrastructure, presentation ni shared/database.',
      from: { path: '^src/modules/[^/]+/domain/' },
      to: {
        path: [
          '^src/modules/[^/]+/(application|infrastructure|presentation)/',
          '^src/shared/(database|http|middlewares)/',
          '^src/config/',
        ],
      },
    },
    {
      name: 'application-no-outer-layers',
      severity: 'error',
      comment: 'Application no importa infrastructure ni presentation.',
      from: { path: '^src/modules/[^/]+/application/' },
      to: { path: '^src/modules/[^/]+/(infrastructure|presentation)/' },
    },
    {
      name: 'shared-no-modules',
      severity: 'error',
      comment: 'shared no depende de ningún módulo.',
      from: { path: '^src/shared/' },
      to: { path: '^src/modules/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsConfig: { fileName: 'tsconfig.json' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
    },
  },
};
