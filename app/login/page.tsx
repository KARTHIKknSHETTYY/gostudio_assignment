export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="grid min-h-dvh place-items-center px-5">
      <form action="/api/login" method="post" className="w-full max-w-md space-y-4 rounded-2xl border border-white/10 bg-[#181b22] p-6">
        <h1 className="text-2xl font-semibold">Sign in to Imagine Studio</h1>
        {error && <p role="alert" className="text-sm text-red-300">Check your reviewer login ID and password, then try again.</p>}
        <label className="block space-y-1 text-sm">
          <span>Reviewer login ID</span>
          <input name="username" autoComplete="username" required className="w-full rounded-lg border border-white/20 px-3 py-2" />
        </label>
        <label className="block space-y-1 text-sm">
          <span>Password</span>
          <input name="password" type="password" autoComplete="current-password" required className="w-full rounded-lg border border-white/20 px-3 py-2" />
        </label>
        <button className="w-full rounded-lg bg-violet-600 px-3 py-2 font-semibold">Sign in</button>
      </form>
    </main>
  );
}
