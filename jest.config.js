process.env.TZ = 'Europe/Berlin';

// Lit ships ESM only. Jest runs CommonJS here, so the Lit packages are let through
// transformIgnorePatterns and compiled to CommonJS by ts-jest like the sources.
const litPackages = ['lit', '@lit', 'lit-html', 'lit-element', '@lit-labs'].join('|');

/** @type {import('jest').Config} */
export default {
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/test'],
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.json' }],
    '^.+\\.js$': ['ts-jest', { tsconfig: { allowJs: true, checkJs: false } }],
  },
  transformIgnorePatterns: [`/node_modules/(?!(${litPackages})/)`],
  // Sources import siblings as './x.js' (ESM style); Jest has to find the .ts file behind it.
  moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
  setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
  collectCoverageFrom: ['src/**/*.ts'],
  coverageThreshold: {
    global: {
      branches: 100,
      functions: 100,
      lines: 100,
      statements: 100,
    },
  },
};
