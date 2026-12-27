import Link from "next/link";
import DemoButton from "@/components/DemoButton";
import { HeroPulse } from "@/components/ui";
import { SITE } from "./layout";

const CHECKS = [
  ["Schema", "A column disappears, appears or changes type.", "Compared with the majority schema of recent batches."],
  ["Volume", "Half the rows never arrive, or a load is replayed.", "Robust z-score and ratio to the usual row count."],
  ["Nulls", "A broken join leaves a field empty.", "Null-rate jump versus a robust baseline."],
  ["Drift", "Prices switch from rupees to paise, or the city mix collapses.", "PSI against a fixed reference, per column."],
  ["Freshness", "The pipeline stops and nobody notices.", "Age of the newest batch versus the dataset's own cadence."],
  ["Anomaly", "Several metrics move together in a way no single rule sees.", "Isolation Forest over batch-level metrics."],
] as const;

const jsonLd = {
  "@context": "https://schema.org", "@type": "SoftwareApplication", name: "DataSentinel", applicationCategory: "DeveloperApplication", operatingSystem: "Web",
  description: "Data and ML monitoring platform that detects schema, null, volume, drift and freshness problems and explains each incident from measured evidence.",
  url: SITE, author: { "@type": "Person", name: "Muskan", url: "https://github.com/Muskan136" }, offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default function Landing() {
  const primary = "rounded-md bg-brand-solid px-5 py-3 font-medium text-white hover:opacity-90";
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-8">
        <span className="flex items-center gap-2 font-semibold"><span className="grid h-7 w-7 place-items-center rounded bg-brand-solid text-sm text-white">D</span>DataSentinel</span>
        <nav className="flex items-center gap-4 text-sm">
          <a href="https://github.com/Muskan136/datasentinel" className="text-mute hover:text-ink">GitHub</a>
          <Link href="/login" className="rounded border border-rule bg-surface px-3 py-1.5 hover:bg-paper">Sign in</Link>
        </nav>
      </header>

      <main>
        <div className="aurora relative overflow-hidden"><div className="grid-bg pointer-events-none absolute inset-0" aria-hidden />
        <section className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-8 md:grid-cols-2 md:py-20">
          <div>
            <p className="mb-3 inline-block rounded-full border border-rule bg-surface px-3 py-1 text-xs text-mute">Data and ML monitoring platform</p>
            <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">Know when your data breaks before anyone else does.</h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-mute">DataSentinel checks every batch of data at ingestion, flags what broke, and explains each incident using only numbers it actually measured.</p>
            <div className="mt-8 flex flex-wrap items-start gap-3">
              <DemoButton className={primary}>Try the live demo</DemoButton>
              <a href="https://github.com/Muskan136/datasentinel" className="rounded-md border border-rule bg-surface px-5 py-3 font-medium hover:bg-paper">View the code</a>
            </div>
            <p className="mt-3 text-sm text-mute">No sign-up. The demo lets you inject faults and watch them get caught.</p>
          </div>
          <HeroPulse />
        </section></div>

        <section className="border-y border-rule bg-surface" aria-label="Results">
          <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-8 text-center sm:px-8 md:grid-cols-4">
            {[["93.5%", "of injected faults detected"], ["0 / 1,418", "false alarms on clean batches"], ["6", "independent checks"], ["70", "end-to-end checks"]].map(([n, l]) => (
              <div key={l}><dt className="num text-3xl font-semibold">{n}</dt><dd className="mt-1 text-sm text-mute">{l}</dd></div>
            ))}
          </dl>
          <p className="px-4 pb-6 text-center text-xs text-mute">Measured by fault injection on synthetic data (322 faults, 60 streams). Subtle drift is caught only 30% of the time. Method and limits are in the README.</p>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-8">
          <h2 className="text-2xl font-semibold tracking-tight">What it catches</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CHECKS.map(([t, what, how]) => (
              <article key={t} className="rounded-md border border-rule bg-surface p-5">
                <h3 className="font-semibold">{t}</h3>
                <p className="mt-2 text-sm leading-relaxed">{what}</p>
                <p className="mt-2 text-sm text-mute">{how}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="bg-surface">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-8 md:grid-cols-3">
            {[["1. Send a batch", "Post records from Python or any HTTP client. Only compact statistics are stored, never your raw rows."], ["2. It is checked instantly", "Six checks compare the batch with recent history and a fixed reference."], ["3. You get an explanation", "Each incident has evidence, a health score impact, and an explanation whose numbers are verified against the evidence."]].map(([t, d]) => (
              <div key={t}><h3 className="font-semibold">{t}</h3><p className="mt-2 leading-relaxed text-mute">{d}</p></div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 text-center sm:px-8">
          <h2 className="text-2xl font-semibold tracking-tight">See it catch a problem in 30 seconds</h2>
          <p className="mx-auto mt-2 max-w-xl text-mute">Open the demo, choose Null spike, and watch the incident, the health gauge and the charts react.</p>
          <div className="mt-6 flex justify-center"><DemoButton className={primary}>Try the live demo</DemoButton></div>
          <p className="mt-10 text-sm text-mute">Built with FastAPI, PostgreSQL, scikit-learn, Next.js, TypeScript and Tailwind.</p>
        </section>
      </main>

      <footer className="border-t border-rule bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-mute sm:px-8">
          <span>© DataSentinel · built by Muskan</span>
          <span className="flex gap-4"><a href="https://github.com/Muskan136/datasentinel" className="hover:text-ink">GitHub</a><a href="https://datasentinel-9gp9.onrender.com/docs" className="hover:text-ink">API docs</a></span>
        </div>
      </footer>
    </>
  );
}
