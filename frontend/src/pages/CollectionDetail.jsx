import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Layers, GripVertical, Pencil, Check, X as XIcon } from "lucide-react";
import {
    DndContext, closestCenter, KeyboardSensor, PointerSensor,
    TouchSensor, useSensor, useSensors,
} from "@dnd-kit/core";
import {
    arrayMove, SortableContext, sortableKeyboardCoordinates,
    rectSortingStrategy, useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { api, fileUrl } from "../lib/api";
import EntityCard from "../components/EntityCard";
import { TYPE_GRADIENTS, ENTITY_TYPE_LABEL } from "../lib/constants";
import { useAuth } from "../lib/AuthContext";
import { toast } from "sonner";

function SortableEntityCard({ entity }) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
        useSortable({ id: entity.id });
    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 30 : 0,
        opacity: isDragging ? 0.85 : 1,
    };
    const gradient = entity.gradient || TYPE_GRADIENTS[entity.type] || ["#EDE7D7", "#A79F88"];
    const cover = fileUrl(entity.image_url);
    return (
        <div
            ref={setNodeRef}
            style={style}
            className="relative"
            data-testid={`sortable-item-${entity.slug}`}
        >
            <article className="lm-card overflow-hidden p-0 ring-2 ring-brass/30">
                <div
                    className="relative h-40 w-full overflow-hidden"
                    style={{
                        backgroundImage: cover
                            ? `url(${cover})`
                            : `linear-gradient(135deg, ${gradient[0]} 0%, ${gradient[1]} 100%)`,
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                    }}
                >
                    <span
                        className="absolute inset-0"
                        style={{
                            background:
                                "linear-gradient(to top, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0) 55%)",
                        }}
                    />
                    <span className="absolute left-4 top-4 inline-flex rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] uppercase tracking-[0.2em] text-ink">
                        {ENTITY_TYPE_LABEL[entity.type]}
                    </span>
                    <button
                        {...attributes}
                        {...listeners}
                        type="button"
                        aria-label="Drag to reorder"
                        data-testid={`drag-handle-${entity.slug}`}
                        className="absolute right-3 top-3 inline-flex h-9 w-9 cursor-grab items-center justify-center rounded-full bg-white/90 text-ink shadow-soft active:cursor-grabbing"
                    >
                        <GripVertical className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                </div>
                <div className="p-5">
                    <h3 className="font-serif text-xl leading-tight text-ink">{entity.title}</h3>
                    {entity.short_description && (
                        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-graphite">
                            {entity.short_description}
                        </p>
                    )}
                </div>
            </article>
        </div>
    );
}

