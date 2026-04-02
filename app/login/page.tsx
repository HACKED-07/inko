import { auth, signIn } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ThemeToggle } from "@/components/ThemeToggle";

export default async function LoginPage() {
  const session = await auth();
  if (session?.user) redirect("/dashboard");

  return (
    <div className="min-h-screen gradient-sunset noise-bg flex items-center justify-center p-4">
      <div className="absolute right-5 top-5 z-20">
        <ThemeToggle />
      </div>
      <div className="relative z-10 w-full max-w-sm">
        <div className="animate-fade-up text-center mb-8">
          <div className="mx-auto mb-5 w-fit">
            <svg width="56" height="56" viewBox="0 0 40 40" fill="none">
              <rect width="40" height="40" rx="10" fill="#e76f51" />
              <path d="M20 8 C16 8, 12 12, 12 17 C12 22, 16 25, 18 28 L20 32 L22 28 C24 25, 28 22, 28 17 C28 12, 24 8, 20 8Z" fill="white" opacity="0.95" />
              <path d="M20 22 L20 30" stroke="#e76f51" strokeWidth="1.5" strokeLinecap="round" />
              <circle cx="10" cy="30" r="1.5" fill="white" opacity="0.4" />
              <circle cx="31" cy="28" r="1" fill="white" opacity="0.3" />
            </svg>
          </div>
          <h1
            className="text-2xl tracking-tight text-deep"
            style={{ fontFamily: "var(--font-display)", fontWeight: 700 }}
          >
            Welcome to inko
          </h1>
          <p className="text-sm text-ink-secondary mt-2">
            Sign in to start drawing together
          </p>
        </div>

        <div className="animate-fade-up animate-delay-200">
          <form
            action={async () => {
              "use server";
              await signIn("google", { redirectTo: "/dashboard" });
            }}
          >
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-3 px-6 py-4
                bg-white rounded-2xl border border-deep/[0.08] shadow-[0_2px_12px_rgba(38,70,83,0.06)]
                hover:shadow-[0_4px_20px_rgba(38,70,83,0.1)] hover:border-deep/[0.12]
                transition-all duration-200 active:scale-[0.98] text-sm font-medium cursor-pointer"
            >
              <svg width="18" height="18" viewBox="0 0 18 18">
                <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z" fill="#4285F4" />
                <path d="M9.003 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9.003 18z" fill="#34A853" />
                <path d="M3.964 10.712c-.18-.54-.282-1.117-.282-1.71 0-.593.102-1.17.282-1.71V4.96H.957C.348 6.175 0 7.55 0 9.002c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05" />
                <path d="M9.003 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.464.891 11.428 0 9.002 0 5.48 0 2.438 2.017.957 4.958L3.964 7.29c.708-2.127 2.692-3.71 5.036-3.71z" fill="#EA4335" />
              </svg>
              Continue with Google
            </button>
          </form>
        </div>

        <p className="animate-fade-up animate-delay-300 text-center text-xs text-ink-muted mt-6">
          By signing in, you agree to sketch amazing things.
        </p>
      </div>
    </div>
  );
}
