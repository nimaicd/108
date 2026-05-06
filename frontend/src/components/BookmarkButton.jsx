import { useNavigate } from "react-router-dom";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { api } from "../lib/api";
import { toast } from "sonner";
import { useAuth } from "../lib/AuthContext";

export default function BookmarkButton({ entity, bookmarked, onChange }) {
    const nav = useNavigate();
    const { user } = useAuth();

    const toggle = async () => {
        if (!user) {
            toast("Sign in to save.");
            nav(`/login?next=/entity/${entity.slug}`);
            return;
        }
        try {
            if (bookmarked) {
                await api.removeBookmark(entity.id);
                toast.success("Removed from saved.");
                onChange?.(false);
            } else {
                await api.addBookmark(entity.id);
                toast.success("Saved.");
                onChange?.(true);
            }
        } catch { toast.error("Could not update."); }
    };

    return (
        <button
            type="button"
            onClick={toggle}
            className="lm-chip"
            data-testid="bookmark-btn"
            data-active={bookmarked}
            aria-pressed={bookmarked}
            title={bookmarked ? "Remove from saved" : "Save to your library"}
        >
            {bookmarked
                ? <BookmarkCheck className="h-4 w-4" strokeWidth={1.5} />
                : <Bookmark className="h-4 w-4" strokeWidth={1.5} />}
            {bookmarked ? "Saved" : "Save"}
        </button>
    );
}
