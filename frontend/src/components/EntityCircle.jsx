import { useNavigate } from "react-router-dom";
import { TYPE_GRADIENTS } from "../lib/constants";
import { fileUrl } from "../lib/api";

/**
 * A circular entity node used in the honeycomb explorer.
 * `size` is a diameter in pixels. `ratio` is displayed as class for styling.
 */
export default function EntityCircle({
    entity,
    size = 120,
    isFocus = false,
    onClick,
}) {
    const navigate = useNavigate();
    const gradient = entity.gradient || TYPE_GRADIENTS[entity.type] || ["#EDE7D7", "#A79F88"];
    const imageUrl = fileUrl(entity.image_url);
    const hasImage = Boolean(imageUrl);

    const handleClick = () => {
        if (onClick) onClick(entity);
        else navigate(`/entity/${entity.slug}`);
    };

    const radius = size / 2;
    const showImageOverlay = hasImage;

    // Font-size scales with circle size
    const fontSize = Math.max(9, Math.min(18, Math.round(size * 0.12)));
    const typeFontSize = Math.max(8, Math.round(size * 0.075));

    return (
        <button
            type="button"
            onClick={handleClick}
            data-testid={`entity-circle-${entity.slug}`}
            aria-label={entity.title}
            className={`group relative rounded-full border border-linen bg-white outline-none ring-0 transition-all duration-300 hover:scale-[1.04] focus-visible:ring-2 focus-visible:ring-sage ${
                isFocus ? "shadow-glass" : "shadow-soft"
            }`}
            style={{
                width: size,
                height: size,
                backgroundImage: hasImage
                    ? `url(${imageUrl})`
                    : `linear-gradient(135deg, ${gradient[0]} 0%, ${gradient[1]} 100%)`,
                backgroundSize: "cover",
                backgroundPosition: "center",
            }}
        >
            {showImageOverlay && (
                <span
                    className="absolute inset-0 rounded-full"
                    style={{
                        background:
                            "linear-gradient(to top, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.15) 45%, rgba(0,0,0,0) 75%)",
                    }}
                />
            )}

            {size >= 56 && (
                <span
                    className="absolute inset-0 flex flex-col items-center justify-end rounded-full px-2 pb-3 text-center"
                    style={{ color: hasImage ? "#fff" : "#fff" }}
                >
                    <span
                        className="block font-serif leading-tight"
                        style={{ fontSize }}
                    >
                        {entity.title}
                    </span>
                    {size >= 90 && (
                        <span
                            className="mt-1 block uppercase tracking-[0.2em] opacity-90"
                            style={{ fontSize: typeFontSize }}
                        >
                            {entity.type}
                        </span>
                    )}
                </span>
            )}

            {size < 56 && (
                <span
                    className="absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap text-[10px] font-medium text-graphite opacity-0 transition-opacity group-hover:opacity-100"
                >
                    {entity.title}
                </span>
            )}

            {/* ring indicator dot */}
            <span
                className={`absolute -right-0.5 -top-0.5 block rounded-full border-2 border-paper transition-transform ${
                    isFocus ? "h-3 w-3 bg-brass" : "h-2 w-2 bg-sage opacity-0 group-hover:opacity-100"
                }`}
            />
        </button>
    );
}

EntityCircle.radius = (size) => size / 2;
