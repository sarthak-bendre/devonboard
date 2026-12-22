// A titled (fieldset/legend) scrollable list of checkboxes, e.g. step dependencies or docs.
// items: [{ id, label }]; isChecked(id) and onToggle(id) are supplied by the parent.
export default function CheckboxList({ legend, items, isChecked, emptyText, error, onToggle }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-slate-700">{legend}</legend>
      {items.length === 0 ? (
        <p className="text-sm text-slate-500">{emptyText}</p>
      ) : (
        <div className="max-h-40 space-y-1.5 overflow-auto rounded-lg border border-slate-200 p-2">
          {items.map((item) => (
            <label key={item.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isChecked(item.id)}
                onChange={() => onToggle(item.id)}
                className="size-4 rounded border-slate-300"
              />
              <span className="truncate">{item.label}</span>
            </label>
          ))}
        </div>
      )}
      {error && <p className="mt-1.5 text-sm text-rose-600">{error}</p>}
    </fieldset>
  );
}
