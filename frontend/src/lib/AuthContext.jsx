import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api, formatApiError } from "./api";

const AuthCtx = createContext(null);

const SESSION_FLAG = "lm.session";

function setSessionFlag(on) {
    try {
        if (on) localStorage.setItem(SESSION_FLAG, "1");
        else localStorage.removeItem(SESSION_FLAG);
    } catch { /* ignore quota / SSR */ }
}

function hasSessionFlag() {
    try {
        return localStorage.getItem(SESSION_FLAG) === "1";
    } catch { return false; }
}

export function AuthProvider({ children }) {
    const [user, setUser] = useState(undefined);
    const [error, setError] = useState(null);

    const refresh = useCallback(async () => {
        if (!hasSessionFlag()) {
            setUser(null);
            return;
        }
        try {
            const u = await api.authMe();
            setUser(u);
        } catch {
            setUser(null);
            setSessionFlag(false);
        }
    }, []);

    useEffect(() => { refresh(); }, [refresh]);

    const login = async (email, password) => {
        setError(null);
        try {
            const { user: u } = await api.login({ email, password });
            setUser(u);
            setSessionFlag(true);
            return u;
        } catch (e) {
            const msg = formatApiError(e, "Could not sign in.");
            setError(msg);
            throw new Error(msg);
        }
    };

    const register = async (name, email, password, bio = "") => {
        setError(null);
        try {
            const { user: u } = await api.register({ name, email, password, bio });
            setUser(u);
            setSessionFlag(true);
            return u;
        } catch (e) {
            const msg = formatApiError(e, "Could not register.");
            setError(msg);
            throw new Error(msg);
        }
    };

    const logout = async () => {
        try { await api.logout(); } catch { /* ignore */ }
        setUser(null);
        setSessionFlag(false);
    };

    return (
        <AuthCtx.Provider value={{ user, refresh, login, register, logout, error, setError }}>
            {children}
        </AuthCtx.Provider>
    );
}

export const useAuth = () => useContext(AuthCtx);

export function isAnon(user) {
    return user === null;
}
