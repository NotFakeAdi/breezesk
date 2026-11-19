import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentSession } from "@/lib/auth/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

async function RedirectIfSignedIn() {
  const session = await getCurrentSession();
  if (session?.user.role === "owner") redirect("/admin");
  return null;
}

async function Form({ searchParams }: { searchParams: PageProps<"/admin/login">["searchParams"] }) {
  const { next } = await searchParams;
  return <LoginForm next={typeof next === "string" ? next : undefined} />;
}

export default function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr_auto] bg-paper">
      <header className="container-page flex items-center justify-between border-b border-ink py-4">
        <span className="font-sans text-sm font-extrabold uppercase tracking-[-0.02em]">BreezeSK</span>
        <span className="label text-muted">Control room</span>
      </header>
      <div className="container-page grid place-items-center py-16">
        <div className="w-full max-w-sm">
          <p className="label text-muted">Private</p>
          <h1 className="headline mt-3 text-5xl">Sign in</h1>
          <p className="mt-3 text-sm text-muted">This area is for the editor of BreezeSK only.</p>
          <Suspense fallback={null}>
            <RedirectIfSignedIn />
          </Suspense>
          <Suspense fallback={<div className="mt-10 h-64" />}>
            <Form searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
      <footer className="container-page border-t border-rule-soft py-4">
        <Link href="/" className="meta hover:text-ink">
          ← Back to the magazine
        </Link>
      </footer>
    </main>
  );
}
