import Link from "next/link";
import type { ReactNode } from "react";

export default function PolicyLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-5 py-8 text-text sm:px-8 sm:py-12">
      <header className="mb-10 border-b pb-5">
        <Link href="/welcome" className="font-heading text-lg font-semibold">Plan A Track</Link>
      </header>
      <main className="space-y-4 leading-7 [&_a]:text-primary [&_a]:underline [&_h1]:mb-3 [&_h1]:font-heading [&_h1]:text-4xl [&_h1]:font-bold [&_h2]:mt-8 [&_h2]:font-heading [&_h2]:text-xl [&_h2]:font-semibold">
        {children}
      </main>
      <nav aria-label="Legal information" className="mt-12 flex flex-wrap gap-5 border-t pt-5 text-sm text-primary">
        <Link href="/welcome">Home</Link>
        <Link href="/privacy">Privacy policy</Link>
        <Link href="/terms">Terms of service</Link>
      </nav>
    </div>
  );
}
