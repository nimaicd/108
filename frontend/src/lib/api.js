import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const http = axios.create({
    baseURL: API,
    headers: { "Content-Type": "application/json" },
    withCredentials: true,
});

// Format FastAPI 422 errors that come as arrays of {msg,...} into a string.
export function formatApiError(err, fallback = "Something went wrong.") {
    const detail = err?.response?.data?.detail;
    if (detail == null) return err?.message || fallback;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail))
        return detail.map((e) => (e && typeof e.msg === "string" ? e.msg : JSON.stringify(e))).join(" ");
    if (detail && typeof detail.msg === "string") return detail.msg;
    return String(detail);
}

export const api = {
    me: () => http.get("/me").then((r) => r.data),
    bootstrap: () => http.get("/bootstrap").then((r) => r.data),
    listEntities: (params) => http.get("/entities", { params }).then((r) => r.data),
    getEntity: (slug) => http.get(`/entities/${slug}`).then((r) => r.data),
    getGraph: (slug, limit = 48) =>
        http.get(`/entities/${slug}/graph`, { params: { limit } }).then((r) => r.data),
    createEntity: (body) => http.post("/entities", body).then((r) => r.data),
    patchEntity: (id, body) => http.patch(`/entities/${id}`, body).then((r) => r.data),
    listCollections: () => http.get("/collections").then((r) => r.data),
    getCollection: (slug) => http.get(`/collections/${slug}`).then((r) => r.data),
    createCollection: (body) => http.post("/collections", body).then((r) => r.data),
    addCollectionItem: (cid, body) =>
        http.post(`/collections/${cid}/items`, body).then((r) => r.data),
    reorderCollection: (cid, entity_ids) =>
        http.patch(`/collections/${cid}/reorder`, { entity_ids }).then((r) => r.data),
    createStory: (body) => http.post("/stories", body).then((r) => r.data),
    createSource: (body) => http.post("/sources", body).then((r) => r.data),
    createRelationship: (body) => http.post("/relationships", body).then((r) => r.data),
    createContribution: (body) => http.post("/contributions", body).then((r) => r.data),
    listContributions: (user_id) =>
        http.get("/contributions", { params: { user_id } }).then((r) => r.data),
    search: (q) => http.get("/search", { params: { q } }).then((r) => r.data),

    // auth
    register: (body) => http.post("/auth/register", body).then((r) => r.data),
    login: (body) => http.post("/auth/login", body).then((r) => r.data),
    logout: () => http.post("/auth/logout").then((r) => r.data),
    authMe: () => http.get("/auth/me").then((r) => r.data),

    // bookmarks
    addBookmark: (eid) => http.post(`/bookmarks/${eid}`).then((r) => r.data),
    removeBookmark: (eid) => http.delete(`/bookmarks/${eid}`).then((r) => r.data),
    saved: () => http.get("/me/saved").then((r) => r.data),

    // upload
    uploadFile: (file) => {
        const fd = new FormData();
        fd.append("file", file);
        return http
            .post("/upload", fd, { headers: { "Content-Type": "multipart/form-data" } })
            .then((r) => r.data);
    },
};

// Resolve a possibly-relative URL from upload (`/api/files/...`) to absolute.
export function fileUrl(u) {
    if (!u) return null;
    if (u.startsWith("http")) return u;
    if (u.startsWith("/api/")) return `${BACKEND_URL}${u}`;
    return u;
}

