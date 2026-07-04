# Engineering Decisions & Trade-Offs

## Part 1: Core Decisions

### 1. State Management: Redux Toolkit Slices + Thunks vs. RTK Query
* **Decision**: We chose standard Redux Toolkit slices and async thunks instead of RTK Query.
* **Trade-off/Justification**: 
  * *WebSocket Merging*: Real-time updates push granular fields (e.g. updating a single status, assignee, or incrementing an annotation count). Implementing custom handlers for websocket events that inject changes directly into cached pagination lists is far more explicit and less convoluted using custom adapter reducers than managing RTK Query cache updates via `onCacheEntryAdded` or `updateQueryData`.
  * *IndexedDB Caching & Hydration*: Managing state hydration (restoring state from IndexedDB on startup before running server fetches) and caching is highly transparent when executing asynchronous thunks.
  * *Drawback*: We write slightly more boilerplate for tracking fetch loading states and error states manually compared to RTK Query.

### 2. Typing & Data Normalization Approach
* **Decision**: We modeled our core domain with a discriminated union on `type` (`'image' | 'audio' | 'text' | 'unknown'`), a strict status enum `TaskStatus`, and normalized fields (e.g., epoch ms for dates, numbers for counts).
* **Messy & Edge Data Handled**:
  * *Types*: Unrecognized types (like `'video'`) are mapped to `'unknown'`, and the original string is preserved in `originalType` so that data is not lost.
  * *Statuses*: Standardized using lowercase trim, non-alphabetical character replacement (`in-progress` or `InProgress` -> `in_progress`), and case conversion to map into the enum. Unknown statuses resolve to `TaskStatus.Unknown`.
  * *Dates*: Normalizes mixed types (ISO strings, numeric timestamps, and stringified numbers) to milliseconds since epoch. Fallbacks to `Date.now()` when invalid.
  * *Assignee*: Sanitizes partial objects and converts nullish values to `null`.
* **Deliberately Skipped**: We did not implement recursive normalization for the free-form `meta` block (e.g. nesting checks) since it represents arbitrary, non-critical task-specific variables.

### 3. Real-Time WebSocket Merging Strategy
* **Decision**: 
  * The `useTaskFeed` hook listens to WebSocket events. If an event targets an entity that already exists in the Redux store, we merge the change directly in-place.
  * If the task is not yet loaded in the client (which happens when events target tasks outside the current page), we trigger a `fetchSingleTaskThunk` to download, normalize, and insert the task. This ensures we never render partial or corrupted tasks.

### 4. Streamed AI Summary Security & Sanitization
* **Decision**: We stream markdown chunks by consuming the SSE response body (`ReadableStream`) reader. Text is rendered using `react-markdown` with `rehype-sanitize` and `remark-gfm`.
* **Sanitization Path**: 
  * We avoid the risky `dangerouslySetInnerHTML` pattern. Instead, `react-markdown` compiles markdown into an AST of virtual DOM nodes.
  * The `rehype-sanitize` plugin runs on the HTML AST *before* DOM compilation. It uses the standard HTML schema, allowing safe layout tags (like `p`, `li`, `pre`) but completely stripping dangerous elements like `<script>` and malicious onload/onerror attributes like `<img onerror="...">`. This prevents any arbitrary Javascript execution or XSS.

### 5. Client-Side Caching (IndexedDB)
* **Decision**: We cache all normalized tasks from the adapter and AI summaries in IndexedDB using `localforage` (non-blocking).
* **Sync Strategy**:
  * *Stale-While-Revalidate*: On app startup, we hydrate the Redux store from IndexedDB and mark the cache as `stale` (so the UI can render cached data instantly while clearly displaying a "Revalidating..." badge).
  * *Revalidation*: We trigger a fresh fetch to the server. When the fetch succeeds, we upsert the fresh tasks, mark the cache as `fresh`, and overwrite the IndexedDB cache asynchronously.
  * *Summaries*: Clicking a task checks IndexedDB first. If a cached summary exists, we render it instantly and trigger the live SSE stream, which clears the cache on the first chunk and writes the fresh summary back once finished.

---

## Part 2: Bug Hunt (buggy/TaskTicker.tsx)

### Bug 1: State Mutation in selectedId Effect
* **Root Cause**: The line `prev.push(t)` mutates the state array in-place, and returning the mutated `prev` array preserves the same reference. Because the array reference did not change, React failed to trigger a state update and did not re-render the ticker.
* **Correction**: Cloned the state array, filtered out existing entries matching `t.id` to prevent duplicates, and returned a new reference: `[...prev.filter(x => x.id !== t.id), normalizedTask]`.

### Bug 2: Stale Closure in Clock Effect (A)
* **Root Cause**: The interval effect has an empty dependency array `[]` but reads `tick` in `setTick(tick + 1)`. The interval callback closes over the initial value `tick = 0`, causing `tick` to evaluate to `0 + 1 = 1` repeatedly on every execution, preventing the clock from ticking forward.
* **Correction**: Replaced the mutation with a functional update: `setTick((t) => t + 1)`, removing the dependency on `tick`.

### Bug 3: In-Place Sort Mutation
* **Root Cause**: The line `tasks.sort(...)` mutates the React state array directly, violating React's immutability principles.
* **Correction**: Copied the tasks array prior to sorting: `[...tasks].sort(...)`.

### Bug 4: Invalid Map Rendering Key
* **Root Cause**: Using array index `key={i}` inside the mapping of `sorted` is highly buggy. When the list re-orders or new tasks are prepended, the indexes shift, causing React to mis-match components and break DOM updates.
* **Correction**: Changed the key to the task's unique ID: `key={t.id}`.

### Bug 5: Stale Date / Timestamp Subtraction Bug
* **Root Cause**: The mock API returns `updatedAt` as either a number or an ISO string. Subtracting `t.updatedAt` from `Date.now()` without parsing throws a runtime warning or NaN in Javascript if `t.updatedAt` is an ISO string.
* **Correction**: Normalized `t.updatedAt` using our `normalizeTimestamp` utility inside the fetch handler to guarantee it is always a numeric epoch timestamp.

### Bug 6: Missing Fetch Abort & Guard on Mount
* **Root Cause**: On mount, `selectedId` is `null`. The effect still made a fetch to `/api/tasks/null`, which threw a 404. Also, if selection changes rapidly, out-of-order responses created race conditions.
* **Correction**: Added a guard `if (!selectedId) return` and set up an `AbortController` to abort outstanding fetches.

---

## AI Tool Usage

* **Decision**: AI tools were utilized to generate scaffolding, brainstorm Tailwind layout ideas, and formulate standard React boilerplate (like context providers and standard Redux configurations).
* **Verification**: All AI-generated code was strictly reviewed. The critical paths involving normalizations, stream parsers, and WebSocket handlers were manually audited and modified to ensure correctness, particularly focusing on handling edge cases such as data typings, string mappings, and potential cross-site scripting vulnerabilities.

---

## Future Considerations (What we would do with more time)
1. **Mock WebSocket/SSE in tests**: Write explicit MSW (Mock Service Worker) handlers to test streaming responses and websocket feeds in React Testing Library tests.
2. **Virtualization**: Use `react-window` or `react-virtual` to virtualize the task list for rendering lists larger than 10,000 tasks without dropping FPS.
3. **Persist Filters**: Use `redux-persist` with sessionStorage/localStorage to save sorting, search inputs, and page selections across page reloads.
