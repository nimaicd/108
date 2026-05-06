import { useRef, useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { api, fileUrl } from "../lib/api";
import { toast } from "sonner";

/**
 * <ImageUploader value="/api/files/..." onChange={(url) => ...} />
 * - value is the storage URL (relative or absolute) currently set
 * - onChange receives the new public URL after upload
 */
export default function ImageUploader({ value, onChange, label = "Image", testid = "image-uploader" }) {
    const inputRef = useRef(null);
    const [busy, setBusy] = useState(false);
    const preview = fileUrl(value);

    const handleFile = async (file) => {
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {
            toast.error("File too large (max 5 MB).");
            return;
        }
        setBusy(true);
        try {
            const res = await api.uploadFile(file);
            onChange(res.url);
            toast.success("Uploaded.");
        } catch (e) {
            toast.error("Upload failed.");
        } finally {
            setBusy(false);
        }
    };

    return (
        <div data-testid={testid}>
            <span className="lm-label">{label}</span>
            <div className="mt-2 flex items-center gap-4">
                <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="lm-btn-secondary"
                    disabled={busy}
                    data-testid={`${testid}-pick-btn`}
                >
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} /> : <ImagePlus className="h-4 w-4" strokeWidth={1.5} />}
                    {busy ? "Uploading…" : "Choose image"}
                </button>
                {preview && (
                    <div
                        className="h-16 w-16 rounded-full border border-linen bg-cover bg-center"
                        style={{ backgroundImage: `url(${preview})` }}
                        data-testid={`${testid}-preview`}
                    />
                )}
                {value && (
                    <button
                        type="button"
                        className="text-xs text-graphite underline hover:text-ink"
                        onClick={() => onChange(null)}
                        data-testid={`${testid}-clear-btn`}
                    >
                        Remove
                    </button>
                )}
            </div>
            <input
                ref={inputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => handleFile(e.target.files?.[0])}
                data-testid={`${testid}-input`}
            />
        </div>
    );
}
