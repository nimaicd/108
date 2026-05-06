import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search as SearchIcon } from "lucide-react";
import { api } from "../lib/api";
import { ENTITY_TYPES, ENTITY_TYPE_LABEL } from "../lib/constants";
import EntityCard from "../components/EntityCard";
import { toast } from "sonner";

export default function SearchPage() {
    const [params, setParams] = useSearchParams();
    const [q, setQ] = useState(params.get("q") || "");
    const [data, setData] = useState(null);
    const [busy, setBusy] = useState(false);

    const run = (query) => {
        const Q = (query ?? q).trim();
        if (!Q) { setData(null); return; }
        setBusy(true);
        api.search(Q)
            .then(setData)
            .catch(() => toast.error("Search failed."))
            .finally(() => setBusy(false));
    };

    useEffect(() => {
        const initial = params.get("q");
        if (initial) { setQ(initial); run(initial); }
        // eslint-disable-next-line
    }, []);

    const onSubmit = (e) => {
        e.preventDefault();
        setParams((prev) => { const p = new URLSearchParams(prev); p.set("q", q); return p; });
        run();
    };

    return (
        <section className="mx-auto max-w-4xl px-5 py-10 sm:px-8" data-testid="page-search">
            <span className="lm-label">Global search</span>
            <h1 className="mt-2 font-serif text-4xl leading-none text-ink sm:text-5xl lg:text-6xl">
                What are you looking for?
            </h1>

            <form onSubmit={onSubmit} className="mt-8">
                <div className="flex items-center gap-2 rounded-full border border-linen bg-white px-5 py-3 shadow-soft">
                    <SearchIcon className="h-5 w-5 text-graphite" strokeWidth={1.5} />
                    <input
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        className="flex-1 border-0 bg-transparent font-serif text-2xl outline-none placeholder:text-graphite/60"
                        placeholder="Search by name, place, idea…"
                        autoFocus
                        data-testid="search-input"
                    />
                    <button type="submit" className="lm-btn-primary" data-testid="search-submit-btn">
                        {busy ? "…" : "Search"}
                    </button>
                </div>
            </form>

            {!data && !busy && (
                <p className="mt-10 italic text-graphite">Try <em>prabhupada</em>, <em>silent spring</em>, or <em>kintsugi</em>.</p>
            )}

            {data && (
                <div className="mt-10">
                    <p className="mb-8 text-sm text-graphite">{data.total} entries found for "{data.query}"</p>

                    {data.collections?.length > 0 && (
                        <div className="mb-10">
                            <h2 className="lm-label mb-3">Collections</h2>
                            <div className="flex flex-wrap gap-2">
                                {data.collections.map((c) => (
                                    <Link
                                        to={`/collections/${c.slug}`}
                                        key={c.id}
                                        className="lm-chip"
                                        data-testid={`search-collection-${c.slug}`}
                                    >
                                        {c.title}
                                    </Link>
                                ))}
                            </div>
                        </div>
                    )}

                    {ENTITY_TYPES.filter(t => t.value !== "all").map((t) => {
                        const group = data.grouped[t.value] || [];
                        if (!group.length) return null;
                        return (
                            <div key={t.value} className="mb-10" data-testid={`search-group-${t.value}`}>
                                <h2 className="lm-label mb-3">{ENTITY_TYPE_LABEL[t.value]}</h2>
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                    {group.map((e) => <EntityCard key={e.id} entity={e} />)}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </section>
    );
}
