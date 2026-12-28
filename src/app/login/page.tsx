import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { signIn } from "@/actions/auth";
import { Logo } from "@/components/brand/logo";
import { ActionForm, Input } from "@/components/ui/form";
import { getCurrentUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-12">
      <div className="w-full max-w-sm">
        <Link href="/" aria-label="Trinketism home" className="mx-auto mb-6 block w-fit rounded-full"><Logo size={168} eager /></Link>
        <div className="overflow-hidden rounded-xl border border-line bg-paper">
          <div className="awning" aria-hidden />
          <div className="p-6 pt-5">
            <h1 className="mb-5 text-2xl">Team sign-in</h1>
            {!isSupabaseConfigured && (
              <p className="mb-5 rounded-md bg-warn-soft px-4 py-3 text-warn">
                Supabase isn&apos;t configured. Add the variables listed in <code>.env.example</code>, then restart the app.
              </p>
            )}
            <Suspense fallback={<div className="skeleton h-56" />}>
              <LoginForm searchParams={searchParams} />
            </Suspense>
          </div>
        </div>
        <p className="mt-5 text-center text-sm text-ink-soft">Forgot your password? Ask an owner to reset it.</p>
      </div>
    </main>
  );
}

async function LoginForm({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { next } = await searchParams;
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <ActionForm action={signIn} submitLabel="Sign in">
      <input type="hidden" name="next" value={typeof next === "string" ? next : ""} />
      <Input name="email" label="Email" type="email" autoComplete="username" />
      <Input name="password" label="Password" type="password" autoComplete="current-password" />
    </ActionForm>
  );
}
