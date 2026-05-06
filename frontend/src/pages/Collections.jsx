import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Layers, PlusCircle, X } from "lucide-react";
import { api, fileUrl } from "../lib/api";
import { toast } from "sonner";
import { TYPE_GRADIENTS } from "../lib/constants";
import { useAuth } from "../lib/AuthContext";

function CollectionTile({ collection }) {
    const preview = collection.preview || [];
    return (
        <Link
            to={`/collections/${collection.slug}`}
            className="group block"
            data-testid={`collection-tile-${collection.slug}`}
        >
            <article className="lm-card-interactive overflow-hidden p-0">
                <div className="grid aspect-[4/3] grid-cols-2 grid-rows-2 gap-0.5 bg-linen">
                    {Array.from({ length: 4 }).map((_, i) => {
                        const p = preview[i];
                        const grad = p?.gradient || TYPE_GRADIENTS[p?.type] || ["#EDE7D7", "#A79F88"];
                        return (
                            <div
                                key={i}
                                className="relative overflow-hidden"
                                style={{
                                    backgroundImage: p?.image_url
                                        ? `url(${fileUrl(p.image_url)})`
                                        : `linear-gradient(135deg, ${grad[0]} 0%, ${grad[1]} 100%)`,
                                    backgroundSize: "cover",
                                    backgroundPosition: "center",
                                }}
                            />
                        );
                    })}
                </div>
                <div className="p-5">
                    <h3 className="font-serif text-xl leading-tight text-ink">{collection.title}</h3>
                    <p className="mt-1 line-clamp-2 text-sm text-graphite">{collection.description}</p>
                    <div className="mt-3 text-[11px] uppercase tracking-[0.2em] text-graphite">
                        {collection.item_count ?? 0} entries
                    </div>
                </div>
            </article>
        </Link>
    );
}

function NewCollectionModal({ open, onClose, onCreated }) {
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [busy, setBusy] = useState(false);
    if (!open) return null;

    const submit = async () => {
        if (!title.trim()) return toast.error("A title, at least.");
        setBusy(true);
        try {
            const c = await api.createCollection({ title, description });
            toast.success("Collection started.");
            onCreated?.(c);
            onClose();
            setTitle(""); setDescription("");
        } catch { toast.error("Something went wrong."); }
        finally { setBusy(false); }
    };
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" data-testid="new-collection-modal">
            <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-glass">
                <div className="mb-4 flex items-center justify-between">
                    <h3 className="font-serif text-2xl text-ink">New collection</h3>
                    <button onClick={onClose} data-testid="new-collection-close"><X className="h-5 w-5" strokeWidth={1.5} /></button>
                </div>
                <input
                    className="w-full rounded-xl border border-linen bg-paper px-4 py-2.5 font-serif text-lg outline-none focus:border-sage"
                    placeholder="A title"
                    value={title} onChange={(e) => setTitle(e.target.value)}
                    data-testid="new-collection-title-input"
                />
                <textarea
                    className="mt-3 h-28 w-full rounded-xl border border-linen bg-paper px-4 py-3 text-sm outline-none focus:border-sage"
                    placeholder="Why is this collection here?"
                    value={description} onChange={(e) => setDescription(e.target.value)}
                    data-testid="new-collection-desc-input"
                />
                <div className="mt-4 flex justify-end gap-2">
                    <button className="lm-btn-secondary" onClick={onClose} data-testid="new-collection-cancel">Cancel</button>
                    <button className="lm-btn-primary" onClick={submit} disabled={busy} data-testid="new-collection-submit">
                        {busy ? "Starting…" : "Start collection"}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function Collections() {
    const { user } = useAuth();
    const nav = useNavigate();
    const isAuthed = user && user.id !== "system-archive";
    const [cols, setCols] = useState([]);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);

    const load = () => {
        setLoading(true);
        api.listCollections()
            .then(setCols)
            .catch(() => toast.error("Could not load collections."))
            .finally(() => setLoading(false));
    };
    useEffect(load, []);

    const handleNew = () => {
        if (!isAuthed) {
            toast("Sign in to start a collection.");
            nav("/login?next=/collections");
            return;
        }
        setModalOpen(true);
    };

    return (
        <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8" data-testid="page-collections">
            <header className="mb-8 flex items-start justify-between gap-6">
                <div>
                    <div className="flex items-center gap-2">
                        <Layers className="h-4 w-4 text-brass" strokeWidth={1.5} />
                        <span className="lm-label">Collections</span>
                    </div>
                    <h1 className="mt-2 font-serif text-4xl leading-none text-ink sm:text-5xl">
                        A few rooms of the library
                    </h1>
                    <p className="mt-3 max-w-2xl text-graphite">
                        Collections are beautiful thematic gatherings of entities — lives, places, books — that belong together by meaning rather than by algorithm.
                    </p>
                </div>
                <button
                    onClick={handleNew}
                    className="lm-btn-primary shrink-0"
                    data-testid="new-collection-btn"
                >
                    <PlusCircle className="h-4 w-4" strokeWidth={1.5} />
                    New
                </button>
            </header>

            {loading ? (
                <p className="italic text-graphite" data-testid="collections-loading">Opening rooms…</p>
            ) : (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {cols.map((c) => (
                        <CollectionTile key={c.id} collection={c} />
                    ))}
                </div>
            )}

            <NewCollectionModal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                onCreated={() => load()}
            />
        </section>
    );
}
