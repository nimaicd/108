import { CONFIDENCE } from "../lib/constants";

export default function ConfidenceBadge({ level = "unknown", className = "" }) {
    const c = CONFIDENCE[level] || CONFIDENCE.unknown;
    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${className}`}
            style={{ backgroundColor: c.bg, color: c.text }}
            data-testid={`confidence-${level}`}
            title={`Confidence: ${c.label}`}
        >
            <span
                className="h-[6px] w-[6px] rounded-full"
                style={{ backgroundColor: c.dot }}
            />
            {c.label}
        </span>
    );
}
