import { ENTITY_TYPES } from "../lib/constants";

export default function FilterChips({ value, onChange, testidPrefix = "filter-chip" }) {
    return (
        <div className="flex gap-2 overflow-x-auto no-scrollbar py-2" data-testid="filter-chips">
            {ENTITY_TYPES.map((t) => (
                <button
                    key={t.value}
                    onClick={() => onChange(t.value)}
                    data-active={value === t.value}
                    data-testid={`${testidPrefix}-${t.value}`}
                    className="lm-chip shrink-0"
                    type="button"
                >
                    <t.icon className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {t.label}
                </button>
            ))}
        </div>
    );
}
