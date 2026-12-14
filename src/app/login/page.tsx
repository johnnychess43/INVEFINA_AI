import Link from "next/link";
import { signIn, signUp } from "@/app/auth/actions";

type LoginPageProps = {
  searchParams: Promise<{ error?: string; message?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  return (
    <main className="min-h-screen bg-[#071d15] px-5 py-12 text-white">
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold tracking-tight"> <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#a8edc2] text-[#092117]">IA</span> INVEFINA AI</Link>
        <div className="mx-auto mt-12 max-w-xl">
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#8ce5b3]">Your money. Your future.</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Welcome to a clearer financial life.</h1>
          <p className="mt-3 text-sm leading-6 text-[#c2d3c9]">Create an account or sign in to keep your financial information private and organized.</p>
          {params.error && <p role="alert" className="mt-6 rounded-xl border border-red-400/40 bg-red-950/40 px-4 py-3 text-sm text-red-200">{params.error}</p>}
          {params.message && <p role="status" className="mt-6 rounded-xl border border-[#46705b] bg-[#15392a] px-4 py-3 text-sm text-[#b9f3d0]">{params.message}</p>}
          <div className="mt-7 grid gap-5 md:grid-cols-2">
            <form action={signIn} className="rounded-2xl border border-white/10 bg-white/[.06] p-5">
              <h2 className="text-lg font-semibold">Sign in</h2>
              <label className="mt-5 block text-xs text-[#c2d3c9]" htmlFor="signin-email">Email</label>
              <input id="signin-email" name="email" type="email" autoComplete="email" required className="mt-2 w-full rounded-xl border border-white/15 bg-[#0b281d] px-3 py-3 text-sm outline-none focus:border-[#8ce5b3]" />
              <label className="mt-4 block text-xs text-[#c2d3c9]" htmlFor="signin-password">Password</label>
              <input id="signin-password" name="password" type="password" autoComplete="current-password" required className="mt-2 w-full rounded-xl border border-white/15 bg-[#0b281d] px-3 py-3 text-sm outline-none focus:border-[#8ce5b3]" />
              <button className="mt-6 w-full rounded-xl bg-[#a8edc2] px-4 py-3 text-sm font-bold text-[#092117] hover:bg-[#c0f5d2]">Sign in</button>
            </form>
            <form action={signUp} className="rounded-2xl border border-white/10 bg-white/[.06] p-5">
              <h2 className="text-lg font-semibold">Create account</h2>
              <label className="mt-5 block text-xs text-[#c2d3c9]" htmlFor="signup-name">Full name</label>
              <input id="signup-name" name="fullName" type="text" autoComplete="name" required className="mt-2 w-full rounded-xl border border-white/15 bg-[#0b281d] px-3 py-3 text-sm outline-none focus:border-[#8ce5b3]" />
              <label className="mt-4 block text-xs text-[#c2d3c9]" htmlFor="signup-email">Email</label>
              <input id="signup-email" name="email" type="email" autoComplete="email" required className="mt-2 w-full rounded-xl border border-white/15 bg-[#0b281d] px-3 py-3 text-sm outline-none focus:border-[#8ce5b3]" />
              <label className="mt-4 block text-xs text-[#c2d3c9]" htmlFor="signup-password">Password (8+ characters)</label>
              <input id="signup-password" name="password" type="password" minLength={8} autoComplete="new-password" required className="mt-2 w-full rounded-xl border border-white/15 bg-[#0b281d] px-3 py-3 text-sm outline-none focus:border-[#8ce5b3]" />
              <button className="mt-6 w-full rounded-xl border border-[#8ce5b3] px-4 py-3 text-sm font-semibold text-[#b9f3d0] hover:bg-white/5">Create free account</button>
            </form>
          </div>
          <p className="mt-6 text-center text-xs leading-5 text-[#9fb4a7]">By continuing, you agree to use INVEFINA AI for educational financial planning. Never share your password or banking PIN.</p>
          <p className="mt-5 text-center text-sm text-[#b9f3d0]"><Link href="/" className="hover:underline">← Back to home</Link></p>
        </div>
      </div>
    </main>
  );
}
