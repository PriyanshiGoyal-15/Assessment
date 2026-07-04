'use client';

import React, { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../store';
import {
  fetchTasksThunk,
  selectFilteredSortedTasks,
  setSelectedTaskId,
  setPage,
  setPageSize,
  setSearchQuery,
  setStatusFilter,
  setTypeFilter,
  setSort,
  taskAssignedEvent,
  selectSelectedTask,
  selectStatusMetrics,
} from '../store/tasksSlice';
import { useTaskFeed } from '../hooks/useTaskFeed';
import { TaskSummary } from './TaskSummary';
import { TaskTicker } from '../../buggy/TaskTicker';
import { Task, TaskStatus, TaskType } from '../types/task';
import {
  Image as ImageIcon,
  Mic,
  FileText,
  HelpCircle,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  User,
  Briefcase,
  AlertCircle,
  Database,
  Wifi,
  WifiOff,
  UserCheck,
  RotateCcw,
  PlusCircle,
} from 'lucide-react';

export function Dashboard() {
  const dispatch = useAppDispatch();
  
  // Get data from Redux state
  const tasks = useAppSelector(selectFilteredSortedTasks);
  const selectedTask = useAppSelector(selectSelectedTask);
  const {
    currentPage,
    pageSize,
    total,
    loading,
    error,
    cacheStatus,
    selectedTaskId,
    searchQuery,
    statusFilter,
    typeFilter,
    sortBy,
    sortOrder,
  } = useAppSelector((state) => state.tasks);

  // Active task feed subscription
  const { connected: wsConnected } = useTaskFeed();

  // Optimistic update state to track simulated loading
  const [assigningId, setAssigningId] = useState<string | null>(null);

  // Fetch tasks on pagination/filtering changes
  useEffect(() => {
    dispatch(fetchTasksThunk({ page: currentPage, pageSize }));
  }, [dispatch, currentPage, pageSize]);

  // Derived metrics for tasks (Bonus: simple chart)
  const metrics = useAppSelector(selectStatusMetrics);

  const totalLoaded = Object.keys(useAppSelector((state) => state.tasks.entities)).length;

  // Handle optimistic assignment
  const handleAssignToMe = async (task: Task) => {
    const originalAssignee = task.assignee;
    setAssigningId(task.id);

    // 1. Dispatch optimistic action to state
    dispatch(taskAssignedEvent({
      id: task.id,
      assignee: { id: 'u1', name: 'Asha' },
    }));

    try {
      // 2. Simulate server call with 30% failure rate
      await new Promise((resolve, reject) => {
        setTimeout(() => {
          if (Math.random() < 0.3) {
            reject(new Error('Network Error: Failed to save assignment.'));
          } else {
            resolve(true);
          }
        }, 800);
      });
      // Success - no action needed, state is already updated
    } catch (err: unknown) {
      // 3. Rollback on failure
      dispatch(taskAssignedEvent({
        id: task.id,
        assignee: originalAssignee,
      }));
      const msg = err instanceof Error ? err.message : 'Failed to assign task';
      alert(`[Optimistic Rollback] ${msg} Reverted assignment.`);
    } finally {
      setAssigningId(null);
    }
  };

  // UI Helper for Task Type Icons
  const getTypeIcon = (type: TaskType) => {
    switch (type) {
      case 'image':
        return <ImageIcon className="w-4 h-4 text-sky-500" />;
      case 'audio':
        return <Mic className="w-4 h-4 text-emerald-500" />;
      case 'text':
        return <FileText className="w-4 h-4 text-indigo-500" />;
      default:
        return <HelpCircle className="w-4 h-4 text-slate-400" />;
    }
  };

  // UI Helper for Status Badges
  const getStatusBadge = (status: TaskStatus) => {
    switch (status) {
      case TaskStatus.Todo:
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            Todo
          </span>
        );
      case TaskStatus.InProgress:
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-100 dark:bg-blue-950/30 dark:text-blue-400 dark:border-blue-900/30">
            In Progress
          </span>
        );
      case TaskStatus.Done:
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900/30">
            Done
          </span>
        );
      case TaskStatus.Qa:
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-purple-50 text-purple-700 border border-purple-100 dark:bg-purple-950/30 dark:text-purple-400 dark:border-purple-900/30">
            QA Pending
          </span>
        );
      case TaskStatus.Blocked:
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-100 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-900/30">
            Blocked
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-50 text-slate-500 border border-slate-200">
            Unknown 
          </span>
        );
    }
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="min-h-screen bg-slate-55 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans antialiased">
      {/* Header bar */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 py-4 px-6 sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-500 to-purple-600 bg-clip-text text-transparent">
              Annotation Activity Console
            </h1>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              Internal task activity, real-time WebSocket ingestion, and streamed AI copilot summaries.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Live Connection Badges */}
            <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
              wsConnected
                ? 'bg-emerald-50 border-emerald-100 text-emerald-700 dark:bg-emerald-950/20 dark:border-emerald-900/30 dark:text-emerald-450'
                : 'bg-rose-50 border-rose-100 text-rose-700 dark:bg-rose-950/20 dark:border-rose-900/30 dark:text-rose-450'
            }`}>
              {wsConnected ? <Wifi className="w-3.5 h-3.5 text-emerald-500 animate-pulse" /> : <WifiOff className="w-3.5 h-3.5 text-rose-500" />}
              {wsConnected ? 'Live Connection: Connected' : 'Live Connection: Disconnected'}
            </div>

            <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
              cacheStatus === 'fresh'
                ? 'bg-indigo-50 border-indigo-100 text-indigo-700 dark:bg-indigo-950/20 dark:border-indigo-900/30 dark:text-indigo-400'
                : cacheStatus === 'stale'
                ? 'bg-amber-50 border-amber-100 text-amber-700 dark:bg-amber-950/20 dark:border-amber-900/30 dark:text-amber-400'
                : 'bg-slate-100 border-slate-200 text-slate-650'
            }`}>
              <Database className="w-3.5 h-3.5" />
              {cacheStatus === 'fresh' ? 'Cache: Up to date' : cacheStatus === 'stale' ? 'Cache: Stale (revalidating...)' : 'Cache: None'}
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column - List, Filters, Metrics */}
        <div className="lg:col-span-2 flex flex-col gap-6 h-full overflow-y-auto">
          
          {/* Section: Metrics Panel */}
          <section className="bg-white dark:bg-slate-900 border border-slate-250 dark:border-slate-800 rounded-xl p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">
              Status Metrics (Total Loaded: {totalLoaded})
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
              {Object.entries(metrics).map(([status, count]) => {
                const colors: Record<string, string> = {
                  todo: 'bg-slate-400',
                  in_progress: 'bg-blue-500',
                  done: 'bg-emerald-500',
                  qa: 'bg-purple-500',
                  blocked: 'bg-rose-500',
                };
                const percentage = totalLoaded > 0 ? (count / totalLoaded) * 100 : 0;
                return (
                  <div key={status} className="bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-100 dark:border-slate-850">
                    <span className="text-xs text-slate-400 capitalize block mb-1">
                      {status.replace('_', ' ')}
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className="text-xl font-bold">{count}</span>
                    </div>
                    <div className="w-full bg-slate-200 dark:bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
                      <div className={`h-full ${colors[status]} rounded-full`} style={{ width: `${percentage}%` }}></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section: Controls & Filters */}
          <section className="bg-white dark:bg-slate-900 border border-slate-250 dark:border-slate-800 rounded-xl p-5 shadow-sm flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row gap-3">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search task title, ID or assignee..."
                  className="w-full pl-10 pr-4 py-2 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                  value={searchQuery}
                  onChange={(e) => dispatch(setSearchQuery(e.target.value))}
                />
              </div>

              {/* Type Filter */}
              <div className="w-full sm:w-40">
                <select
                  className="w-full py-2 px-3 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-slate-650"
                  value={typeFilter}
                  onChange={(e) => dispatch(setTypeFilter(e.target.value))}
                >
                  <option value="all">All Types</option>
                  <option value="image">Image</option>
                  <option value="audio">Audio</option>
                  <option value="text">Text</option>
                  <option value="unknown">Unknown</option>
                </select>
              </div>

              {/* Status Filter */}
              <div className="w-full sm:w-40">
                <select
                  className="w-full py-2 px-3 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-slate-650"
                  value={statusFilter}
                  onChange={(e) => dispatch(setStatusFilter(e.target.value))}
                >
                  <option value="all">All Statuses</option>
                  <option value="todo">Todo</option>
                  <option value="in_progress">In Progress</option>
                  <option value="done">Done</option>
                  <option value="qa">QA Pending</option>
                  <option value="blocked">Blocked</option>
                </select>
              </div>
            </div>

            {/* Sorting & Active indicators */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-850 pt-3 text-xs">
              <div className="flex items-center gap-2 text-slate-400">
                <Filter className="w-3.5 h-3.5" />
                <span>Active Sort:</span>
                <button
                  onClick={() => dispatch(setSort({ sortBy: 'updatedAt' }))}
                  className={`font-semibold border-b border-dashed hover:text-indigo-650 ${
                    sortBy === 'updatedAt' ? 'text-indigo-600 border-indigo-600' : 'border-transparent text-slate-500'
                  }`}
                >
                  Updated Time {sortBy === 'updatedAt' && (sortOrder === 'asc' ? '↑' : '↓')}
                </button>
                <span className="text-slate-300">|</span>
                <button
                  onClick={() => dispatch(setSort({ sortBy: 'annotationCount' }))}
                  className={`font-semibold border-b border-dashed hover:text-indigo-650 ${
                    sortBy === 'annotationCount' ? 'text-indigo-600 border-indigo-600' : 'border-transparent text-slate-500'
                  }`}
                >
                  Annotation Count {sortBy === 'annotationCount' && (sortOrder === 'asc' ? '↑' : '↓')}
                </button>
              </div>

              {(searchQuery || statusFilter !== 'all' || typeFilter !== 'all') && (
                <button
                  onClick={() => {
                    dispatch(setSearchQuery(''));
                    dispatch(setStatusFilter('all'));
                    dispatch(setTypeFilter('all'));
                  }}
                  className="text-indigo-500 hover:text-indigo-600 font-semibold"
                >
                  Clear Filters
                </button>
              )}
            </div>
          </section>

          {/* Section: Tasks List Table */}
          <section className="bg-white dark:bg-slate-900 border border-slate-250 dark:border-slate-800 rounded-xl shadow-sm flex-1 flex flex-col overflow-hidden min-h-[400px]">
            {loading && tasks.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-12 gap-3">
                <RotateCcw className="w-8 h-8 text-slate-400 animate-spin" />
                <p className="text-sm text-slate-500 dark:text-slate-400">Fetching tasks from the server...</p>
              </div>
            ) : error ? (
              <div className="flex-1 flex flex-col items-center justify-center p-12 text-center max-w-md mx-auto gap-4">
                <div className="p-3 bg-red-50 dark:bg-red-950/20 text-red-650 rounded-full">
                  <AlertCircle className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">Failed to load tasks</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{error}</p>
                </div>
                <button
                  onClick={() => dispatch(fetchTasksThunk({ page: currentPage, pageSize }))}
                  className="px-4 py-1.5 text-xs font-semibold bg-indigo-650 hover:bg-indigo-600 text-white rounded-lg transition-all"
                >
                  Retry Connection
                </button>
              </div>
            ) : tasks.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-12 text-center max-w-sm mx-auto gap-3">
                <Search className="w-8 h-8 text-slate-350" />
                <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">No matching tasks found</h3>
                <p className="text-xs text-slate-400 dark:text-slate-500">
                  Try refining your filters or clearing search strings to show active tasks.
                </p>
              </div>
            ) : (
              <div className="flex-1 overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-950 text-slate-550 border-b border-slate-200 dark:border-slate-850 text-xs uppercase font-semibold">
                      <th className="py-3 px-4">Task Info</th>
                      <th className="py-3 px-4">Type</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Assignee</th>
                      <th className="py-3 px-4 text-center">Annotations</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-850 text-sm">
                    {tasks.map((task) => {
                      const isSelected = selectedTaskId === task.id;
                      return (
                        <tr
                          key={task.id}
                          onClick={() => dispatch(setSelectedTaskId(task.id))}
                          className={`cursor-pointer transition-colors hover:bg-slate-50/50 dark:hover:bg-slate-850/30 ${
                            isSelected ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''
                          }`}
                        >
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-850 dark:text-slate-200">{task.title}</div>
                            <div className="text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-0.5">{task.id}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5 text-xs text-slate-650 capitalize">
                              {getTypeIcon(task.type)}
                              {task.type}
                            </div>
                          </td>
                          <td className="py-3 px-4">{getStatusBadge(task.status)}</td>
                          <td className="py-3 px-4">
                            <span className="text-xs flex items-center gap-1 text-slate-650">
                              <User className="w-3 h-3 text-slate-400" />
                              {task.assignee ? task.assignee.name : 'Unassigned'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center font-mono font-bold text-slate-600 dark:text-slate-350">
                            {task.annotationCount}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Table Footer - Pagination */}
            <div className="bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-850 py-3.5 px-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
              <div className="flex items-center gap-2">
                <span>Page Size:</span>
                <select
                  className="border border-slate-250 bg-white dark:border-slate-800 dark:bg-slate-900 rounded px-1.5 py-0.5"
                  value={pageSize}
                  onChange={(e) => dispatch(setPageSize(Number(e.target.value)))}
                >
                  <option value={20}>20 items</option>
                  <option value={50}>50 items</option>
                  <option value={100}>100 items</option>
                </select>
                <span>• Showing {tasks.length} of {total} total tasks</span>
              </div>

              <div className="flex items-center gap-3">
                <button
                  disabled={currentPage <= 1}
                  onClick={() => dispatch(setPage(currentPage - 1))}
                  className="px-2 py-1 bg-white border border-slate-250 rounded hover:bg-slate-100 disabled:opacity-50 disabled:hover:bg-white dark:bg-slate-900 dark:border-slate-800 dark:hover:bg-slate-800 transition-colors flex items-center"
                >
                  <ChevronLeft className="w-4 h-4" /> Previous
                </button>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Page {currentPage} of {totalPages || 1}
                </span>
                <button
                  disabled={currentPage >= totalPages}
                  onClick={() => dispatch(setPage(currentPage + 1))}
                  className="px-2 py-1 bg-white border border-slate-250 rounded hover:bg-slate-100 disabled:opacity-50 disabled:hover:bg-white dark:bg-slate-900 dark:border-slate-800 dark:hover:bg-slate-800 transition-colors flex items-center"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>

          {/* Bug Hunt fixed component integrated */}
          <TaskTicker apiBase="http://localhost:4000" />
        </div>

        {/* Right Column - Task Details & SSE Stream Summary */}
        <div className="lg:col-span-1 overflow-y-auto">
          {selectedTask ? (
            <div className="flex flex-col gap-6 sticky top-24">
              
              {/* Task Core Details Card */}
              <section className="bg-white dark:bg-slate-900 border border-slate-250 dark:border-slate-800 rounded-xl p-5 shadow-sm">
                <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3">
                  Task Detail Specifications
                </h3>
                <div className="space-y-4">
                  <div>
                    <h2 className="text-xl font-extrabold text-slate-850 dark:text-white leading-tight">
                      {selectedTask.title}
                    </h2>
                    <span className="text-xs font-mono text-indigo-650 bg-indigo-50 dark:bg-indigo-950/20 dark:text-indigo-400 px-2 py-0.5 rounded mt-1.5 inline-block">
                      ID: {selectedTask.id}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3.5 py-3 border-y border-slate-100 dark:border-slate-850 text-xs">
                    <div>
                      <span className="text-slate-400 block mb-0.5">Task Category</span>
                      <div className="flex items-center gap-1.5 font-semibold capitalize text-slate-800 dark:text-slate-200">
                        {getTypeIcon(selectedTask.type)}
                        {selectedTask.type}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-400 block mb-0.5">Status Check</span>
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {selectedTask.status.replace('_', ' ')}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-400 block mb-0.5">Annotator In Charge</span>
                      <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                        <User className="w-3.5 h-3.5 text-slate-450" />
                        {selectedTask.assignee ? selectedTask.assignee.name : 'Unassigned'}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-400 block mb-0.5">Total Annotations</span>
                      <div className="font-mono font-bold text-slate-800 dark:text-slate-200">
                        {selectedTask.annotationCount} counts
                      </div>
                    </div>
                  </div>

                  {/* Optimistic update action */}
                  <div className="flex gap-2">
                    <button
                      disabled={assigningId !== null || selectedTask.assignee?.id === 'u1'}
                      onClick={() => handleAssignToMe(selectedTask)}
                      className={`flex-1 py-2 px-4 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                        selectedTask.assignee?.id === 'u1'
                          ? 'bg-slate-100 border border-slate-250 text-slate-450 dark:bg-slate-800 dark:border-slate-700 cursor-not-allowed'
                          : 'bg-indigo-600 text-white hover:bg-indigo-500 active:scale-95 shadow-sm shadow-indigo-150'
                      }`}
                    >
                      {assigningId === selectedTask.id ? (
                        <>
                          <RotateCcw className="w-3.5 h-3.5 animate-spin" /> Saving...
                        </>
                      ) : selectedTask.assignee?.id === 'u1' ? (
                        <>
                          <UserCheck className="w-3.5 h-3.5" /> Assigned to Me
                        </>
                      ) : (
                        <>
                          <PlusCircle className="w-3.5 h-3.5" /> Assign to Me
                        </>
                      )}
                    </button>

                    <button
                      onClick={() => dispatch(setSelectedTaskId(null))}
                      className="py-2 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold rounded-lg transition-colors border border-transparent dark:border-slate-750"
                    >
                      Close
                    </button>
                  </div>
                </div>

                {/* Meta properties details */}
                {Object.keys(selectedTask.meta).length > 0 && (
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-850">
                    <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 block mb-2">
                      Meta Parameters
                    </span>
                    <div className="grid grid-cols-2 gap-2 bg-slate-50 dark:bg-slate-950 p-2.5 rounded-lg border border-slate-100 dark:border-slate-850 font-mono text-[10px]">
                      {Object.entries(selectedTask.meta).map(([key, val]) => (
                        <div key={key} className="truncate">
                          <span className="text-slate-400 block">{key}:</span>
                          <span className="font-semibold text-slate-700 dark:text-slate-300">{String(val)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {/* Streaming Summary Component */}
              <TaskSummary taskId={selectedTask.id} />
            </div>
          ) : (
            <div className="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 border-dashed rounded-xl p-8 text-center text-slate-400 flex flex-col items-center justify-center py-20 gap-3">
              <Briefcase className="w-12 h-12 text-slate-300 dark:text-slate-700" />
              <h3 className="text-sm font-bold text-slate-700 dark:text-slate-350">No selection active</h3>
              <p className="text-xs text-slate-400 dark:text-slate-500 max-w-[200px] mx-auto leading-relaxed">
                Click on any task row in the dashboard list to inspect core properties, update assignees, and trigger SSE summaries.
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
