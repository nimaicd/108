import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Sparkles, Shuffle } from "lucide-react";
import { api } from "../lib/api";
import Honeycomb from "../components/Honeycomb";
import FilterChips from "../components/FilterChips";
import { toast } from "sonner";

export default function Explorer() {
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const [focusSlug, setFocusSlug] = useState(params.get("focus") || null);
    const [typeFilter, setTypeFilter] = useState(params.get("type") || "all");

    const [graph, setGraph] = useState(null);
    const [loading, setLoading] = useState(true);
    const [allEntities, setAllEntities] = useState([]);

    // Bootstrap
    useEffect(() => {
        api.bootstrap().then((b) => {
            if (!focusSlug) setFocusSlug(b.featured_slug);
        }).catch(() => {});
    }, []); // eslint-disable-line

    // Load full entity list for filter (used when user filters)
    useEffect(() => {
        api.listEntities({ limit: 200 }).then(setAllEntities).catch(() => {});
    }, []);

    // Load graph
    useEffect(() => {
        if (!focusSlug) return;
        setLoading(true);
        api.getGraph(focusSlug, 48)
            .then((g) => setGraph(g))
            .catch((e) => {
                toast.error("Could not load explorer graph.");
                console.error(e);
            })
            .finally(() => setLoading(false));

        setParams((prev) => {
            const p = new URLSearchParams(prev);
            p.set("focus", focusSlug);
            return p;
        });
    }, [focusSlug]); // eslint-disable-line

    const displayRelated = useMemo(() => {
        if (!graph) return [];
        if (typeFilter === "all") return graph.related;
        // push matching type first, keep the rest — maintain honeycomb feel
        const matches = graph.related.filter((r) => r.type === typeFilter);
        const rest = graph.related.filter((r) => r.type !== typeFilter);
        return [...matches, ...rest];
    }, [graph, typeFilter]);

    const shuffle = () => {
        if (!allEntities.length) return;
        const candidates = typeFilter === "all"
            ? allEntities
            : allEntities.filter((e) => e.type === typeFilter);
        const pool = candidates.length ? candidates : allEntities;
        const next = pool[Math.floor(Math.random() * pool.length)];
        setFocusSlug(next.slug);
    };

    return (
        <section className="relative h-[100dvh] w-full overflow-hidden" data-testid="page-explorer">
            {/* Top floating header */}
            <div className="pointer-events-none absolute left-0 right-0 top-0 z-30 px-4 pt-4 sm:px-6 sm:pt-6">
                <div className="pointer-events-auto mx-auto flex max-w-4xl items-start justify-between gap-4 rounded-2xl border border-linen bg-white/80 p-4 shadow-soft backdrop-blur-xl">
                    <div>
                        <div className="flex items-center gap-2">
                            <Sparkles className="h-4 w-4 text-brass" strokeWidth={1.5} />
                            <span className="lm-label">A living library</span>
                        </div>
                        <h1 className="mt-1 font-serif text-2xl leading-tight text-ink sm:text-3xl">
                            {graph?.focus?.title || "Living Memory"}
                        </h1>
                        {graph?.focus && (
                            <p className="mt-1 line-clamp-2 max-w-xl text-sm text-graphite">
                                {graph.focus.short_description}
                            </p>
                        )}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                        <button
                            type="button"
                            onClick={shuffle}
                            data-testid="shuffle-btn"
                            className="lm-chip"
                            title="Drift to another memory"
                        >
                            <Shuffle className="h-3.5 w-3.5" strokeWidth={1.5} />
                            Drift
                        </button>
                        {graph?.focus && (
                            <button
                                type="button"
                                onClick={() => navigate(`/entity/${graph.focus.slug}`)}
                                data-testid="open-entity-btn"
                                className="lm-chip"
                            >
                                Read →
                            </button>
                        )}
                    </div>
                </div>

                <div className="pointer-events-auto mx-auto mt-3 max-w-4xl rounded-2xl border border-linen bg-white/70 px-3 shadow-soft backdrop-blur-xl">
                    <FilterChips value={typeFilter} onChange={setTypeFilter} />
                </div>
            </div>

            {/* Honeycomb */}
            <div className="absolute inset-0 pt-[184px] sm:pt-[192px]">
                {loading || !graph ? (
                    <div className="flex h-full items-center justify-center text-graphite" data-testid="honeycomb-loading">
                        <div className="animate-pulse font-serif italic">Gathering the circles…</div>
                    </div>
                ) : (
                    <Honeycomb
                        focus={graph.focus}
                        related={displayRelated}
                        onSelect={(e) => setFocusSlug(e.slug)}
                    />
                )}
            </div>

            <div className="pointer-events-none absolute bottom-28 left-0 right-0 z-20 text-center lg:bottom-8">
                <p className="mx-auto inline-block max-w-md rounded-full border border-linen bg-white/70 px-4 py-1.5 text-xs text-graphite backdrop-blur-md">
                    Tap a circle to wander. Long-press the center to read.
                </p>
            </div>
        </section>
    );
}
