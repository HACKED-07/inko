import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { InkoLogo, InkoWordmark } from "@/components/InkoLogo";
import { LatencyBadge } from "@/components/LatencyBadge";
import { ThemeToggle } from "@/components/ThemeToggle";

export default async function LandingPage() {
  const session = await auth();
  if (session?.user) redirect("/dashboard");

  return (
    <div className="min-h-screen gradient-sunset noise-bg overflow-hidden">
      <div className="relative z-10">
        {/* Nav */}
        <nav className="flex items-center justify-between px-8 py-6 max-w-6xl mx-auto">
          <div className="flex items-center gap-3">
            <InkoLogo size={36} />
            <InkoWordmark />
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              href="/login"
              className="px-5 py-2.5 bg-deep text-white rounded-xl text-sm font-medium
                hover:bg-deep-light transition-all duration-200 shadow-sm
                hover:shadow-md active:scale-[0.97]"
            >
              Sign In
            </Link>
          </div>
        </nav>

        {/* Hero */}
        <main className="max-w-6xl mx-auto px-8 pt-16 pb-24">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            {/* Left — copy */}
            <div>
              <h1
                className="animate-fade-up text-deep leading-[1.08]"
                style={{
                  fontFamily: "var(--font-display)",
                  fontWeight: 700,
                  fontSize: "clamp(2.6rem, 5.5vw, 4.2rem)",
                }}
              >
                Where ideas
                <br />
                take{" "}
                <span className="relative inline-block">
                  shape
                  <svg
                    className="absolute -bottom-2 left-0 w-full h-3"
                    viewBox="0 0 200 12"
                    fill="none"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M3 9C25 4 55 2 100 6C145 10 175 5 197 3"
                      stroke="#e76f51"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeDasharray="200"
                      strokeDashoffset="200"
                      style={{ animation: "draw-line 1.2s ease 0.6s forwards" }}
                    />
                  </svg>
                </span>
              </h1>

              <p className="animate-fade-up animate-delay-200 mt-7 text-lg text-ink-secondary max-w-lg leading-relaxed">
                A collaborative whiteboard that feels like sketching on paper.
                Draw, diagram, and brainstorm with your team in real time.
              </p>

              <div className="animate-fade-up animate-delay-300 mt-10 flex items-center gap-5 flex-wrap">
                <Link
                  href="/login"
                  className="group px-8 py-4 bg-burnt text-white rounded-2xl text-base font-medium
                    hover:bg-burnt-dark transition-all duration-200
                    shadow-[0_4px_20px_rgba(231,111,81,0.35)]
                    hover:shadow-[0_6px_28px_rgba(231,111,81,0.45)]
                    active:scale-[0.97] flex items-center gap-3"
                >
                  Start Drawing
                  <svg
                    width="18" height="18" viewBox="0 0 24 24" fill="none"
                    className="transition-transform group-hover:translate-x-0.5"
                  >
                    <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
                <span className="text-sm text-ink-muted">
                  Free forever &middot; No signup walls
                </span>
              </div>

              {/* Trust indicators with real latency */}
              <div className="animate-fade-up animate-delay-400 mt-14 flex items-center gap-8">
                <div>
                  <div className="text-lg font-bold text-burnt" style={{ fontFamily: "var(--font-display)" }}>
                    &infin;
                  </div>
                  <div className="text-[11px] text-ink-muted mt-0.5">Infinite canvas</div>
                </div>
                <div>
                  <LatencyBadge />
                  <div className="text-[11px] text-ink-muted mt-0.5">Server RTT</div>
                </div>
                <div>
                  <div className="text-lg font-bold text-burnt" style={{ fontFamily: "var(--font-display)" }}>
                    10+
                  </div>
                  <div className="text-[11px] text-ink-muted mt-0.5">Drawing tools</div>
                </div>
              </div>
            </div>

            {/* Right — interactive canvas illustration */}
            <div className="animate-fade-up animate-delay-300 relative">
              <div className="absolute -inset-8 bg-gradient-to-br from-coral/15 via-sand/10 to-burnt/10 rounded-[2.5rem] blur-3xl" />

              <div className="relative bg-white rounded-3xl shadow-[0_12px_48px_rgba(38,70,83,0.08)] border border-deep/[0.06] p-5 overflow-hidden">
                {/* Toolbar mockup */}
                <div className="flex items-center gap-1 mb-3 px-2">
                  {["↖", "□", "○", "╱", "✎"].map((tool, i) => (
                    <div
                      key={tool}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs transition-all ${
                        i === 4 ? "bg-burnt/10 text-burnt" : "text-deep-faint hover:bg-deep/5"
                      }`}
                    >
                      {tool}
                    </div>
                  ))}
                </div>

                <div className="bg-surface rounded-2xl h-72 relative overflow-hidden border border-deep/[0.03]">
                  <div
                    className="absolute inset-0 opacity-30"
                    style={{
                      backgroundImage: "radial-gradient(circle, #b5a080 0.6px, transparent 0.6px)",
                      backgroundSize: "20px 20px",
                    }}
                  />

                  <svg className="absolute inset-0 w-full h-full" viewBox="0 0 600 288" fill="none">
                    <rect x="40" y="40" width="140" height="90" rx="3" stroke="#e76f51" strokeWidth="2.2" fill="#e76f51" fillOpacity="0.08" transform="rotate(-1 110 85)" />
                    <text x="110" y="90" textAnchor="middle" style={{ fontFamily: "Caveat, cursive" }} fontSize="20" fill="#e76f51">Strategy</text>
                    <path d="M195 85 C230 75, 260 70, 290 80" stroke="#264653" strokeWidth="1.8" strokeLinecap="round" fill="none" />
                    <path d="M286 76 L292 82 L284 83" stroke="#264653" strokeWidth="1.8" strokeLinecap="round" fill="none" />
                    <ellipse cx="370" cy="82" rx="75" ry="48" stroke="#f4a261" strokeWidth="2.2" fill="#f4a261" fillOpacity="0.08" transform="rotate(1 370 82)" />
                    <text x="370" y="87" textAnchor="middle" style={{ fontFamily: "Caveat, cursive" }} fontSize="20" fill="#f4a261">Design</text>
                    <path d="M540 45 L580 85 L540 125 L500 85 Z" stroke="#e9c46a" strokeWidth="2.2" fill="#e9c46a" fillOpacity="0.1" />
                    <text x="540" y="90" textAnchor="middle" style={{ fontFamily: "Caveat, cursive" }} fontSize="16" fill="#264653">Ship</text>
                    <path d="M60 200 C80 180, 100 210, 125 190 C150 170, 170 205, 195 185 C220 165, 240 200, 260 180" stroke="#e76f51" strokeWidth="2.5" strokeLinecap="round" fill="none" />
                    <circle cx="290" cy="180" r="3" fill="#f4a261" />
                    <circle cx="310" cy="175" r="3" fill="#f4a261" />
                    <circle cx="330" cy="182" r="3" fill="#f4a261" />
                    <g transform="translate(340, 155)" className="animate-float">
                      <path d="M0 0L12 10L6 11L4 18L0 0Z" fill="#e76f51" stroke="white" strokeWidth="1"/>
                      <rect x="15" y="11" width="38" height="18" rx="9" fill="#e76f51"/>
                      <text x="34" y="24" textAnchor="middle" fontSize="10" fill="white" fontWeight="500">You</text>
                    </g>
                    <g transform="translate(150, 135)" className="animate-float-delayed">
                      <path d="M0 0L12 10L6 11L4 18L0 0Z" fill="#264653" stroke="white" strokeWidth="1"/>
                      <rect x="15" y="11" width="40" height="18" rx="9" fill="#264653"/>
                      <text x="35" y="24" textAnchor="middle" fontSize="10" fill="white" fontWeight="500">Alex</text>
                    </g>
                    <text x="400" y="220" style={{ fontFamily: "Caveat, cursive" }} fontSize="16" fill="#7a9ba8">brainstorm session...</text>
                  </svg>
                </div>

                <div className="flex items-center justify-between mt-3 px-2">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span className="text-[10px] text-ink-muted">2 collaborators</span>
                  </div>
                  <span className="text-[10px] text-ink-muted font-mono">100%</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom section — workflow strip */}
          <div className="animate-fade-up animate-delay-500 mt-28">
            <div className="text-center mb-12">
              <p className="text-sm font-medium text-burnt uppercase tracking-widest">How it works</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-0 relative">
              <div className="hidden md:block absolute top-8 left-[16.6%] right-[16.6%] h-[2px] bg-gradient-to-r from-burnt/20 via-coral/30 to-sand/20" />

              {[
                { step: "01", title: "Create a board", desc: "One click — your infinite canvas is ready. Name it, share the link.", color: 0 },
                { step: "02", title: "Sketch together", desc: "Draw shapes, write notes, drag elements. Everyone sees changes live.", color: 1 },
                { step: "03", title: "Ship the idea", desc: "Your whiteboard auto-saves. Come back anytime to refine and iterate.", color: 2 },
              ].map((item, i) => (
                <div key={item.step} className="text-center px-8 relative">
                  <div
                    className={`w-16 h-16 rounded-2xl mx-auto mb-5 flex items-center justify-center text-white shadow-sm relative z-10 ${
                      i === 0 ? "bg-burnt shadow-[0_4px_16px_rgba(231,111,81,0.25)]"
                        : i === 1 ? "bg-coral shadow-[0_4px_16px_rgba(244,162,97,0.25)]"
                        : "bg-sand shadow-[0_4px_16px_rgba(233,196,106,0.25)]"
                    }`}
                  >
                    <span
                      className={`text-xl font-bold ${i === 2 ? "text-deep" : "text-white"}`}
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {item.step}
                    </span>
                  </div>
                  <h3 className="text-base text-deep mb-2" style={{ fontFamily: "var(--font-display)", fontWeight: 700 }}>
                    {item.title}
                  </h3>
                  <p className="text-sm text-ink-secondary leading-relaxed max-w-xs mx-auto">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* CTA strip */}
          <div className="animate-fade-up animate-delay-600 mt-24 text-center">
            <div className="inline-flex items-center gap-3 px-6 py-3 rounded-2xl bg-deep/[0.03] border border-deep/[0.06]">
              <span className="text-sm text-ink-secondary">Ready to sketch?</span>
              <Link href="/login" className="px-5 py-2 bg-burnt text-white rounded-xl text-sm font-medium hover:bg-burnt-dark transition-all shadow-sm">
                Open inko
              </Link>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
