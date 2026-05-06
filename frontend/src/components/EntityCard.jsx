import { Link } from "react-router-dom";
import ConfidenceBadge from "./ConfidenceBadge";
import { ENTITY_TYPE_LABEL, TYPE_GRADIENTS } from "../lib/constants";
import { fileUrl } from "../lib/api";

export default function EntityCard({ entity, compact = false }) {
    const gradient = entity.gradient || TYPE_GRADIENTS[entity.type] || ["#EDE7D7", "#A79F88"];
    const cover = fileUrl(entity.image_url);
    return (
        <Link
            to={`/entity/${entity.slug}`}
            data-testid={`entity-card-${entity.slug}`}
            className="group block"
        >
            <article className="lm-card-interactive overflow-hidden p-0">
                <div
                    className="relative h-40 w-full overflow-hidden"
                    style={{
                        backgroundImage: cover
                            ? `url(${cover})`
                            : `linear-gradient(135deg, ${gradient[0]} 0%, ${gradient[1]} 100%)`,
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                    }}
                >
                    <span
                        className="absolute inset-0"
                        style={{
                            background:
                                "linear-gradient(to top, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0) 55%)",
                        }}
                    />
                    <span className="absolute left-4 top-4 inline-flex rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] uppercase tracking-[0.2em] text-ink">
                        {ENTITY_TYPE_LABEL[entity.type]}
                    </span>
                </div>
                <div className="p-5">
                    <h3 className="font-serif text-xl leading-tight text-ink">{entity.title}</h3>
                    {!compact && entity.short_description && (
                        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-graphite">
                            {entity.short_description}
                        </p>
                    )}
                    <div className="mt-3">
                        <ConfidenceBadge level={entity.confidence_level} />
                    </div>
                </div>
            </article>
        </Link>
    );
}
