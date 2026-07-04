import { normalizeTask, normalizeStatus, normalizeTimestamp, normalizeAnnotationCount, normalizeAssignee } from './normalize';
import { TaskStatus } from '../types/task';

describe('normalizeStatus', () => {
  it('should normalize standard status values to lowercase enums', () => {
    expect(normalizeStatus('todo')).toBe(TaskStatus.Todo);
    expect(normalizeStatus('in_progress')).toBe(TaskStatus.InProgress);
    expect(normalizeStatus('done')).toBe(TaskStatus.Done);
    expect(normalizeStatus('QA')).toBe(TaskStatus.Qa);
    expect(normalizeStatus('BLOCKED')).toBe(TaskStatus.Blocked);
  });

  it('should normalize misspelled or oddly cased statuses', () => {
    expect(normalizeStatus('InProgress')).toBe(TaskStatus.InProgress);
    expect(normalizeStatus('in-progress')).toBe(TaskStatus.InProgress); // replaced '-' with '' -> inprogress -> InProgress
    expect(normalizeStatus('  done  ')).toBe(TaskStatus.Done);
    expect(normalizeStatus('Blocked')).toBe(TaskStatus.Blocked);
  });

  it('should fall back to Unknown for garbage inputs', () => {
    expect(normalizeStatus(null)).toBe(TaskStatus.Unknown);
    expect(normalizeStatus(123)).toBe(TaskStatus.Unknown);
    expect(normalizeStatus('some_random_status')).toBe(TaskStatus.Unknown);
  });
});

describe('normalizeTimestamp', () => {
  it('should preserve epoch milliseconds numbers', () => {
    const epoch = 1719600000000;
    expect(normalizeTimestamp(epoch)).toBe(epoch);
  });

  it('should parse ISO strings into epoch milliseconds', () => {
    const iso = '2026-07-04T05:37:52.000Z';
    const parsed = Date.parse(iso);
    expect(normalizeTimestamp(iso)).toBe(parsed);
  });

  it('should handle numeric string timestamps', () => {
    expect(normalizeTimestamp('1719600000000')).toBe(1719600000000);
  });

  it('should return current time as fallback for garbage timestamps', () => {
    const before = Date.now();
    const result = normalizeTimestamp('not-a-date');
    const after = Date.now();
    expect(result).toBeGreaterThanOrEqual(before);
    expect(result).toBeLessThanOrEqual(after);
  });
});

describe('normalizeAnnotationCount', () => {
  it('should parse numbers and strings', () => {
    expect(normalizeAnnotationCount(15)).toBe(15);
    expect(normalizeAnnotationCount('42')).toBe(42);
  });

  it('should return 0 for garbage', () => {
    expect(normalizeAnnotationCount('not-a-number')).toBe(0);
    expect(normalizeAnnotationCount(null)).toBe(0);
    expect(normalizeAnnotationCount(undefined)).toBe(0);
  });
});

describe('normalizeAssignee', () => {
  it('should return object if structure is valid', () => {
    expect(normalizeAssignee({ id: 'u1', name: 'Asha' })).toEqual({ id: 'u1', name: 'Asha' });
  });

  it('should stringify non-string fields or return null if empty', () => {
    expect(normalizeAssignee({ id: 123, name: 'John' })).toEqual({ id: '123', name: 'John' });
    expect(normalizeAssignee(null)).toBeNull();
    expect(normalizeAssignee(undefined)).toBeNull();
    expect(normalizeAssignee('not-an-object')).toBeNull();
  });
});

describe('normalizeTask', () => {
  it('should normalize a full raw task with image type', () => {
    const raw = {
      id: 't1',
      title: 'Test Image',
      type: 'image',
      status: 'InProgress',
      assignee: { id: 'u2', name: 'Ben' },
      annotationCount: '5',
      updatedAt: '2026-07-04T05:00:00.000Z',
      meta: { priority: 'high' }
    };

    const task = normalizeTask(raw);
    expect(task.type).toBe('image');
    expect(task.id).toBe('t1');
    expect(task.status).toBe(TaskStatus.InProgress);
    expect(task.annotationCount).toBe(5);
    expect(task.updatedAt).toBe(Date.parse('2026-07-04T05:00:00.000Z'));
    expect(task.assignee).toEqual({ id: 'u2', name: 'Ben' });
    expect(task.meta).toEqual({ priority: 'high' });
  });

  it('should handle unknown task types without dropping data', () => {
    const raw = {
      id: 't11',
      title: 'Test Video',
      type: 'video',
      status: 'done',
      annotationCount: 10,
      updatedAt: 1719600000000
    };

    const task = normalizeTask(raw);
    expect(task.type).toBe('unknown');
    if (task.type === 'unknown') {
      expect(task.originalType).toBe('video');
    } else {
      fail('Expected task type to be normalized to unknown');
    }
    expect(task.id).toBe('t11');
    expect(task.status).toBe(TaskStatus.Done);
    expect(task.annotationCount).toBe(10);
  });
});
