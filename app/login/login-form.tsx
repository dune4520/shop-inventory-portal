"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    const result = await signIn("credentials", {
      email,
      password,
      redirect: false
    });

    setIsSubmitting(false);

    if (result?.error) {
      setError(
        "Login failed. Use owner@yourshop.com / OwnerSecurePass123 unless your server seed used custom passwords. After re-seeding, try again."
      );
      return;
    }

    router.push(searchParams?.get("callbackUrl") ?? "/account");
    router.refresh();
  }

  return (
    <form className="card form" onSubmit={handleSubmit} suppressHydrationWarning>
      <h3>Sign in</h3>
      <div className="field">
        <label htmlFor="email">Email</label>
        <input
          autoComplete="email"
          id="email"
          name="email"
          onChange={(event) => setEmail(event.target.value)}
          placeholder="owner@yourshop.com"
          required
          suppressHydrationWarning
          type="email"
          value={email}
        />
      </div>
      <div className="field">
        <label htmlFor="password">Password</label>
        <input
          autoComplete="current-password"
          id="password"
          name="password"
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Password"
          required
          suppressHydrationWarning
          type="password"
          value={password}
        />
      </div>
      {error ? (
        <p className="form-message error" role="alert">
          {error}
        </p>
      ) : null}
      <button className="button" disabled={isSubmitting} type="submit">
        {isSubmitting ? "Signing in..." : "Continue"}
      </button>
    </form>
  );
}
