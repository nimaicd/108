import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
    ArrowLeft, Feather, BookOpenCheck, Quote, CalendarDays, Layers,
    PlusCircle, Pencil, Link2,
} from "lucide-react";
import { api, fileUrl } from "../lib/api";
import ConfidenceBadge from "../components/ConfidenceBadge";
import EntityCard from "../components/EntityCard";
import BookmarkButton from "../components/BookmarkButton";
import EditEntityModal from "../components/EditEntityModal";
import NewRelationshipModal from "../components/NewRelationshipModal";
import { ENTITY_TYPE_LABEL, ENTITY_TYPE_ICON, TYPE_GRADIENTS } from "../lib/constants";
import { useAuth } from "../lib/AuthContext";
import { toast } from "sonner";

function Section({ title, icon: Icon, children, testid, action }) {
    return (
        <section className="mt-10" data-testid={testid}>
            <div className="mb-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    {Icon && <Icon className="h-4 w-4 text-brass" strokeWidth={1.5} />}
                    <h2 className="font-serif text-2xl text-ink">{title}</h2>
                </div>
                {action}
            </div>
            {children}
        </section>
    );
}

function StoryForm({ entityId, onCreated, requireAuth }) {
    const [open, setOpen] = useState(false);
    const [title, setTitle] = useState("");
    const [body, setBody] = useState("");
    const [busy, setBusy] = useState(false);

    const submit = async () => {
        if (!title.trim() || !body.trim()) return toast.error("Give it a title and a few lines.");
        setBusy(true);
        try {
            await api.createStory({ entity_id: entityId, title, body });
            toast.success("Thank you — story added.");
            setTitle(""); setBody(""); setOpen(false);
            onCreated?.();
        } catch (e) {
            if (e?.response?.status === 401) { requireAuth(); return; }
            toast.error("Something went wrong.");
        }
        finally { setBusy(false); }
    };

    if (!open) {
        return (
            <button
                type="button"
                className="lm-chip"
                onClick={() => requireAuth() && setOpen(true)}
                data-testid="add-story-btn"
            >
                <PlusCircle className="h-4 w-4" strokeWidth={1.5} />
                Add a story
            </button>
        );
    }
    return (
        <div className="lm-card mt-2 p-5" data-testid="story-form">
            <input
                className="w-full rounded-xl border border-linen bg-paper px-4 py-2.5 font-serif text-lg outline-none focus:border-sage"
                placeholder="A short title"
                value={title} onChange={(e) => setTitle(e.target.value)}
                data-testid="story-title-input"
            />
            <textarea
                className="mt-3 h-32 w-full rounded-xl border border-linen bg-paper px-4 py-3 text-sm leading-relaxed outline-none focus:border-sage"
                placeholder="A reflection, a memory, a small true thing…"
                value={body} onChange={(e) => setBody(e.target.value)}
                data-testid="story-body-input"
            />
            <div className="mt-3 flex items-center gap-2">
                <button className="lm-btn-primary" onClick={submit} disabled={busy} data-testid="story-submit-btn">
                    {busy ? "Saving…" : "Add story"}
                </button>
                <button className="lm-btn-secondary" onClick={() => setOpen(false)} data-testid="story-cancel-btn">
                    Cancel
                </button>
            </div>
        </div>
    );
}

