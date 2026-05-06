import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/AuthContext";
import { toast } from "sonner";

export default function Register() {
    const { register } = useAuth();
    const nav = useNavigate();
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [bio, setBio] = useState("");
    const [busy, setBusy] = useState(false);

    const submit = async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
            await register(name.trim(), email.trim(), password, bio.trim());
            toast.success("Welcome to the library.");
            nav("/", { replace: true });
        } catch (err) { toast.error(err.message); }
        finally { setBusy(false); }
    };

    return (
        <section className="mx-auto flex min-h-screen max-w-md items-center px-5 py-10" data-testid="page-register">
            <div className="w-full">
                <span className="lm-label">Become a librarian</span>
                <h1 className="mt-2 font-serif text-4xl leading-tight text-ink sm:text-5xl">
                    Make an account.
                </h1>
                <p className="mt-3 text-graphite">
                    A few careful sentences. No marketing. No selling your data.
                </p>

                <form onSubmit={submit} className="mt-8 space-y-4">
                    <label className="block">
                        <span className="lm-label">Your name</span>
                        <input
                            type="text"
                            className="mt-2 w-full rounded-xl border border-linen bg-white px-4 py-3 font-serif text-lg outline-none focus:border-sage"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            data-testid="register-name-input"
                            required
                            minLength={2}
                        />
                    </label>
                    <label className="block">
                        <span className="lm-label">Email</span>
                        <input
                            type="email"
                            className="mt-2 w-full rounded-xl border border-linen bg-white px-4 py-3 outline-none focus:border-sage"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            data-testid="register-email-input"
                            required
                        />
                    </label>
                    <label className="block">
                        <span className="lm-label">Password (6+ characters)</span>
                        <input
                            type="password"
                            className="mt-2 w-full rounded-xl border border-linen bg-white px-4 py-3 outline-none focus:border-sage"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            data-testid="register-password-input"
                            required
                            minLength={6}
                        />
                    </label>
                    <label className="block">
                        <span className="lm-label">A short bio (optional)</span>
                        <textarea
                            className="mt-2 h-20 w-full rounded-xl border border-linen bg-white px-4 py-3 text-sm outline-none focus:border-sage"
                            value={bio}
                            onChange={(e) => setBio(e.target.value)}
                            data-testid="register-bio-input"
                        />
                    </label>
                    <button
                        type="submit"
                        className="lm-btn-primary w-full"
                        disabled={busy}
                        data-testid="register-submit-btn"
                    >
                        {busy ? "Creating…" : "Create account"}
                    </button>
                </form>

                <p className="mt-8 text-sm text-graphite">
                    Already have an account?{" "}
                    <Link to="/login" className="text-ink underline decoration-brass underline-offset-4" data-testid="goto-login">
                        Sign in.
                    </Link>
                </p>
            </div>
        </section>
    );
}
