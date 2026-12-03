/** Pretty-prints a JSON value (audit snapshots, event payloads). */
export function JsonView({ value }: { value: unknown }) {
  if (value === null || value === undefined) return <p className="text-xs text-slate-400">—</p>;
  return (
    <pre className="max-h-72 overflow-auto rounded-lg bg-slate-50 p-3 font-mono text-[11.5px] leading-relaxed text-slate-700 dark:bg-gray-950 dark:text-gray-300">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}