export default function CollectionDetail() {
    const { slug } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const isAuthed = user && user.id !== "system-archive";
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    const [editMode, setEditMode] = useState(false);
    const [order, setOrder] = useState([]); // entity objects, kept in order during edit
    const [savedOrder, setSavedOrder] = useState([]); // for cancel
    const [savingReorder, setSavingReorder] = useState(false);

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
    );

    const load = () => {
        setLoading(true);
        api.getCollection(slug)
            .then((d) => {
                setData(d);
                setOrder(d.entities);
                setSavedOrder(d.entities);
            })
            .catch(() => toast.error("Could not open this collection."))
            .finally(() => setLoading(false));
    };
    useEffect(() => { load(); /* eslint-disable-next-line */ }, [slug]);

    const handleDragEnd = (event) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;
        setOrder((items) => {
            const oldIdx = items.findIndex((i) => i.id === active.id);
            const newIdx = items.findIndex((i) => i.id === over.id);
            if (oldIdx < 0 || newIdx < 0) return items;
            return arrayMove(items, oldIdx, newIdx);
        });
    };

    const startEdit = () => {
        if (!isAuthed) {
            toast("Sign in to reorder.");
            navigate(`/login?next=/collections/${slug}`);
            return;
        }
        setSavedOrder(order);
        setEditMode(true);
    };

    const cancelEdit = () => {
        setOrder(savedOrder);
        setEditMode(false);
    };

    const saveOrder = async () => {
        setSavingReorder(true);
        try {
            await api.reorderCollection(data.collection.id, order.map((e) => e.id));
            setSavedOrder(order);
            setEditMode(false);
            toast.success("New order saved.");
            // Refresh from server so positions on the wire match what we render
            load();
        } catch (e) {
            if (e?.response?.status === 401) {
                toast("Sign in to reorder.");
                navigate(`/login?next=/collections/${slug}`);
            } else {
                toast.error("Could not save order.");
            }
        } finally {
            setSavingReorder(false);
        }
    };

    if (loading) {
        return <p className="p-10 italic text-graphite" data-testid="collection-loading">Opening the room…</p>;
    }
    if (!data) return null;
    const { collection } = data;

    return (
        <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8" data-testid={`page-collection-${collection.slug}`}>
            <button
                className="mb-6 inline-flex items-center gap-1.5 text-sm text-graphite hover:text-ink"
                onClick={() => navigate(-1)}
                data-testid="collection-back-btn"
            >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                Back
            </button>

            <header className="mb-10">
                <div className="flex items-center gap-2">
                    <Layers className="h-4 w-4 text-brass" strokeWidth={1.5} />
                    <span className="lm-label">A collection</span>
                </div>
                <h1 className="mt-2 font-serif text-4xl leading-tight text-ink sm:text-5xl lg:text-6xl">
                    {collection.title}
                </h1>
                {collection.description && (
                    <p className="mt-4 max-w-3xl font-serif text-xl italic leading-snug text-graphite">
                        {collection.description}
                    </p>
                )}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-[11px] uppercase tracking-[0.2em] text-graphite">
                        {order.length} entries
                    </div>
                    <div className="flex items-center gap-2">
                        {!editMode ? (
                            <button
                                type="button"
                                onClick={startEdit}
                                className="lm-chip"
                                data-testid="collection-edit-mode-btn"
                            >
                                <Pencil className="h-4 w-4" strokeWidth={1.5} />
                                Reorder
                            </button>
                        ) : (
                            <>
                                <button
                                    type="button"
                                    onClick={cancelEdit}
                                    className="lm-chip"
                                    data-testid="collection-cancel-reorder-btn"
                                >
                                    <XIcon className="h-4 w-4" strokeWidth={1.5} />
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={saveOrder}
                                    disabled={savingReorder}
                                    className="lm-btn-primary"
                                    data-testid="collection-save-reorder-btn"
                                >
                                    <Check className="h-4 w-4" strokeWidth={1.5} />
                                    {savingReorder ? "Saving…" : "Done"}
                                </button>
                            </>
                        )}
                    </div>
                </div>
                {editMode && (
                    <p className="mt-3 rounded-2xl border border-linen bg-parchment/70 p-3 text-sm text-graphite" data-testid="reorder-hint">
                        Drag a card by its handle to reorder. Click <strong>Done</strong> to save.
                    </p>
                )}
            </header>

            {editMode ? (
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                    <SortableContext items={order.map((e) => e.id)} strategy={rectSortingStrategy}>
                        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3" data-testid="sortable-grid">
                            {order.map((e) => <SortableEntityCard key={e.id} entity={e} />)}
                        </div>
                    </SortableContext>
                </DndContext>
            ) : (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {order.map((e) => <EntityCard key={e.id} entity={e} />)}
                </div>
            )}

            <div className="mt-12 rounded-3xl border border-linen bg-parchment/70 p-6 text-graphite">
                <p>
                    Wander from here into related rooms. Every collection on Living Memory is permeable — nothing is locked.
                </p>
                <Link to="/collections" className="lm-btn-secondary mt-4" data-testid="collections-all-btn">
                    All collections
                </Link>
            </div>
        </section>
    );
}
