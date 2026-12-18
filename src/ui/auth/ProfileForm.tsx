"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { saveProfile } from "@/src/auth/actions";
import { MAX_NAME_LENGTH, MAX_PHOTO_BYTES, PHOTO_TYPES } from "@/src/auth/limits";
import { Avatar } from "@/src/ui/Avatar";
import { useViewer } from "./viewer";

type Props = { name: string; image: string | null; submitLabel: string; next?: string };

/** Name (required) and photo (optional). Both go through the abuse check when they change. */
export function ProfileForm({ name: initialName, image: initialImage, submitLabel, next }: Props) {
  const router = useRouter();
  const { refresh } = useViewer();
  const [name, setName] = useState(initialName);
  const [preview, setPreview] = useState<string | null>(initialImage);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  function pickPhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_PHOTO_BYTES) {
      setError("Photos can be up to 2 MB.");
      event.target.value = "";
      return;
    }
    setError(null);
    setRemovePhoto(false);
    setPreview(URL.createObjectURL(file));
  }

  function submit(formData: FormData) {
    setError(null);
    setSaved(false);
    if (removePhoto) formData.set("removePhoto", "1");
    startTransition(async () => {
      const result = await saveProfile(formData);
      if (!result.ok) return setError(result.error);
      await refresh();
      if (next) router.replace(next);
      else {
        setSaved(true);
        router.refresh();
      }
    });
  }

  return (
    <form action={submit} className="space-y-6">
      <div className="flex items-center gap-5">
        <Avatar name={name} image={preview} size="xl" />
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            className="rounded-full bg-white px-4 py-2 text-sm font-medium shadow-sm ring-1 ring-stone-200 transition hover:bg-stone-50"
          >
            {preview ? "Change photo" : "Add a photo"}
          </button>
          {preview && (
            <button
              type="button"
              onClick={() => {
                setPreview(null);
                setRemovePhoto(true);
                if (fileInput.current) fileInput.current.value = "";
              }}
              className="block text-xs text-stone-500 underline underline-offset-2"
            >
              Remove photo
            </button>
          )}
          <p className="text-xs text-stone-500">Optional. JPEG, PNG or WebP, up to 2 MB.</p>
          <input ref={fileInput} type="file" name="photo" accept={PHOTO_TYPES.join(",")} onChange={pickPhoto} className="hidden" />
        </div>
      </div>
      <div className="space-y-2">
        <label htmlFor="name" className="block text-sm font-medium text-stone-700">
          Your name
        </label>
        <input
          id="name"
          name="name"
          required
          maxLength={MAX_NAME_LENGTH}
          autoFocus={!initialName}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="How you'll appear next to your comments"
          className="w-full rounded-xl border-0 bg-white px-4 py-3 text-base shadow-sm ring-1 ring-stone-500 placeholder:text-stone-500 focus:ring-2 focus:ring-stone-900 focus:outline-none"
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending || !name.trim()}
          className="rounded-full bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-stone-700 disabled:opacity-60"
        >
          {pending ? "Saving…" : submitLabel}
        </button>
        <span role="status" className="text-sm text-emerald-700">
          {saved ? "Saved" : ""}
        </span>
      </div>
    </form>
  );
}
