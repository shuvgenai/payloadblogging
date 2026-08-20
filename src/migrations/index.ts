import * as migration_20260820_000745_initial from './20260820_000745_initial';

export const migrations = [
  {
    up: migration_20260820_000745_initial.up,
    down: migration_20260820_000745_initial.down,
    name: '20260820_000745_initial'
  },
];
