import Link from "next/link";
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="num text-5xl font-semibold text-mute">404</p>
      <h1 className="mt-2 text-xl font-semibold">That page does not exist</h1>
      <Link href="/" className="mt-5 rounded bg-brand-solid px-4 py-2 font-medium text-white hover:opacity-90">Back to home</Link>
    </main>
  );
}
