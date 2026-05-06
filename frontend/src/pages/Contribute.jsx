import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { PlusCircle, Feather, Quote, Link2, Edit3 } from "lucide-react";
import { api } from "../lib/api";
import { ENTITY_TYPES, CONFIDENCE } from "../lib/constants";
import { toast } from "sonner";
import { useAuth } from "../lib/AuthContext";

const CONTRIBUTION_TYPES = [
    { value: "entity", label: "A new entity", icon: PlusCircle, hint: "A person, place, book, event, idea, object" },
    { value: "story", label: "A story or reflection", icon: Feather, hint: "Memory, anecdote, personal take" },
    { value: "source", label: "A source", icon: Quote, hint: "A book, article, archive, interview" },
    { value: "relationship", label: "A relationship", icon: Link2, hint: "Connect two entities you've seen" },
    { value: "correction", label: "A correction", icon: Edit3, hint: "Fix or improve something" },
];

export default function Contribute() {
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const isAuthed = user && user.id !== "system-archive";
    const [entities, setEntities] = useState([]);

    const [step, setStep] = useState(1);
    const [type, setType] = useState("story");
    const [entitySlug, setEntitySlug] = useState(params.get("entity") || "");
    const [entityType, setEntityType] = useState("person");
    const [title, setTitle] = useState("");
    const [body, setBody] = useState("");
    const [sourceUrl, setSourceUrl] = useState("");
    const [confidence, setConfidence] = useState("likely");
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        api.listEntities({ limit: 200 }).then(setEntities).catch(() => {});
    }, []);

    const submit = async () => {
        if (!isAuthed) {
            toast("Sign in to publish a contribution.");
            navigate(`/login?next=/contribute`);
            return;
        }
        setBusy(true);
        try {
            if (type === "entity") {
                await api.createEntity({
                    title, type: entityType,
                    short_description: body, confidence_level: confidence,
                });
                toast.success("Entity added — unverified, but published.");
            } else {
                const entity = entities.find((e) => e.slug === entitySlug);
                await api.createContribution({
                    contribution_type: type,
                    title, body,
                    entity_id: entity?.id,
                    source_url: sourceUrl || null,
                    confidence_level: confidence,
                });
                toast.success("Thank you — your contribution is public.");
            }
            navigate("/profile");
        } catch { toast.error("Could not submit."); }
        finally { setBusy(false); }
    };

    return (
        <section className="mx-auto max-w-3xl px-5 py-10 sm:px-8" data-testid="page-contribute">
            <span className="lm-label">Contribute</span>
            <h1 className="mt-2 font-serif text-4xl leading-none text-ink sm:text-5xl lg:text-6xl">
                A small gift to the archive
            </h1>
            <p className="mt-4 max-w-2xl text-graphite">
                Contributions publish immediately as <em>unverified</em>. The community, over time, promotes good ones to "likely" or "verified."
            </p>

            {/* Step 1: pick type */}
            {step === 1 && (
                <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2" data-testid="contribute-step-1">
                    {CONTRIBUTION_TYPES.map((ct) => (
                        <button
                            key={ct.value}
                            onClick={() => { setType(ct.value); setStep(2); }}
                            data-testid={`contrib-type-${ct.value}`}
                            className="lm-card-interactive flex items-start gap-4 text-left"
                            type="button"
                        >
                            <ct.icon className="mt-1 h-5 w-5 text-brass" strokeWidth={1.5} />
                            <div>
                                <div className="font-serif text-xl text-ink">{ct.label}</div>
                                <div className="mt-1 text-sm text-graphite">{ct.hint}</div>
                            </div>
                        </button>
                    ))}
                </div>
            )}

            {/* Step 2: form */}
            {step === 2 && (
                <div className="mt-10 space-y-5" data-testid="contribute-step-2">
                    <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="text-sm text-graphite hover:text-ink"
                        data-testid="contrib-back-btn"
                    >
                        ← Choose a different type
                    </button>

                    {type === "entity" ? (
                        <>
                            <label className="block">
                                <span className="lm-label">Entity type</span>
                                <select
                                    className="mt-2 w-full rounded-xl border border-linen bg-white px-4 py-2.5 text-sm"
                                    value={entityType}
                                    onChange={(e) => setEntityType(e.target.value)}
                                    data-testid="contrib-entity-type-select"
                                >
                                    {ENTITY_TYPES.filter(t => !["all", "source", "story", "collection"].includes(t.value)).map((t) => (
                                        <option key={t.value} value={t.value}>{t.label}</option>
                                    ))}
                                </select>
                            </label>
                        </>
                    ) : (
                        <label className="block">
                            <span className="lm-label">Entity it's about (optional)</span>
                            <select
                                className="mt-2 w-full rounded-xl border border-linen bg-white px-4 py-2.5 text-sm"
                                value={entitySlug}
                                onChange={(e) => setEntitySlug(e.target.value)}
                                data-testid="contrib-entity-select"
                            >
                                <option value="">— none —</option>
                                {entities.map((e) => (
                                    <option key={e.id} value={e.slug}>{e.title} · {e.type}</option>
                                ))}
                            </select>
                        </label>
                    )}

                    <label className="block">
                        <span className="lm-label">Title</span>
                        <input
                            className="mt-2 w-full rounded-xl border border-linen bg-white px-4 py-2.5 font-serif text-lg outline-none focus:border-sage"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            data-testid="contrib-title-input"
                        />
                    </label>

                    <label className="block">
                        <span className="lm-label">Body</span>
                        <textarea
                            className="mt-2 h-40 w-full rounded-xl border border-linen bg-white px-4 py-3 text-sm leading-relaxed outline-none focus:border-sage"
                            placeholder="A few careful sentences."
                            value={body}
                            onChange={(e) => setBody(e.target.value)}
                            data-testid="contrib-body-input"
                        />
                    </label>

                    {type !== "entity" && (
                        <label className="block">
                            <span className="lm-label">Source URL (optional)</span>
                            <input
                                className="mt-2 w-full rounded-xl border border-linen bg-white px-4 py-2.5 text-sm outline-none focus:border-sage"
                                placeholder="https://…"
                                value={sourceUrl}
                                onChange={(e) => setSourceUrl(e.target.value)}
                                data-testid="contrib-source-url-input"
                            />
                        </label>
                    )}

                    <label className="block">
                        <span className="lm-label">Confidence</span>
                        <div className="mt-2 flex flex-wrap gap-2">
                            {Object.entries(CONFIDENCE).map(([k, v]) => (
                                <button
                                    key={k}
                                    type="button"
                                    onClick={() => setConfidence(k)}
                                    data-active={confidence === k}
                                    className="lm-chip"
                                    data-testid={`contrib-confidence-${k}`}
                                >
                                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: v.dot }} />
                                    {v.label}
                                </button>
                            ))}
                        </div>
                    </label>

                    <div className="flex justify-end gap-2 pt-4">
                        <button
                            className="lm-btn-primary"
                            onClick={submit}
                            disabled={busy || !title.trim()}
                            data-testid="contrib-submit-btn"
                        >
                            {busy ? "Submitting…" : "Publish"}
                        </button>
                    </div>
                </div>
            )}
        </section>
    );
}
