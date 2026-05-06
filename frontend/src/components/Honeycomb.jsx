import { useEffect, useMemo, useRef, useState } from "react";
import EntityCircle from "./EntityCircle";
import { RING_RATIOS } from "../lib/constants";

/**
 * Honeycomb explorer — bubbly, tightly-packed organic field.
 *
 * Tap behavior is owned by the parent: the parent receives onSelect(entity).
 *
 * Props:
 *   focus: entity (required)
 *   related: array of entities (ordered by relevance)
 *   onSelect: function(entity) — called on every tap
 *   showFocusBlurb: when true, render the title + short_description inside the focus circle
 */
export default function Honeycomb({ focus, related = [], onSelect, showFocusBlurb = false }) {
    const containerRef = useRef(null);
    const [dims, setDims] = useState({ width: 800, height: 600 });

    useEffect(() => {
        if (!containerRef.current) return;
        const el = containerRef.current;
        const resize = () => setDims({ width: el.clientWidth, height: el.clientHeight });
        resize();
        const ro = new ResizeObserver(resize);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const layout = useMemo(() => {
        const cx = dims.width / 2;
        const cy = dims.height / 2;
        const short = Math.min(dims.width, dims.height);

        // Focus is large enough to hold a blurb when zoomed
        const focusSize = Math.max(160, Math.min(260, short * (showFocusBlurb ? 0.46 : 0.40)));

        // Tighter, denser rings than before — circles nearly touch.
        // Counts grow outward to keep a bubbly look.
        const ringSpec = [
            { count: 6,  ratio: RING_RATIOS[1], orbit: focusSize * 0.92 },
            { count: 12, ratio: RING_RATIOS[2], orbit: focusSize * 1.42 },
            { count: 18, ratio: RING_RATIOS[3], orbit: focusSize * 1.86 },
            { count: 18, ratio: RING_RATIOS[4], orbit: focusSize * 2.22 },
        ];

        const nodes = [{
            entity: focus, x: cx, y: cy, size: focusSize,
            isFocus: true, key: `focus-${focus.id}`,
        }];

        let idx = 0;
        ringSpec.forEach((spec, ring) => {
            const size = focusSize * spec.ratio;
            // alternating offset rotation gives the honeycomb-ish feel
            const angleOffset = (ring % 2 === 0 ? 0 : Math.PI / spec.count);
            for (let i = 0; i < spec.count; i++) {
                if (idx >= related.length) break;
                const entity = related[idx++];
                const angle = angleOffset + (i / spec.count) * Math.PI * 2;
                const x = cx + Math.cos(angle) * spec.orbit;
                const y = cy + Math.sin(angle) * spec.orbit;
                nodes.push({
                    entity, x, y, size, isFocus: false,
                    key: `r${ring}-${entity.id}`,
                });
            }
        });

        const pad = focusSize * 0.6;
        const minX = Math.min(...nodes.map((n) => n.x - n.size / 2)) - pad;
        const maxX = Math.max(...nodes.map((n) => n.x + n.size / 2)) + pad;
        const minY = Math.min(...nodes.map((n) => n.y - n.size / 2)) - pad;
        const maxY = Math.max(...nodes.map((n) => n.y + n.size / 2)) + pad;

        return {
            nodes,
            canvasWidth: Math.max(maxX - minX, dims.width),
            canvasHeight: Math.max(maxY - minY, dims.height),
            offsetX: -minX,
            offsetY: -minY,
        };
    }, [focus, related, dims, showFocusBlurb]);

    // Center scroll on the focus circle whenever layout changes
    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const center = () => {
            const focusX = layout.nodes[0].x + layout.offsetX;
            const focusY = layout.nodes[0].y + layout.offsetY;
            el.scrollLeft = focusX - el.clientWidth / 2;
            el.scrollTop = focusY - el.clientHeight / 2;
        };
        const id = requestAnimationFrame(() => {
            center();
            setTimeout(center, 220);
        });
        return () => cancelAnimationFrame(id);
    }, [focus?.id, layout]);

    return (
        <div
            ref={containerRef}
            className="relative h-full w-full overflow-auto no-scrollbar"
            data-testid="honeycomb-container"
        >
            <div
                className="relative"
                style={{ width: layout.canvasWidth, height: layout.canvasHeight }}
            >
                {layout.nodes.map((n) => (
                    <div
                        key={n.key}
                        className="absolute animate-drift-in"
                        style={{
                            left: n.x + layout.offsetX - n.size / 2,
                            top: n.y + layout.offsetY - n.size / 2,
                            width: n.size,
                            height: n.size,
                            animationDelay: `${Math.random() * 220}ms`,
                        }}
                    >
                        <EntityCircle
                            entity={n.entity}
                            size={n.size}
                            isFocus={n.isFocus}
                            showBlurb={n.isFocus && showFocusBlurb}
                            onClick={onSelect}
                        />
                    </div>
                ))}
            </div>
        </div>
    );
}
