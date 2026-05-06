import { NavLink, Outlet, Link } from "react-router-dom";
import {
    Compass, Layers, Search, PlusCircle, UserRound,
} from "lucide-react";

const NAV = [
    { to: "/", label: "Explore", icon: Compass, testid: "nav-explore", end: true },
    { to: "/collections", label: "Collections", icon: Layers, testid: "nav-collections" },
    { to: "/search", label: "Search", icon: Search, testid: "nav-search" },
    { to: "/contribute", label: "Contribute", icon: PlusCircle, testid: "nav-contribute" },
    { to: "/profile", label: "Profile", icon: UserRound, testid: "nav-profile" },
];

export default function Layout() {
    return (
        <div className="min-h-screen bg-paper">
            {/* Desktop sidebar */}
            <aside
                className="fixed left-0 top-0 hidden h-screen w-[260px] flex-col border-r border-linen bg-paper px-6 py-8 lg:flex"
                data-testid="sidebar"
            >
                <Link to="/" className="group mb-12 flex items-center gap-3" data-testid="nav-logo">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-sage text-white">
                        <span className="h-2 w-2 rounded-full bg-paper" />
                    </span>
                    <div>
                        <div className="font-serif text-xl leading-none text-ink">Living Memory</div>
                        <div className="mt-1 text-[10px] uppercase tracking-[0.22em] text-graphite">
                            a public archive
                        </div>
                    </div>
                </Link>

                <nav className="flex flex-col gap-1.5">
                    {NAV.map((n) => (
                        <NavLink
                            key={n.to}
                            to={n.to}
                            end={n.end}
                            data-testid={n.testid}
                            className={({ isActive }) =>
                                `group flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium transition-colors ${
                                    isActive
                                        ? "bg-parchment text-ink"
                                        : "text-graphite hover:bg-parchment/60 hover:text-ink"
                                }`
                            }
                        >
                            <n.icon className="h-[18px] w-[18px]" strokeWidth={1.5} />
                            {n.label}
                        </NavLink>
                    ))}
                </nav>

                <div className="mt-auto rounded-2xl border border-linen bg-white/60 p-4 text-[13px] leading-relaxed text-graphite">
                    <p className="font-serif text-base italic text-ink">
                        "A rabbit hole is not a distraction."
                    </p>
                    <p className="mt-2">
                        It is your brain telling you to pay attention to something you're curious about.
                    </p>
                </div>
            </aside>

            {/* Main */}
            <main className="pb-24 lg:ml-[260px] lg:pb-0">
                <Outlet />
            </main>

            {/* Mobile bottom tab */}
            <nav
                className="fixed bottom-0 left-0 right-0 z-50 border-t border-linen bg-white/85 px-2 pb-[max(env(safe-area-inset-bottom),10px)] pt-2 backdrop-blur-xl lg:hidden"
                data-testid="bottom-nav"
            >
                <ul className="mx-auto flex max-w-md items-center justify-between">
                    {NAV.map((n) => (
                        <li key={n.to} className="flex-1">
                            <NavLink
                                to={n.to}
                                end={n.end}
                                data-testid={`${n.testid}-mobile`}
                                className={({ isActive }) =>
                                    `flex flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-medium transition-colors ${
                                        isActive ? "text-sage" : "text-graphite"
                                    }`
                                }
                            >
                                <n.icon className="h-[22px] w-[22px]" strokeWidth={1.5} />
                                <span>{n.label}</span>
                            </NavLink>
                        </li>
                    ))}
                </ul>
            </nav>
        </div>
    );
}
