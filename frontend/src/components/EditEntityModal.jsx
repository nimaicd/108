import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { CONFIDENCE } from "../lib/constants";
import { api } from "../lib/api";
import { toast } from "sonner";
import ImageUploader from "./ImageUploader";

export default function EditEntityModal({ entity, onClose, onSaved }) {
    const [title, setTitle] = useState(entity.title);
    const [shortDesc, setShortDesc] = useState(entity.short_description || "");
    const [longDesc, setLongDesc] = useState(entity.long_description || "");
    const [imageUrl, setImageUrl] = useState(entity.image_url || null);
    const [confidence, setConfidence] = useState(entity.confidence_level || "likely");
    const [editNote, setEditNote] = useState("");
    const [tagsInput, setTagsInput] = useState((entity.tags || []).join(", "));
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const onKey = (e) => { if (e.key === "Escape") onClose(); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    const submit = async () => {
        setBusy(true);
        try {
            const tags = tagsInput.split(",").map((t) => t.trim()).filter(Boolean);
            await api.patchEntity(entity.id, {
                title, short_description: shortDesc, long_description: longDesc,
                image_url: imageUrl, confidence_level: confidence,
                tags, edit_note: editNote,
            });
            toast.success("Saved. Logged as a contribution.");
            onSaved?.();
            onClose();
        } catch { toast.error("Could not save."); }
        finally { setBusy(false); }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/40 p-4" data-testid="edit-entity-modal">
            <div className="my-10 w-full max-w-xl rounded-3xl bg-white p-6 shadow-glass sm:p-8">
                <div className="mb-4 flex items-center justify-between">
                    <div>
                        <span className="lm-label">Editing</span>
                        <h3 className="font-serif text-2xl text-ink">{entity.title}</h3>
                    </div>
                    <button onClick={onClose} data-testid="edit-entity-close" type="button">
                        <X className="h-5 w-5" strokeWidth={1.5} />
                    </button>
                </div>

                <div className="space-y-4">
                    <label className="block">
                        <span className="lm-label">Title</span>
                        <input
                            className="mt-2 w-full rounded-xl border border-linen bg-paper px-4 py-2.5 font-serif text-lg outline-none focus:border-sage"
                            value={title} onChange={(e) => setTitle(e.target.value)}
                            data-testid="edit-title-input"
                        />
                    </label>
                    <label className="block">
                        <span className="lm-label">Short description</span>
                        <input
                            className="mt-2 w-full rounded-xl border border-linen bg-paper px-4 py-2.5 outline-none focus:border-sage"
                            value={shortDesc} onChange={(e) => setShortDesc(e.target.value)}
                            data-testid="edit-short-input"
                        />
                    </label>
                    <label className="block">
                        <span className="lm-label">Long description</span>
                        <textarea
                            className="mt-2 h-32 w-full rounded-xl border border-linen bg-paper px-4 py-3 text-sm outline-none focus:border-sage"
                            value={longDesc} onChange={(e) => setLongDesc(e.target.value)}
                            data-testid="edit-long-input"
                        />
                    </label>
                    <label className="block">
                        <span className="lm-label">Tags (comma-separated)</span>
                        <input
                            className="mt-2 w-full rounded-xl border border-linen bg-paper px-4 py-2.5 text-sm outline-none focus:border-sage"
                            value={tagsInput} onChange={(e) => setTagsInput(e.target.value)}
                            data-testid="edit-tags-input"
                        />
                    </label>
                    <ImageUploader value={imageUrl} onChange={setImageUrl} label="Cover image" testid="edit-image-uploader" />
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
                                    data-testid={`edit-confidence-${k}`}
                                >
                                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: v.dot }} />
                                    {v.label}
                                </button>
                            ))}
                        </div>
                    </label>
                    <label className="block">
                        <span className="lm-label">Edit note (why this change?)</span>
                        <input
                            className="mt-2 w-full rounded-xl border border-linen bg-paper px-4 py-2.5 text-sm outline-none focus:border-sage"
                            value={editNote} onChange={(e) => setEditNote(e.target.value)}
                            placeholder="Optional — this is logged as a contribution"
                            data-testid="edit-note-input"
                        />
                    </label>
                </div>

                <div className="mt-6 flex justify-end gap-2">
                    <button className="lm-btn-secondary" onClick={onClose} data-testid="edit-cancel-btn">Cancel</button>
                    <button className="lm-btn-primary" onClick={submit} disabled={busy || !title.trim()} data-testid="edit-save-btn">
                        {busy ? "Saving…" : "Save"}
                    </button>
                </div>
            </div>
        </div>
    );
}
