import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Award, Sparkles } from "lucide-react";
import { api } from "../lib/api";

const ALL_BADGES = [
    { id: "Source Finder", note: "Adds reliable sources" },
    { id: "Memory Keeper", note: "Records stories and reflections" },
    { id: "Context Builder", note: "Adds new entities thoughtfully" },
    { id: "Careful Editor", note: "Corrections and improvements" },
    { id: "Community Curator", note: "Creates meaningful collections" },
    { id: "Rabbit Hole Explorer", note: "Follows curiosity deeply" },
    { id: "Bridge Builder", note: "Connects entities meaningfully" },
];

export default function Profile() {
    const [me, setMe] = useState(null);
    const [contribs, setContribs] = useState([]);
    const [collections, setCollections] = useState([]);

    useEffect(() => {
        api.me().then(setMe);
        api.listContributions().then(setContribs);
        api.listCollections().then(setCollections);
    }, []);

    if (!me) return <p className="p-10 italic text-graphite" data-testid="profile-loading">Gathering you…</p>;

    const earned = new Set(me.badges || []);
    const myCollections = collections.filter((c) => c.created_by === me.id);

    return (
        <section className="mx-auto max-w-5xl px-5 py-10 sm:px-8" data-testid="page-profile">
            <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <div className="flex items-center gap-4">
                        <div
                            className="flex h-20 w-20 items-center justify-center rounded-full font-serif text-3xl text-white shadow-soft"
                            style={{ background: "linear-gradient(135deg,#9B6A45 0%,#6B482D 100%)" }}
                            data-testid="profile-avatar"
                        >
                            {me.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
                        </div>
                        <div>
                            <span className="lm-label">Librarian</span>
                            <h1 className="mt-1 font-serif text-4xl leading-tight text-ink">{me.name}</h1>
                            <p className="mt-1 text-sm text-graphite">{me.email}</p>
                        </div>
                    </div>
                    {me.bio && (
                        <p className="mt-5 max-w-2xl font-serif text-xl italic leading-snug text-graphite">
                            {me.bio}
                        </p>
                    )}
                </div>
                <div className="rounded-3xl border border-linen bg-white px-6 py-4 shadow-soft" data-testid="profile-points">
                    <div className="flex items-center gap-2 text-brass">
                        <Sparkles className="h-4 w-4" strokeWidth={1.5} />
                        <span className="lm-label">Reputation</span>
                    </div>
                    <div className="mt-1 font-serif text-4xl text-ink">{me.points}</div>
                    <div className="text-xs text-graphite">careful points</div>
                </div>
            </div>

            {/* Badges */}
            <section className="mt-12" data-testid="profile-badges-section">
                <div className="mb-4 flex items-center gap-2">
                    <Award className="h-4 w-4 text-brass" strokeWidth={1.5} />
                    <h2 className="font-serif text-2xl text-ink">Badges</h2>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {ALL_BADGES.map((b, i) => {
                        const on = earned.has(b.id);
                        return (
                            <div
                                key={b.id}
                                data-testid={`badge-${b.id.toLowerCase().replace(/\s+/g, "-")}`}
                                className={`rounded-2xl border p-4 transition-all ${
                                    on
                                        ? "border-brass/30 bg-white shadow-stamp"
                                        : "border-linen bg-parchment/40 opacity-60"
                                }`}
                                style={{ transform: on ? `rotate(${(i % 2 === 0 ? -1 : 1) * 1.2}deg)` : "none" }}
                            >
                                <div className="font-serif text-base text-ink">{b.id}</div>
                                <div className="mt-1 text-xs text-graphite">{b.note}</div>
                            </div>
                        );
                    })}
                </div>
            </section>

            {/* Contributions */}
            <section className="mt-12" data-testid="profile-contributions-section">
                <h2 className="mb-4 font-serif text-2xl text-ink">Recent contributions</h2>
                {contribs.length === 0 ? (
                    <p className="italic text-graphite">None yet. <Link to="/contribute" className="underline">Add one</Link>.</p>
                ) : (
                    <ul className="divide-y divide-linen overflow-hidden rounded-2xl border border-linen bg-white">
                        {contribs.slice(0, 20).map((c) => (
                            <li key={c.id} className="p-4" data-testid={`contrib-item-${c.id}`}>
                                <div className="text-[11px] uppercase tracking-[0.2em] text-graphite">
                                    {c.contribution_type} · {c.status}
                                </div>
                                <div className="font-serif text-lg text-ink">{c.title || "(untitled)"}</div>
                                {c.body && <p className="mt-1 line-clamp-2 text-sm text-graphite">{c.body}</p>}
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {/* Collections */}
            <section className="mt-12" data-testid="profile-collections-section">
                <h2 className="mb-4 font-serif text-2xl text-ink">Collections you've started</h2>
                {myCollections.length === 0 ? (
                    <p className="italic text-graphite">None yet.</p>
                ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {myCollections.map((c) => (
                            <Link
                                key={c.id}
                                to={`/collections/${c.slug}`}
                                className="lm-card-interactive block"
                                data-testid={`profile-collection-${c.slug}`}
                            >
                                <div className="font-serif text-lg text-ink">{c.title}</div>
                                <div className="mt-1 line-clamp-2 text-sm text-graphite">{c.description}</div>
                            </Link>
                        ))}
                    </div>
                )}
            </section>
        </section>
    );
}
