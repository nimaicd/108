import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Layers } from "lucide-react";
import { api } from "../lib/api";
import EntityCard from "../components/EntityCard";
import { toast } from "sonner";

export default function CollectionDetail() {
    const { slug } = useParams();
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.getCollection(slug)
            .then(setData)
            .catch(() => toast.error("Could not open this collection."))
            .finally(() => setLoading(false));
    }, [slug]);

    if (loading) {
        return <p className="p-10 italic text-graphite" data-testid="collection-loading">Opening the room…</p>;
    }
    if (!data) return null;
    const { collection, entities } = data;
    return (
        <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8" data-testid={`page-collection-${collection.slug}`}>
            <button
                className="mb-6 inline-flex items-center gap-1.5 text-sm text-graphite hover:text-ink"
                onClick={() => navigate(-1)}
                data-testid="collection-back-btn"
            >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                Back
            </button>

            <header className="mb-10">
                <div className="flex items-center gap-2">
                    <Layers className="h-4 w-4 text-brass" strokeWidth={1.5} />
                    <span className="lm-label">A collection</span>
                </div>
                <h1 className="mt-2 font-serif text-4xl leading-tight text-ink sm:text-5xl lg:text-6xl">
                    {collection.title}
                </h1>
                {collection.description && (
                    <p className="mt-4 max-w-3xl font-serif text-xl italic leading-snug text-graphite">
                        {collection.description}
                    </p>
                )}
                <div className="mt-3 text-[11px] uppercase tracking-[0.2em] text-graphite">
                    {entities.length} entries
                </div>
            </header>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {entities.map((e) => <EntityCard key={e.id} entity={e} />)}
            </div>

            <div className="mt-12 rounded-3xl border border-linen bg-parchment/70 p-6 text-graphite">
                <p>
                    Wander from here into related rooms. Every collection on Living Memory is permeable — nothing is locked.
                </p>
                <Link to="/collections" className="lm-btn-secondary mt-4" data-testid="collections-all-btn">
                    All collections
                </Link>
            </div>
        </section>
    );
}
