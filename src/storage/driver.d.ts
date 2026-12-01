import type { StorageDriver } from './types';

// Resolved by the bundler to driver.native.ts or driver.web.ts.
export function createDriver(): StorageDriver;
