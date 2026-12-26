"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ImagePicker } from "@/components/ImagePicker";
import { useAuth } from "@/context/AuthContext";
import { ApiError, apiFetch } from "@/lib/api";
import { removeImage, uploadImage } from "@/lib/images";
import { loginHref } from "@/lib/navigation";
import type { UserDto } from "@/types/api";

const PHOTO_PATH = "/api/v1/users/me/photo";

export default function AccountPage() {
  const { user, isLoading } = useAuth();

  if (!user && isLoading) {
    return <div className="skeleton mx-auto h-96 max-w-2xl" role="status" aria-label="Loading" />;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-line bg-surface p-10 text-center">
        <h1 className="text-2xl font-semibold text-heading">Sign in to manage your account</h1>
        <Link href={loginHref("/account")} className="ui-btn-primary mt-6 inline-block rounded-full px-6 py-2.5 text-sm font-semibold">
          Sign In
        </Link>
      </div>
    );
  }

  return <AccountForm key={user.id} user={user} />;
}

function AccountForm({ user }: { user: UserDto }) {
  const { refreshUser } = useAuth();
  const [name, setName] = useState(user.name);
  const [phoneNumber, setPhoneNumber] = useState(user.phoneNumber ?? "");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);
    setError(null);
    try {
      await apiFetch<UserDto>("/api/v1/users/me", {
        method: "PUT",
        auth: true,
        body: JSON.stringify({ name, phoneNumber: phoneNumber.trim() || null }),
      });
      await refreshUser();
      setFeedback("Your details are saved.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save your details.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-fade-up mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-heading">Your account</h1>
        <p className="mt-1 text-sm text-body">{user.email}</p>
      </div>

      <div className="landing-card-shadow space-y-6 rounded-3xl border border-line bg-surface p-6 sm:p-8">
        <ImagePicker
          label="Profile photo"
          hint="Shown with your bookings and next to reviews you write."
          shape="circle"
          url={user.photoUrl}
          onPick={async (image) => {
            await uploadImage(PHOTO_PATH, image);
            await refreshUser();
          }}
          onRemove={async () => {
            await removeImage(PHOTO_PATH);
            await refreshUser();
          }}
        />

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block text-sm font-semibold text-heading">
            Name
            <input
              required
              maxLength={150}
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="ui-input mt-1.5 w-full rounded-2xl px-4 py-2.5 text-sm font-normal text-ink"
            />
          </label>
          <label className="block text-sm font-semibold text-heading">
            Phone number (optional)
            <input
              type="tel"
              maxLength={30}
              autoComplete="tel"
              value={phoneNumber}
              onChange={(event) => setPhoneNumber(event.target.value)}
              className="ui-input mt-1.5 w-full rounded-2xl px-4 py-2.5 text-sm font-normal text-ink"
            />
          </label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {feedback && <p role="status" className="animate-fade-in text-sm font-semibold text-accent">{feedback}</p>}
          <button type="submit" disabled={saving} className="ui-btn-primary rounded-full px-6 py-2.5 text-sm font-semibold disabled:opacity-60">
            {saving ? "Saving..." : "Save changes"}
          </button>
        </form>
      </div>
    </div>
  );
}
