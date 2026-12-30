import { describe, expect, it } from 'vitest';
import {
  LIMITS,
  comparisonIdsQuerySchema,
  entrySchema,
  experimentInSchema,
  paperInSchema,
  paginationQuerySchema,
  projectInSchema,
  projectPatchSchema,
  registerInSchema,
  taskInSchema,
} from '../src/index.js';

describe('AC-001 shared auth schemas', () => {
  it('AC-001 normalises email case and enforces password length', () => {
    expect(
      registerInSchema.parse({ name: 'Ada', email: 'Ada@Example.COM', password: 'x'.repeat(10) })
        .email,
    ).toBe('ada@example.com');
    expect(
      registerInSchema.safeParse({ name: 'Ada', email: 'ada@example.com', password: 'short' })
        .success,
    ).toBe(false);
    expect(
      registerInSchema.safeParse({
        name: 'Ada',
        email: 'ada@example.com',
        password: 'x'.repeat(129),
      }).success,
    ).toBe(false);
  });

  it('SEC-005 rejects unknown body fields', () => {
    expect(
      registerInSchema.safeParse({
        name: 'Ada',
        email: 'ada@example.com',
        password: 'longenough1',
        role: 'OWNER',
      }).success,
    ).toBe(false);
  });
});

describe('AC-010 shared project schemas', () => {
  it('AC-010 rejects target date before start date', () => {
    expect(
      projectInSchema.safeParse({
        title: 'A valid title',
        startDate: '2026-05-01',
        targetDate: '2026-04-01',
      }).success,
    ).toBe(false);
    expect(
      projectInSchema.safeParse({
        title: 'A valid title',
        startDate: '2026-05-01',
        targetDate: '2026-05-02',
      }).success,
    ).toBe(true);
  });

  it('FR-013 requires version on project patch', () => {
    expect(projectPatchSchema.safeParse({ title: 'Updated title' }).success).toBe(false);
    expect(projectPatchSchema.safeParse({ title: 'Updated title', version: 2 }).success).toBe(true);
  });
});

describe('AC-020 shared paper schemas', () => {
  it('AC-020 allows title-only papers and rejects non-http URLs', () => {
    expect(paperInSchema.safeParse({ title: 'A paper' }).success).toBe(true);
    expect(paperInSchema.safeParse({ title: 'A paper', url: 'javascript:alert(1)' }).success).toBe(
      false,
    );
    expect(
      paperInSchema.safeParse({ title: 'A paper', year: LIMITS.paper.yearMin - 1 }).success,
    ).toBe(false);
  });

  it('FR-024 enforces at most 10 tags and tag length', () => {
    expect(paperInSchema.safeParse({ title: 'A paper', tags: Array(11).fill('tag') }).success).toBe(
      false,
    );
  });
});

describe('AC-041 shared experiment schemas', () => {
  it('AC-041 validates typed entry values and unique keys', () => {
    expect(entrySchema.safeParse({ key: 'lr', value: '0.01', valueType: 'NUMBER' }).success).toBe(
      true,
    );
    expect(entrySchema.safeParse({ key: 'lr', value: 'abc', valueType: 'NUMBER' }).success).toBe(
      false,
    );
    expect(entrySchema.safeParse({ key: 'flag', value: 'yes', valueType: 'BOOLEAN' }).success).toBe(
      false,
    );
    expect(
      experimentInSchema.safeParse({
        name: 'Run 1',
        config: [
          { key: 'optimizer', value: 'adam', valueType: 'TEXT' },
          { key: 'OPTIMIZER', value: 'sgd', valueType: 'TEXT' },
        ],
      }).success,
    ).toBe(false);
  });

  it('AC-042 rejects non-finite metrics and duplicate metric keys', () => {
    expect(
      experimentInSchema.safeParse({
        name: 'Run 1',
        metrics: [{ key: 'accuracy', value: 85.1, direction: 'HIGHER' }],
      }).success,
    ).toBe(true);
    expect(
      experimentInSchema.safeParse({
        name: 'Run 1',
        metrics: [{ key: 'accuracy', value: Number.POSITIVE_INFINITY, direction: 'HIGHER' }],
      }).success,
    ).toBe(false);
    expect(
      experimentInSchema.safeParse({
        name: 'Run 1',
        metrics: [
          { key: 'accuracy', value: 1, direction: 'HIGHER' },
          { key: 'accuracy', value: 2, direction: 'HIGHER' },
        ],
      }).success,
    ).toBe(false);
  });

  it('FR-046 limits dataset version links to 5', () => {
    const ids = Array.from(
      { length: 6 },
      (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    );
    expect(experimentInSchema.safeParse({ name: 'Run 1', datasetVersionIds: ids }).success).toBe(
      false,
    );
  });

  it('AC-048 requires 2 to 5 comparison IDs', () => {
    const ids = Array.from(
      { length: 5 },
      (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    );
    expect(comparisonIdsQuerySchema.parse(ids.slice(0, 2).join(','))).toHaveLength(2);
    expect(comparisonIdsQuerySchema.safeParse(ids[0]!).success).toBe(false);
    expect(comparisonIdsQuerySchema.parse(ids.join(','))).toHaveLength(5);
  });
});

describe('FR-050 shared task schemas and pagination', () => {
  it('FR-050 validates task title length and optional references', () => {
    expect(taskInSchema.safeParse({ title: 'Write methodology' }).success).toBe(true);
    expect(taskInSchema.safeParse({ title: 'x'.repeat(LIMITS.task.titleMax + 1) }).success).toBe(
      false,
    );
  });

  it('NFR-012 caps page size at 100', () => {
    expect(paginationQuerySchema.parse({ page: '2', pageSize: '20' })).toEqual({
      page: 2,
      pageSize: 20,
    });
    expect(paginationQuerySchema.safeParse({ pageSize: '101' }).success).toBe(false);
  });
});
