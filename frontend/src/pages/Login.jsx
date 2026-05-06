import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../lib/AuthContext";
import { toast } from "sonner";

export default function Login() {
    const { login } = useAuth();
    const nav = useNavigate();
    const loc = useLocation();
    const next = new URLSearchParams(loc.search).get("next") || "/";
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [busy, setBusy] = useState(false);

    const submit = async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
            await login(email.trim(), password);
            toast.success("Welcome back.");
            nav(next, { replace: true });
        } catch (err) { toast.error(err.message); }
        finally { setBusy(false); }
    };

    return (
        <section className="mx-auto flex min-h-screen max-w-md items-center px-5 py-10" data-testid="page-login">
            <div className="w-full">
                <span className="lm-label">Sign in</span>
                <h1 className="mt-2 font-serif text-4xl leading-tight text-ink sm:text-5xl">Welcome back.</h1>
                <p className="mt-3 text-graphite">
                    The library remembers what you've gathered.
                </p>

                <form onSubmit={submit} className="mt-8 space-y-4">
                    <label className="block">
                        <span className="lm-label">Email</span>
                        <input
                            type="email"
                            className="mt-2 w-full rounded-xl border border-linen bg-white px-4 py-3 outline-none focus:border-sage"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            data-testid="login-email-input"
                            required
                        />
                    </label>
                    <label className="block">
                        <span className="lm-label">Password</span>
                        <input
                            type="password"
                            className="mt-2 w-full rounded-xl border border-linen bg-white px-4 py-3 outline-none focus:border-sage"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            data-testid="login-password-input"
                            required
                        />
                    </label>
                    <button
                        type="submit"
                        className="lm-btn-primary w-full"
                        disabled={busy}
                        data-testid="login-submit-btn"
                    >
                        {busy ? "Signing in…" : "Sign in"}
                    </button>
                </form>

                <p className="mt-8 text-sm text-graphite">
                    No account yet?{" "}
                    <Link to="/register" className="text-ink underline decoration-brass underline-offset-4" data-testid="goto-register">
                        Make one.
                    </Link>
                </p>
            </div>
        </section>
    );
}
