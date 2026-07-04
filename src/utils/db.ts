import localforage from 'localforage';
import { Task } from '../types/task';

// Configure localforage db
localforage.config({
  name: 'AnnotationActivityConsole',
  storeName: 'tasks_cache',
});

const CACHE_KEY = 'cached_tasks_list';

/**
 * Retrieve normalized tasks from the IndexedDB cache.
 */
export async function getCachedTasks(): Promise<Task[] | null> {
  try {
    return await localforage.getItem<Task[]>(CACHE_KEY);
  } catch (err) {
    console.error('Failed to retrieve tasks cache from IndexedDB:', err);
    return null;
  }
}

/**
 * Persistently save normalized tasks to the IndexedDB cache.
 * Runs asynchronously without blocking the main thread.
 */
export async function setCachedTasks(tasks: Task[]): Promise<void> {
  try {
    await localforage.setItem(CACHE_KEY, tasks);
  } catch (err) {
    console.error('Failed to persist tasks cache to IndexedDB:', err);
  }
}

/**
 * Retrieve cached summary for a specific task.
 */
export async function getCachedSummary(taskId: string): Promise<string | null> {
  try {
    return await localforage.getItem<string>(`summary_${taskId}`);
  } catch {
    return null;
  }
}

/**
 * Save summary for a specific task.
 */
export async function setCachedSummary(taskId: string, summary: string): Promise<void> {
  try {
    await localforage.setItem(`summary_${taskId}`, summary);
  } catch (err) {
    console.error('Failed to persist summary cache to IndexedDB:', err);
  }
}
