import { Task, TaskStatus, RawTask } from '../types/task';

/**
 * Normalizes a status string from the messy backend into a clean TaskStatus enum.
 */
export function normalizeStatus(rawStatus: unknown): TaskStatus {
  if (typeof rawStatus !== 'string') {
    return TaskStatus.Unknown;
  }
  
  const cleaned = rawStatus.trim().toLowerCase().replace(/[^a-z_]/g, '');
  
  switch (cleaned) {
    case 'todo':
      return TaskStatus.Todo;
    case 'inprogress':
    case 'in_progress':
      return TaskStatus.InProgress;
    case 'done':
      return TaskStatus.Done;
    case 'qa':
      return TaskStatus.Qa;
    case 'blocked':
      return TaskStatus.Blocked;
    default:
      return TaskStatus.Unknown;
  }
}

/**
 * Normalizes a timestamp (which can be a number epoch ms or an ISO string) into a number epoch ms.
 */
export function normalizeTimestamp(rawTime: unknown): number {
  if (typeof rawTime === 'number') {
    // If it's a valid epoch timestamp, keep it.
    if (!isNaN(rawTime)) {
      return rawTime;
    }
  }
  
  if (typeof rawTime === 'string') {
    const parsed = Date.parse(rawTime);
    if (!isNaN(parsed)) {
      return parsed;
    }
    
    // Maybe it's a stringified number
    const num = Number(rawTime);
    if (!isNaN(num)) {
      return num;
    }
  }
  
  // Fallback to current time if invalid/missing
  return Date.now();
}

/**
 * Normalizes annotation count (which can be string or number) into a number.
 */
export function normalizeAnnotationCount(rawCount: unknown): number {
  if (typeof rawCount === 'number') {
    return isNaN(rawCount) ? 0 : rawCount;
  }
  
  if (typeof rawCount === 'string') {
    const parsed = parseInt(rawCount, 10);
    return isNaN(parsed) ? 0 : parsed;
  }
  
  return 0;
}

/**
 * Safely normalizes the assignee object.
 */
export function normalizeAssignee(rawAssignee: unknown): { id: string; name: string } | null {
  if (!rawAssignee || typeof rawAssignee !== 'object') {
    return null;
  }
  
  const obj = rawAssignee as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id : String(obj.id || '');
  const name = typeof obj.name === 'string' ? obj.name : String(obj.name || '');
  
  if (!id && !name) {
    return null;
  }
  
  return { id, name };
}

/**
 * Main entrypoint to normalize a raw task payload from the backend into a clean domain model.
 */
export function normalizeTask(raw: RawTask): Task {
  const id = typeof raw.id === 'string' ? raw.id : String(raw.id || '');
  const title = typeof raw.title === 'string' ? raw.title : `Task ${id || 'Unknown'}`;
  
  // Normalize fields
  const normalizedStatus = normalizeStatus(raw.status);
  const normalizedUpdatedAt = normalizeTimestamp(raw.updatedAt);
  const normalizedCount = normalizeAnnotationCount(raw.annotationCount);
  const normalizedAssignee = normalizeAssignee(raw.assignee);
  
  const meta = raw.meta && typeof raw.meta === 'object' ? { ...raw.meta } : {};
  
  const base = {
    id,
    title,
    status: normalizedStatus,
    rawStatus: typeof raw.status === 'string' ? raw.status : String(raw.status || ''),
    assignee: normalizedAssignee,
    annotationCount: normalizedCount,
    rawAnnotationCount: typeof raw.annotationCount === 'string' || typeof raw.annotationCount === 'number' ? raw.annotationCount : String(raw.annotationCount ?? ''),
    updatedAt: normalizedUpdatedAt,
    rawUpdatedAt: typeof raw.updatedAt === 'string' || typeof raw.updatedAt === 'number' ? raw.updatedAt : String(raw.updatedAt ?? ''),
    meta,
  };

  const rawType = typeof raw.type === 'string' ? raw.type.trim().toLowerCase() : '';
  
  if (rawType === 'image') {
    return {
      ...base,
      type: 'image',
    };
  } else if (rawType === 'audio') {
    return {
      ...base,
      type: 'audio',
    };
  } else if (rawType === 'text') {
    return {
      ...base,
      type: 'text',
    };
  } else {
    // Record original type so no data is lost
    return {
      ...base,
      type: 'unknown',
      originalType: typeof raw.type === 'string' ? raw.type : String(raw.type || 'unknown'),
    };
  }
}
