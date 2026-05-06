import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { api } from "../lib/api";
import { toast } from "sonner";

const REL_TYPES = [
    "related_to", "lived_in", "authored", "translated", "founded",
    "subject_of", "associated_with", "located_in", "influenced_by",
    "descendant_of", "parallel_to", "contains",
];

export default function NewRelationshipModal({ source, onClose, onCreated }) {
    const [allEntities, setAllEntities] = useState([]);
    const [targetSlug, setTargetSlug] = useState("");
    const [relType, setRelType] = useState("related_to");
    const [description, setDescription] = useState("");
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        api.listEntities({ limit: 300 }).then((es) =>
            setAllEntities(es.filter((e) => e.id !== source.id)));
    }, [source.id]);

    useEffect(() => {
        const onKey = (e) => { if (e.key === "Escape") onClose(); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    const submit = async () => {
        const target = allEntities.find((e) => e.slug === targetSlug);
        if (!target) return toast.error("Pick an entity to connect to.");
        setBusy(true);
        try {
            await api.createRelationship({
                source_entity_id: source.id,
                target_entity_id: target.id,
                relationship_type: relType,
                description,
            });
            toast.success("Connected.");
            onCreated?.();
            onClose();
        } catch { toast.error("Could not create connection."); }
        finally { setBusy(false); }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/40 p-4" data-testid="new-rel-modal">
            <div className="w-full max-w-xl rounded-3xl bg-white p-6 shadow-glass sm:p-8">
                <div className="mb-4 flex items-center justify-between">
                    <div>
                        <span className="lm-label">Connect</span>
                        <h3 className="font-serif text-2xl text-ink">From <em>{source.title}</em></h3>
                    </div>
                    <button onClick={onClose} data-testid="new-rel-close" type="button">
                        <X className="h-5 w-5" strokeWidth={1.5} />
                    </button>
                </div>

                <div className="space-y-4">
                    <label className="block">
                        <span className="lm-label">Connect to</span>
                        <select
                            className="mt-2 w-full rounded-xl border border-linen bg-paper px-4 py-2.5 text-sm outline-none focus:border-sage"
                            value={targetSlug}
                            onChange={(e) => setTargetSlug(e.target.value)}
                            data-testid="new-rel-target-select"
                        >
                            <option value="">— pick an entity —</option>
                            {allEntities.map((e) => (
                                <option key={e.id} value={e.slug}>{e.title} · {e.type}</option>
                            ))}
                        </select>
                    </label>

                    <label className="block">
                        <span className="lm-label">Relationship</span>
                        <select
                            className="mt-2 w-full rounded-xl border border-linen bg-paper px-4 py-2.5 text-sm outline-none focus:border-sage"
                            value={relType}
                            onChange={(e) => setRelType(e.target.value)}
                            data-testid="new-rel-type-select"
                        >
                            {REL_TYPES.map((t) => <option key={t} value={t}>{t.replace(/_/g, " ")}</option>)}
                        </select>
                    </label>

                    <label className="block">
                        <span className="lm-label">A note about this connection</span>
                        <textarea
                            className="mt-2 h-24 w-full rounded-xl border border-linen bg-paper px-4 py-3 text-sm outline-none focus:border-sage"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            data-testid="new-rel-desc-input"
                        />
                    </label>
                </div>

                <div className="mt-6 flex justify-end gap-2">
                    <button className="lm-btn-secondary" onClick={onClose} data-testid="new-rel-cancel-btn">Cancel</button>
                    <button className="lm-btn-primary" onClick={submit} disabled={busy || !targetSlug} data-testid="new-rel-submit-btn">
                        {busy ? "Connecting…" : "Create connection"}
                    </button>
                </div>
            </div>
        </div>
    );
}
