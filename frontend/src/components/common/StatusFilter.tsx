import { label } from "../../utils/format";

export function StatusFilter({
  options,
  values,
  selected,
  onChange,
  name = "Status",
}: {
  options: string[];
  values?: string[];
  selected: string;
  onChange: (value: string) => void;
  name?: string;
}) {
  return (
    <div className="status-filter" role="group" aria-label={name}>
      {["all", ...options].map((status) => (
        <button
          key={status}
          type="button"
          aria-pressed={selected === status}
          onClick={() => onChange(status)}
        >
          {label(status)}
          {values && (
            <span>
              {status === "all"
                ? values.length
                : values.filter((v) => v === status).length}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
