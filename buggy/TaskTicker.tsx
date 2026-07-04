import React, { useEffect, useState } from 'react';
import { normalizeTimestamp } from '../src/utils/normalize';

type Task = { id: string; title: string; updatedAt: number };

export function TaskTicker({ apiBase }: { apiBase: string }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  // (A) keep a running clock for "x seconds ago"
  // FIX: Use functional state update setTick(t => t + 1) to avoid stale closure on the `tick` variable.
  useEffect(() => {
    const id = setInterval(() => {
      setTick((t) => t + 1);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // (B) refetch whenever selection changes
  // FIX: Added guard for null selectedId, implemented AbortController to prevent race conditions,
  // normalized messy Date formats, and resolved the direct state mutation by using copy & filter.
  useEffect(() => {
    if (!selectedId) return;

    const controller = new AbortController();

    fetch(`${apiBase}/api/tasks/${selectedId}`, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error('Task not found');
        return r.json();
      })
      .then((t) => {
        // Normalize updatedAt in case it's an ISO string or messy date
        const normalizedTask: Task = {
          id: t.id,
          title: t.title,
          updatedAt: normalizeTimestamp(t.updatedAt),
        };

        setTasks((prev) => {
          // Avoid duplicates: remove previous instance of this task if it exists
          const filtered = prev.filter((x) => x.id !== normalizedTask.id);
          // Return new array reference instead of mutating state (prev.push)
          return [...filtered, normalizedTask];
        });
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          console.error('Ticker fetch error:', err);
        }
      });

    return () => controller.abort();
  }, [selectedId, apiBase]);

  // (C) newest first
  // FIX: Immutably sort tasks by copying the array first [...tasks].sort, rather than mutating state in-place.
  const sorted = [...tasks].sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 mt-4">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
        Recent Activity Ticker
      </h4>
      {sorted.length === 0 ? (
        <p className="text-xs text-slate-400">Click a task name in the list below to track its activity in real-time.</p>
      ) : (
        <ul className="space-y-1 max-h-40 overflow-y-auto pr-1">
          {sorted.map((t) => {
            const secondsAgo = Math.max(0, Math.floor((Date.now() - t.updatedAt) / 1000));
            return (
              <li
                key={t.id} // FIX: Use unique t.id as key rather than array index `i` which breaks on sorting.
                onClick={() => setSelectedId(t.id)}
                className="text-xs cursor-pointer text-indigo-600 hover:text-indigo-800 dark:text-indigo-450 dark:hover:text-indigo-300 flex justify-between items-center bg-white dark:bg-slate-950 p-1.5 rounded border border-slate-100 dark:border-slate-850 hover:shadow-sm transition-all"
              >
                <span className="font-medium truncate max-w-[150px]">{t.title}</span>
                <span className="text-[10px] text-slate-400 shrink-0 font-mono">
                  {secondsAgo}s ago
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
