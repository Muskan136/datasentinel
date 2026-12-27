"use client";
export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="mt-2 text-mute">{error.message || "An unexpected error occurred."} If the server was asleep, wait a few seconds and try again.</p>
      <button onClick={reset} className="mt-5 rounded bg-brand-solid px-4 py-2 font-medium text-white hover:opacity-90">Try again</button>
    </main>
  );
}
