import React, { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import { getCachedSummary, setCachedSummary } from '../utils/db';
import { AlertCircle, RefreshCw, CheckCircle, Database } from 'lucide-react';

interface TaskSummaryProps {
  taskId: string;
}

export function TaskSummary({ taskId }: TaskSummaryProps) {
  const [summary, setSummary] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isCached, setIsCached] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let isMounted = true;
    let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;

    // Reset state for new task
    setSummary('');
    setLoading(true);
    setStreaming(false);
    setError(null);
    setIsCached(false);

    const loadAndStream = async () => {
      // 1. Check IndexedDB cache first
      try {
        const cached = await getCachedSummary(taskId);
        if (cached && isMounted) {
          setSummary(cached);
          setIsCached(true);
          setLoading(false);
        }
      } catch (err) {
        console.error('Failed to load cached summary:', err);
      }

      // 2. Fetch from SSE streaming endpoint
      try {
        const response = await fetch(`http://localhost:4000/api/tasks/${taskId}/summary`, {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`Failed to fetch summary: ${response.status} ${response.statusText}`);
        }

        if (!response.body) {
          throw new Error('Response body is not readable.');
        }

        if (!isMounted) return;
        setLoading(false);
        setStreaming(true);

        reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        let isFirstChunk = true;
        let freshSummary = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || ''; // Keep partial line in the buffer

          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith('data: ')) {
              const dataStr = trimmed.slice(6).trim();
              if (dataStr === 'end') {
                break;
              }

              let chunkText = '';
              try {
                chunkText = JSON.parse(dataStr);
              } catch {
                chunkText = dataStr;
              }

              if (isMounted) {
                if (isFirstChunk) {
                  isFirstChunk = false;
                  setIsCached(false); // Switch from cache to fresh stream
                  setSummary(chunkText);
                  freshSummary = chunkText;
                } else {
                  setSummary((prev) => {
                    const next = prev + chunkText;
                    freshSummary = next;
                    return next;
                  });
                }
              }
            }
          }
        }

        // Streaming finished successfully
        if (isMounted) {
          setStreaming(false);
          // Cache the final summary in IndexedDB
          await setCachedSummary(taskId, freshSummary);
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') {
          // Fetch aborted by selection switch, ignore
          return;
        }

        if (isMounted) {
          setStreaming(false);
          setLoading(false);
          
          if (isCached) {
            // If we have cached data, keep it but warn user about connectivity issues
            setError('Could not update summary. Displaying cached copy.');
          } else {
            setError(err instanceof Error ? err.message : 'Failed to stream summary');
          }
        }
      }
    };

    loadAndStream();

    // Clean up: abort fetch and close reader if component unmounts or taskId changes
    return () => {
      isMounted = false;
      controller.abort();
      if (reader) {
        reader.cancel().catch(() => {});
      }
    };
  }, [taskId, isCached]);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
        <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
          AI Copilot Summary
          {streaming && (
            <span className="flex h-2.5 w-2.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-indigo-500"></span>
            </span>
          )}
        </h3>

        {/* Status indicator badges */}
        <div className="flex gap-2">
          {isCached && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-400 px-2 py-0.5 rounded-full border border-amber-100 dark:border-amber-900/30">
              <Database className="w-3.5 h-3.5" /> Cached
            </span>
          )}
          {streaming && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 bg-indigo-50 dark:bg-indigo-950/30 dark:text-indigo-400 px-2 py-0.5 rounded-full border border-indigo-100 dark:border-indigo-900/30">
              <RefreshCw className="w-3 h-3 animate-spin" /> Streaming
            </span>
          )}
          {!loading && !streaming && !error && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 dark:text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-100 dark:border-emerald-900/30">
              <CheckCircle className="w-3.5 h-3.5" /> Synchronized
            </span>
          )}
        </div>
      </div>

      {loading && (
        <div className="flex flex-col items-center justify-center py-12 gap-3">
          <RefreshCw className="w-8 h-8 text-slate-400 animate-spin" />
          <p className="text-sm text-slate-500 dark:text-slate-400">Loading AI Summary...</p>
        </div>
      )}

      {error && (
        <div className={`flex items-start gap-2.5 p-3 rounded-lg text-sm mb-4 border ${
          isCached 
            ? 'bg-amber-50 border-amber-100 text-amber-800 dark:bg-amber-950/20 dark:border-amber-900/30 dark:text-amber-300' 
            : 'bg-red-50 border-red-100 text-red-800 dark:bg-red-950/20 dark:border-red-900/30 dark:text-red-300'
        }`}>
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!loading && (
        <div className="prose prose-slate dark:prose-invert max-w-none text-slate-700 dark:text-slate-300">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            rehypePlugins={[rehypeSanitize]}
            components={{
              h2: ({ ...props }) => (
                <h2 className="text-xl font-bold mt-5 mb-3 text-slate-800 dark:text-slate-100 font-sans border-l-4 border-indigo-500 pl-3" {...props} />
              ),
              p: ({ ...props }) => (
                <p className="my-2.5 leading-relaxed text-sm" {...props} />
              ),
              ul: ({ ...props }) => (
                <ul className="list-disc pl-5 my-2.5 space-y-1 text-sm" {...props} />
              ),
              ol: ({ ...props }) => (
                <ol className="list-decimal pl-5 my-2.5 space-y-1 text-sm" {...props} />
              ),
              li: ({ ...props }) => (
                <li className="pl-1" {...props} />
              ),
              strong: ({ ...props }) => (
                <strong className="font-semibold text-slate-900 dark:text-white" {...props} />
              ),
              code: ({ className, children, ...props }: React.ComponentPropsWithoutRef<'code'> & { inline?: boolean }) => {
                const match = /language-(\w+)/.exec(className || '');
                const isInline = !match && !className?.includes('language-');
                return isInline ? (
                  <code className="bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 rounded text-xs font-mono border border-slate-200/50 dark:border-slate-700/50" {...props}>
                    {children}
                  </code>
                ) : (
                  <pre className="bg-slate-900 text-slate-100 p-4 rounded-xl my-4 overflow-x-auto text-xs font-mono border border-slate-850 shadow-inner">
                    <code className={className} {...props}>
                      {children}
                    </code>
                  </pre>
                );
              },
            }}
          >
            {summary}
          </ReactMarkdown>
        </div>
      )}
    </div>
  );
}