export default function EntityDetail() {
    const { slug } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState(false);
    const [connecting, setConnecting] = useState(false);
    const isAuthed = Boolean(user) && user.id !== "system-archive";

    const requireAuth = () => {
        if (isAuthed) return true;
        toast("Sign in to contribute.");
        navigate(`/login?next=/entity/${slug}`);
        return false;
    };

    const load = () => {
        setLoading(true);
        api.getEntity(slug)
            .then(setData)
            .catch(() => toast.error("Could not find that entity."))
            .finally(() => setLoading(false));
    };
    useEffect(() => { load(); /* eslint-disable-next-line */ }, [slug]);

    if (loading) {
        return (
            <div className="p-10 text-graphite" data-testid="entity-loading">
                <div className="animate-pulse font-serif italic">Opening the page…</div>
            </div>
        );
    }
    if (!data) return null;
    const { entity, related_by_type, stories, sources, collections, timeline, bookmarked } = data;
    const gradient = entity.gradient || TYPE_GRADIENTS[entity.type];
    const heroImage = fileUrl(entity.image_url);

    return (
        <article className="min-h-screen" data-testid={`page-entity-${entity.slug}`}>
            <div className="relative">
                <div
                    className="relative h-[42vh] min-h-[280px] w-full overflow-hidden lg:h-[60vh]"
                    style={{
                        backgroundImage: heroImage
                            ? `url(${heroImage})`
                            : `linear-gradient(135deg, ${gradient[0]} 0%, ${gradient[1]} 100%)`,
                        backgroundSize: "cover", backgroundPosition: "center",
                    }}
                >
                    <span
                        className="absolute inset-0"
                        style={{
                            background:
                                "linear-gradient(to bottom, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0) 40%, rgba(247,245,240,0.9) 90%, #F7F5F0 100%)",
                        }}
                    />
                    <button
                        onClick={() => navigate(-1)}
                        data-testid="entity-back-btn"
                        className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1.5 text-sm text-ink backdrop-blur-md hover:bg-white"
                    >
                        <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                        Back
                    </button>
                </div>
            </div>

            <div className="mx-auto -mt-16 max-w-5xl px-5 pb-20 sm:px-8 lg:-mt-20">
                <div className="rounded-3xl border border-linen bg-white p-6 shadow-glass sm:p-10">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="lm-label">{ENTITY_TYPE_LABEL[entity.type]}</span>
                        <span className="text-graphite">·</span>
                        <ConfidenceBadge level={entity.confidence_level} />
                    </div>
                    <h1 className="mt-3 font-serif text-4xl leading-[1.05] text-ink sm:text-5xl lg:text-6xl" data-testid="entity-title">
                        {entity.title}
                    </h1>
                    {(entity.start_date || entity.end_date) && (
                        <p className="mt-2 text-sm text-graphite">
                            {entity.start_date}{entity.end_date ? ` — ${entity.end_date}` : ""}
                        </p>
                    )}
                    {entity.short_description && (
                        <p className="mt-4 max-w-3xl font-serif text-xl italic leading-snug text-graphite sm:text-2xl">
                            {entity.short_description}
                        </p>
                    )}
                    {entity.long_description && (
                        <p className="mt-5 max-w-3xl text-base leading-relaxed text-ink" data-testid="entity-long-description">
                            {entity.long_description}
                        </p>
                    )}
                    {entity.tags?.length > 0 && (
                        <div className="mt-5 flex flex-wrap gap-2">
                            {entity.tags.map((t) => (
                                <span key={t} className="rounded-full bg-parchment px-3 py-1 text-xs text-graphite">#{t}</span>
                            ))}
                        </div>
                    )}

                    <div className="mt-6 flex flex-wrap items-center gap-2">
                        <BookmarkButton
                            entity={entity}
                            bookmarked={bookmarked}
                            onChange={(b) => setData({ ...data, bookmarked: b })}
                        />
                        <button
                            type="button"
                            className="lm-chip"
                            onClick={() => requireAuth() && setEditing(true)}
                            data-testid="edit-entity-btn"
                        >
                            <Pencil className="h-4 w-4" strokeWidth={1.5} />
                            Edit
                        </button>
                        <button
                            type="button"
                            className="lm-chip"
                            onClick={() => requireAuth() && setConnecting(true)}
                            data-testid="new-rel-btn"
                        >
                            <Link2 className="h-4 w-4" strokeWidth={1.5} />
                            Connect
                        </button>
                    </div>
                </div>

                {timeline.length > 0 && (
                    <Section title="Timeline" icon={CalendarDays} testid="section-timeline">
                        <ol className="relative space-y-4 border-l border-linen pl-6">
                            {timeline.map((ev) => (
                                <li key={ev.id} className="relative">
                                    <span className="absolute -left-[31px] top-1.5 h-3 w-3 rounded-full border-2 border-white bg-brass" />
                                    <Link to={`/entity/${ev.slug}`} className="block rounded-xl p-2 hover:bg-parchment/60" data-testid={`timeline-item-${ev.slug}`}>
                                        <div className="text-xs uppercase tracking-[0.2em] text-graphite">{ev.start_date}</div>
                                        <div className="font-serif text-xl text-ink">{ev.title}</div>
                                        {ev.short_description && <div className="text-sm text-graphite">{ev.short_description}</div>}
                                    </Link>
                                </li>
                            ))}
                        </ol>
                    </Section>
                )}

                <Section title="Stories & Reflections" icon={Feather} testid="section-stories">
                    <div className="space-y-4">
                        {stories.map((s) => (
                            <div key={s.id} className="lm-card" data-testid={`story-${s.id}`}>
                                <div className="mb-1 flex items-center gap-2">
                                    <ConfidenceBadge level={s.confidence_level} />
                                </div>
                                <h3 className="font-serif text-2xl text-ink">{s.title}</h3>
                                <p className="mt-2 leading-relaxed text-graphite">{s.body}</p>
                            </div>
                        ))}
                        {stories.length === 0 && <p className="italic text-graphite">No stories yet. Be the first.</p>}
                        <StoryForm entityId={entity.id} onCreated={load} requireAuth={requireAuth} />
                    </div>
                </Section>

                <Section title="Sources" icon={Quote} testid="section-sources">
                    {sources.length === 0 ? (
                        <p className="italic text-graphite">No sources cited yet.</p>
                    ) : (
                        <ul className="divide-y divide-linen overflow-hidden rounded-2xl border border-linen bg-white">
                            {sources.map((s) => (
                                <li key={s.id} className="p-4" data-testid={`source-${s.id}`}>
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <div className="font-serif text-lg text-ink">{s.title}</div>
                                            {s.author && (
                                                <div className="text-sm text-graphite">{s.author}{s.publication_date ? ` · ${s.publication_date}` : ""}</div>
                                            )}
                                            {s.citation_text && <div className="mt-1 text-xs text-graphite">{s.citation_text}</div>}
                                        </div>
                                        <ConfidenceBadge level={s.reliability_level} />
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </Section>

                <Section title="Connected" icon={BookOpenCheck} testid="section-related">
                    {Object.entries(related_by_type || {}).map(([type, items]) => (
                        items.length > 0 && (
                            <div key={type} className="mb-6">
                                <div className="mb-3 flex items-center gap-2">
                                    {(() => {
                                        const Icon = ENTITY_TYPE_ICON[type] || Layers;
                                        return <Icon className="h-4 w-4 text-graphite" strokeWidth={1.5} />;
                                    })()}
                                    <h3 className="lm-label">{ENTITY_TYPE_LABEL[type] || type}</h3>
                                </div>
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                    {items.map((r) => <EntityCard key={r.id} entity={r} />)}
                                </div>
                            </div>
                        )
                    ))}
                </Section>

                {collections.length > 0 && (
                    <Section title="In Collections" icon={Layers} testid="section-collections">
                        <div className="flex flex-wrap gap-2">
                            {collections.map((c) => (
                                <Link key={c.id} to={`/collections/${c.slug}`} className="lm-chip" data-testid={`collection-chip-${c.slug}`}>
                                    {c.title}
                                </Link>
                            ))}
                        </div>
                    </Section>
                )}

                <div className="mt-12 flex flex-col items-start gap-4 rounded-3xl border border-linen bg-parchment/70 p-6 sm:flex-row sm:items-center sm:justify-between">
                    <p className="max-w-xl text-sm text-graphite">
                        Know something more about <span className="font-serif text-ink">{entity.title}</span>?
                        Memory gets better when many minds hold it.
                    </p>
                    <Link to={`/contribute?entity=${entity.slug}`} className="lm-btn-primary" data-testid="cta-contribute">
                        Contribute
                    </Link>
                </div>
            </div>

            {editing && (
                <EditEntityModal
                    entity={entity}
                    onClose={() => setEditing(false)}
                    onSaved={load}
                />
            )}
            {connecting && (
                <NewRelationshipModal
                    source={entity}
                    onClose={() => setConnecting(false)}
                    onCreated={load}
                />
            )}
        </article>
    );
}
