import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Sliders, Shuffle, X } from "lucide-react";
import { api } from "../lib/api";
import Honeycomb from "../components/Honeycomb";
import { ENTITY_TYPES } from "../lib/constants";
import {
    Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger,
} from "../components/ui/sheet";
import { toast } from "sonner";

export default function Explorer() {
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const [focusSlug, setFocusSlug] = useState(params.get("focus") || null);
    const [typeFilter, setTypeFilter] = useState(params.get("type") || "all");
    const [graph, setGraph] = useState(null);
    const [loading, setLoading] = useState(true);
    const [allEntities, setAllEntities] = useState([]);

    // Track which slug has been "selected" — i.e. tapped once.
    // On first load nothing is selected: focus circle is enlarged but blurb is hidden.
    // First tap on any circle → it becomes focus + selected (blurb appears).
    // Second tap on the selected focus circle → navigate to /entity/:slug.
    const [selectedSlug, setSelectedSlug] = useState(null);
    const lastTapRef = useRef({ slug: null, t: 0 });

    useEffect(() => {
        api.bootstrap().then((b) => {
            if (!focusSlug) setFocusSlug(b.featured_slug);
        }).catch(() => {});
    }, []); // eslint-disable-line

    useEffect(() => {
        api.listEntities({ limit: 300 }).then(setAllEntities).catch(() => {});
    }, []);

    useEffect(() => {
        if (!focusSlug) return;
        setLoading(true);
        api.getGraph(focusSlug, 54)
            .then(setGraph)
            .catch((e) => {
                toast.error("Could not load explorer.");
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
        const matches = graph.related.filter((r) => r.type === typeFilter);
        const rest = graph.related.filter((r) => r.type !== typeFilter);
        return [...matches, ...rest];
    }, [graph, typeFilter]);

    const handleSelect = (entity) => {
        // Tap on the focus circle → open detail page
        if (entity.slug === focusSlug && entity.slug === selectedSlug) {
            navigate(`/entity/${entity.slug}`);
            return;
        }
        // Tap on a non-focus circle → make it the new focus AND select (show blurb)
        setFocusSlug(entity.slug);
        setSelectedSlug(entity.slug);
        lastTapRef.current = { slug: entity.slug, t: Date.now() };
    };

    const drift = () => {
        if (!allEntities.length) return;
        const candidates = typeFilter === "all"
            ? allEntities
            : allEntities.filter((e) => e.type === typeFilter);
        const pool = (candidates.length ? candidates : allEntities)
            .filter((e) => e.slug !== focusSlug);
        if (!pool.length) return;
        const next = pool[Math.floor(Math.random() * pool.length)];
        setFocusSlug(next.slug);
        setSelectedSlug(null);
    };

    return (
        <section
            className="fixed inset-0 z-0 lg:relative lg:left-0 lg:right-0 lg:top-0 lg:h-[100dvh] lg:w-full"
            style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
            data-testid="page-explorer"
        >
            {/* Edge-to-edge honeycomb */}
            <div className="absolute inset-0">
                {loading || !graph ? (
                    <div className="flex h-full items-center justify-center text-graphite" data-testid="honeycomb-loading">
                        <div className="animate-pulse font-serif italic">Gathering the circles…</div>
                    </div>
                ) : (
                    <Honeycomb
                        focus={graph.focus}
                        related={displayRelated}
                        onSelect={handleSelect}
                        showFocusBlurb={selectedSlug === graph.focus.slug}
                    />
                )}
            </div>

            {/* Floating action cluster bottom-right (above mobile bottom-nav) */}
            <div
                className="pointer-events-none absolute right-3 z-30 flex flex-col items-end gap-2"
                style={{
                    bottom: "calc(env(safe-area-inset-bottom) + 80px)",
                }}
            >
                <button
                    type="button"
                    onClick={drift}
                    className="pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-full border border-linen bg-white/90 text-ink shadow-glass backdrop-blur-md transition-transform hover:-translate-y-[1px]"
                    data-testid="shuffle-btn"
                    aria-label="Drift to another memory"
                    title="Drift"
                >
                    <Shuffle className="h-[18px] w-[18px]" strokeWidth={1.5} />
                </button>

                <Sheet>
                    <SheetTrigger asChild>
                        <button
                            type="button"
                            data-testid="filter-sheet-trigger"
                            aria-label="Filter by type"
                            className="pointer-events-auto inline-flex h-11 items-center gap-2 rounded-full border border-linen bg-white/90 px-4 text-sm font-medium text-ink shadow-glass backdrop-blur-md transition-transform hover:-translate-y-[1px]"
                        >
                            <Sliders className="h-[16px] w-[16px]" strokeWidth={1.5} />
                            {typeFilter === "all" ? "Filter" : ENTITY_TYPES.find((t) => t.value === typeFilter)?.label}
                            {typeFilter !== "all" && (
                                <span
                                    role="button"
                                    aria-label="Clear filter"
                                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); setTypeFilter("all"); }}
                                    className="ml-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-parchment text-graphite"
                                    data-testid="filter-clear-inline"
                                >
                                    <X className="h-3 w-3" strokeWidth={1.5} />
                                </span>
                            )}
                        </button>
                    </SheetTrigger>
                    <SheetContent side="bottom" className="rounded-t-3xl border-linen bg-paper">
                        <SheetHeader className="text-left">
                            <SheetTitle className="font-serif text-2xl text-ink">Show only</SheetTitle>
                            <SheetDescription className="text-sm text-graphite">
                                Choose an entity type to bring forward in the field.
                            </SheetDescription>
                        </SheetHeader>
                        <div className="mt-5 grid grid-cols-2 gap-2 pb-2 sm:grid-cols-3" data-testid="filter-sheet-grid">
                            {ENTITY_TYPES.map((t) => (
                                <button
                                    key={t.value}
                                    onClick={() => setTypeFilter(t.value)}
                                    data-active={typeFilter === t.value}
                                    data-testid={`filter-sheet-${t.value}`}
                                    className="lm-chip justify-start"
                                    type="button"
                                >
                                    <t.icon className="h-4 w-4" strokeWidth={1.5} />
                                    {t.label}
                                </button>
                            ))}
                        </div>
                    </SheetContent>
                </Sheet>
            </div>

            {/* Subtle hint that disappears once the user has tapped any circle */}
            {graph && !selectedSlug && (
                <div
                    className="pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 rounded-full border border-linen bg-white/75 px-3 py-1.5 text-[11px] text-graphite backdrop-blur-md"
                    style={{ top: "calc(env(safe-area-inset-top) + 16px)" }}
                    data-testid="explorer-hint"
                >
                    Tap a circle to see what it is.
                </div>
            )}
        </section>
    );
}
