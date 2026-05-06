import { useNavigate } from "react-router-dom";
import { TYPE_GRADIENTS } from "../lib/constants";
import { fileUrl } from "../lib/api";

/**
 * A circular entity node used in the honeycomb explorer.
 *
 * Props:
 *  - entity: the entity to render
 *  - size: diameter in px
 *  - isFocus: this circle is currently the focused/selected one
 *  - showBlurb: when isFocus, render a short blurb inside the circle (zoom level 1)
 *  - onClick: callback(entity) when tapped
 */
export default function EntityCircle({
    entity,
    size = 120,
    isFocus = false,
    showBlurb = false,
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

    const titleSize = Math.max(9, Math.min(20, Math.round(size * 0.115)));
    const blurbSize = Math.max(8, Math.min(12, Math.round(size * 0.058)));

    const showTitle = size >= 70 || isFocus;
    const renderBlurb = isFocus && showBlurb && size >= 130;

    return (
        <button
            type="button"
            onClick={handleClick}
            data-testid={`entity-circle-${entity.slug}`}
            data-focus={isFocus}
            aria-label={entity.title}
            className={`group relative rounded-full bg-white outline-none transition-all duration-300 hover:scale-[1.03] focus-visible:ring-2 focus-visible:ring-sage ${
                isFocus ? "shadow-glass ring-1 ring-brass/40" : "shadow-soft"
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
            {hasImage && (
                <span
                    className="absolute inset-0 rounded-full"
                    style={{
                        background: renderBlurb
                            ? "linear-gradient(180deg, rgba(0,0,0,0.30) 0%, rgba(0,0,0,0.55) 100%)"
                            : "linear-gradient(to top, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.10) 50%, rgba(0,0,0,0) 80%)",
                    }}
                />
            )}

            {showTitle && (
                <span
                    className={`absolute inset-0 flex flex-col items-center justify-center rounded-full px-3 text-center text-white ${
                        renderBlurb ? "" : "justify-end pb-3"
                    }`}
                >
                    <span
                        className="block font-serif leading-tight"
                        style={{ fontSize: titleSize }}
                    >
                        {entity.title}
                    </span>
                    {renderBlurb && entity.short_description && (
                        <span
                            className="mt-2 block max-w-[78%] font-sans leading-snug opacity-95 line-clamp-4"
                            style={{ fontSize: blurbSize }}
                        >
                            {entity.short_description}
                        </span>
                    )}
                    {renderBlurb && (
                        <span
                            className="mt-3 inline-flex items-center gap-1 rounded-full border border-white/40 bg-white/15 px-2.5 py-0.5 text-[10px] uppercase tracking-[0.18em] backdrop-blur-sm"
                        >
                            tap to open
                        </span>
                    )}
                </span>
            )}

            {!showTitle && (
                <span className="pointer-events-none absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-medium text-ink opacity-0 backdrop-blur-md transition-opacity group-hover:opacity-100">
                    {entity.title}
                </span>
            )}
        </button>
    );
}
