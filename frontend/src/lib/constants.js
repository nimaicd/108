import {
    User, MapPin, BookOpen, Calendar, Box, Lightbulb,
    Feather, Quote, Layers,
} from "lucide-react";

export const ENTITY_TYPES = [
    { value: "all", label: "All", icon: Layers },
    { value: "person", label: "People", icon: User },
    { value: "place", label: "Places", icon: MapPin },
    { value: "book", label: "Books", icon: BookOpen },
    { value: "event", label: "Events", icon: Calendar },
    { value: "idea", label: "Ideas", icon: Lightbulb },
    { value: "object", label: "Objects", icon: Box },
    { value: "story", label: "Stories", icon: Feather },
    { value: "source", label: "Sources", icon: Quote },
];

export const ENTITY_TYPE_LABEL = ENTITY_TYPES.reduce((acc, t) => {
    acc[t.value] = t.label;
    return acc;
}, {});

export const ENTITY_TYPE_ICON = ENTITY_TYPES.reduce((acc, t) => {
    acc[t.value] = t.icon;
    return acc;
}, {});

export const CONFIDENCE = {
    verified: { label: "Verified", bg: "#E6EDE8", text: "#3B4A3E", dot: "#4A5D4E" },
    likely: { label: "Likely", bg: "#F0F2E9", text: "#5A6648", dot: "#899974" },
    oral_testimony: { label: "Oral testimony", bg: "#F5EFEA", text: "#6B482D", dot: "#9B6A45" },
    disputed: { label: "Disputed", bg: "#F5E9E9", text: "#753535", dot: "#9C4E4E" },
    personal_reflection: { label: "Personal reflection", bg: "#EBEFF2", text: "#485A66", dot: "#6B818C" },
    unknown: { label: "Unknown", bg: "#EFEEEB", text: "#615E58", dot: "#A9A59C" },
};

// Default gradients for entities that don't have their own
export const TYPE_GRADIENTS = {
    person: ["#D9B38C", "#9B6A45"],
    place: ["#B6C7CC", "#546E74"],
    book: ["#EDE7D7", "#A79F88"],
    event: ["#E5D5C0", "#8C6E54"],
    idea: ["#A8BBA2", "#4A5D4E"],
    object: ["#E8C4B9", "#B07A6B"],
    story: ["#C6C199", "#7B7442"],
    source: ["#F0ECE1", "#C7BFA9"],
    collection: ["#9DA88A", "#556052"],
};

export const RING_RATIOS = [1.0, 0.72, 0.52, 0.37, 0.27];
