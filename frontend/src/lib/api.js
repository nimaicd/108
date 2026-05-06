import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const http = axios.create({
    baseURL: API,
    headers: { "Content-Type": "application/json" },
});

export const api = {
    me: () => http.get("/me").then((r) => r.data),
    bootstrap: () => http.get("/bootstrap").then((r) => r.data),
    listEntities: (params) =>
        http.get("/entities", { params }).then((r) => r.data),
    getEntity: (slug) => http.get(`/entities/${slug}`).then((r) => r.data),
    getGraph: (slug, limit = 48) =>
        http
            .get(`/entities/${slug}/graph`, { params: { limit } })
            .then((r) => r.data),
    createEntity: (body) => http.post("/entities", body).then((r) => r.data),
    listCollections: () => http.get("/collections").then((r) => r.data),
    getCollection: (slug) =>
        http.get(`/collections/${slug}`).then((r) => r.data),
    createCollection: (body) =>
        http.post("/collections", body).then((r) => r.data),
    createStory: (body) => http.post("/stories", body).then((r) => r.data),
    createSource: (body) => http.post("/sources", body).then((r) => r.data),
    createContribution: (body) =>
        http.post("/contributions", body).then((r) => r.data),
    listContributions: (user_id) =>
        http.get("/contributions", { params: { user_id } }).then((r) => r.data),
    search: (q) =>
        http.get("/search", { params: { q } }).then((r) => r.data),
};
