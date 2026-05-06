import { useEffect, useMemo, useRef, useState } from "react";
import EntityCircle from "./EntityCircle";
import { RING_RATIOS } from "../lib/constants";

/**
 * Honeycomb explorer.
 * Lays out a focus circle at center + rings of related entities around it.
 * Supports horizontal/vertical scroll inside a constrained viewport.
 *
 * props:
 *   focus: entity (required)
 *   related: array of entities (ordered by relevance)
 *   onSelect: function(entity)
 */
export default function Honeycomb({ focus, related = [], onSelect }) {
    const containerRef = useRef(null);
    const [dims, setDims] = useState({ width: 800, height: 600 });

    useEffect(() => {
        if (!containerRef.current) return;
        const el = containerRef.current;
        const resize = () => {
            setDims({ width: el.clientWidth, height: el.clientHeight });
        };
        resize();
        const ro = new ResizeObserver(resize);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    // Center the scroll on the focus circle whenever layout changes.
    // NOTE: this must live AFTER the `layout` useMemo below to avoid TDZ errors.

    const layout = useMemo(() => {
        const cx = dims.width / 2;
        const cy = dims.height / 2;

        // Focus size — responsive to viewport shorter dim
        const short = Math.min(dims.width, dims.height);
        const focusSize = Math.max(140, Math.min(220, short * 0.38));

        // Rings: counts and relative orbit radii
        const ringCounts = [6, 12, 18, 12]; // ring1..outer (renamed outer = ring4)
        const ringRatios = [RING_RATIOS[1], RING_RATIOS[2], RING_RATIOS[3], RING_RATIOS[4]];
        const baseOrbit = focusSize / 2;
        // Orbit radii grow in steady increments accounting for child diameter
        const orbits = [
            baseOrbit + focusSize * 0.55, // ring1
            baseOrbit + focusSize * 1.10, // ring2
            baseOrbit + focusSize * 1.65, // ring3
            baseOrbit + focusSize * 2.20, // ring4 outer
        ];

        const nodes = [{
            entity: focus,
            x: cx,
            y: cy,
            size: focusSize,
            isFocus: true,
            key: `focus-${focus.id}`,
        }];

        let idx = 0;
        ringCounts.forEach((count, ring) => {
            const ratio = ringRatios[ring];
            const size = focusSize * ratio;
            const orbit = orbits[ring];
            // slight rotation per ring for honeycomb feel
            const offset = (ring % 2 === 0 ? 0 : Math.PI / count);
            for (let i = 0; i < count; i++) {
                if (idx >= related.length) break;
                const entity = related[idx];
                idx++;
                const angle = offset + (i / count) * Math.PI * 2;
                const x = cx + Math.cos(angle) * orbit;
                const y = cy + Math.sin(angle) * orbit;
                nodes.push({
                    entity, x, y, size, isFocus: false,
                    key: `r${ring}-${entity.id}`,
                });
            }
        });

        // required canvas extends
        const pad = focusSize;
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
    }, [focus, related, dims]);

    // Center the scroll on the focus circle whenever layout changes.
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
            setTimeout(center, 250);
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
                style={{
                    width: layout.canvasWidth,
                    height: layout.canvasHeight,
                }}
            >
                {/* soft concentric guides */}
                <svg
                    className="pointer-events-none absolute inset-0 h-full w-full"
                    aria-hidden="true"
                >
                    {[0.55, 1.1, 1.65, 2.2].map((k, i) => (
                        <circle
                            key={i}
                            cx={layout.nodes[0].x + layout.offsetX}
                            cy={layout.nodes[0].y + layout.offsetY}
                            r={(layout.nodes[0].size / 2) + layout.nodes[0].size * k}
                            fill="none"
                            stroke="#E8E4D9"
                            strokeDasharray="2 6"
                            strokeWidth="1"
                        />
                    ))}
                </svg>

                {layout.nodes.map((n) => (
                    <div
                        key={n.key}
                        className="absolute animate-drift-in"
                        style={{
                            left: n.x + layout.offsetX - n.size / 2,
                            top: n.y + layout.offsetY - n.size / 2,
                            width: n.size,
                            height: n.size,
                            animationDelay: `${Math.random() * 250}ms`,
                        }}
                    >
                        <EntityCircle
                            entity={n.entity}
                            size={n.size}
                            isFocus={n.isFocus}
                            onClick={onSelect}
                        />
                    </div>
                ))}
            </div>
        </div>
    );
}
