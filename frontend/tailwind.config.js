/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: ["class"],
    content: [
        "./src/**/*.{js,jsx,ts,tsx}",
        "./public/index.html",
    ],
    theme: {
        extend: {
            fontFamily: {
                serif: ["'Instrument Serif'", "ui-serif", "Georgia", "serif"],
                sans: ["'DM Sans'", "system-ui", "sans-serif"],
            },
            colors: {
                // Living Memory palette — warm / archival
                paper: "#F7F5F0",
                surface: "#FFFFFF",
                parchment: "#F0ECE1",
                ink: "#2A2826",
                graphite: "#6C6861",
                sage: "#4A5D4E",
                "sage-dark": "#3B4A3E",
                brass: "#9B6A45",
                linen: "#E8E4D9",

                // shadcn required
                background: "hsl(var(--background))",
                foreground: "hsl(var(--foreground))",
                card: {
                    DEFAULT: "hsl(var(--card))",
                    foreground: "hsl(var(--card-foreground))",
                },
                popover: {
                    DEFAULT: "hsl(var(--popover))",
                    foreground: "hsl(var(--popover-foreground))",
                },
                primary: {
                    DEFAULT: "hsl(var(--primary))",
                    foreground: "hsl(var(--primary-foreground))",
                },
                secondary: {
                    DEFAULT: "hsl(var(--secondary))",
                    foreground: "hsl(var(--secondary-foreground))",
                },
                muted: {
                    DEFAULT: "hsl(var(--muted))",
                    foreground: "hsl(var(--muted-foreground))",
                },
                accent: {
                    DEFAULT: "hsl(var(--accent))",
                    foreground: "hsl(var(--accent-foreground))",
                },
                destructive: {
                    DEFAULT: "hsl(var(--destructive))",
                    foreground: "hsl(var(--destructive-foreground))",
                },
                border: "hsl(var(--border))",
                input: "hsl(var(--input))",
                ring: "hsl(var(--ring))",
            },
            borderRadius: {
                lg: "var(--radius)",
                md: "calc(var(--radius) - 2px)",
                sm: "calc(var(--radius) - 4px)",
            },
            boxShadow: {
                soft: "0 4px 20px rgba(42,40,38,0.04)",
                glass: "0 8px 32px rgba(42,40,38,0.08)",
                stamp: "0 2px 6px rgba(155,106,69,0.20)",
            },
            keyframes: {
                "accordion-down": {
                    from: { height: "0" },
                    to: { height: "var(--radix-accordion-content-height)" },
                },
                "accordion-up": {
                    from: { height: "var(--radix-accordion-content-height)" },
                    to: { height: "0" },
                },
                "drift-in": {
                    "0%": { opacity: "0", transform: "translateY(6px) scale(0.98)" },
                    "100%": { opacity: "1", transform: "translateY(0) scale(1)" },
                },
                "slow-drift": {
                    "0%, 100%": { transform: "translate(0, 0)" },
                    "50%": { transform: "translate(2px, -2px)" },
                },
            },
            animation: {
                "accordion-down": "accordion-down 0.2s ease-out",
                "accordion-up": "accordion-up 0.2s ease-out",
                "drift-in": "drift-in 500ms ease-out both",
                "slow-drift": "slow-drift 14s ease-in-out infinite",
            },
        },
    },
    plugins: [require("tailwindcss-animate")],
};
