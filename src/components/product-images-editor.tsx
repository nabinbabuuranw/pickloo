"use client";
import { useEffect, useRef, useState } from "react";
import { btnGhost, btnPrimary } from "./dashboard";
import { FadeImage } from "./motion/fade-image";
import { inputClass } from "./ui";
import {
  makePrimary, moveImage, validateImageUpload, type ProductImage,
} from "@/lib/image-upload";

/**
 * Admin product image manager: drag-drop/pick upload with progress,
 * primary marker (first image), drag + button reorder, alt text,
 * remove. Saves ordered {url, alt} via the product PATCH.
 * Honest not-configured state when no storage credentials exist.
 */
export function ProductImagesEditor({
  initial, onSave, onChange,
}: {
  initial: ProductImage[];
  /** Persist now (existing product). Omit in the add-product form,
   *  where images are held by the form and saved with the product. */
  onSave?: (images: ProductImage[]) => Promise<void>;
  onChange?: (images: ProductImage[]) => void;
}) {
  const [images, setImagesState] = useState<ProductImage[]>(initial);
  const setImages = (next: ProductImage[]
    | ((prev: ProductImage[]) => ProductImage[])) => {
    setImagesState((prev) => {
      const value = typeof next === "function"
        ? (next as (p: ProductImage[]) => ProductImage[])(prev) : next;
      onChange?.(value);
      return value;
    });
  };
  const [status, setStatus] = useState<{ configured: boolean; hint: string } | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/admin/uploads")
      .then((r) => r.json())
      .then((d) => setStatus({ configured: Boolean(d.configured), hint: d.hint ?? "" }))
      .catch(() => setStatus({ configured: false, hint: "Could not check image storage." }));
  }, []);

  function upload(file: File) {
    const check = validateImageUpload(file.type, file.size);
    if (!check.ok) { setMsg(check.error); return; }
    const form = new FormData();
    form.append("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin/uploads");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      setProgress(null);
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && data.url) {
          setImages((prev) => [...prev, {
            url: data.url, alt: "",
            ...(data.cardUrl ? { cardUrl: data.cardUrl } : {}),
            ...(data.blurDataUrl ? { blurDataUrl: data.blurDataUrl } : {}),
          }]);
          setMsg(onSave
            ? "Uploaded — set alt text, then Save images."
            : "Uploaded — set alt text; it saves with the new product.");
        } else setMsg(data.error ?? "Upload failed.");
      } catch { setMsg("Upload failed."); }
    };
    xhr.onerror = () => { setProgress(null); setMsg("Upload failed."); };
    xhr.send(form);
  }

  return (
    <div className="space-y-3">
      {status && !status.configured && (
        <p role="alert" className="rounded-xl bg-amber-50 border border-amber-300 p-3 text-sm text-amber-900">
          {status.hint} Existing /images/pickloo photos keep working.
        </p>
      )}
      <div
        className="rounded-xl border-2 border-dashed border-charcoal/25 p-4 text-center text-sm"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files?.[0];
          if (file) upload(file);
        }}
      >
        Drag &amp; drop a product photo here, or{" "}
        <button type="button" className="font-semibold underline"
          disabled={status?.configured === false}
          onClick={() => fileRef.current?.click()}>
          pick a file
        </button>{" "}
        (JPEG/PNG/WebP/AVIF, max 5MB)
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif"
          className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); }} />
        {progress !== null && (
          <div className="mt-2 h-2 rounded bg-charcoal/10" role="progressbar"
            aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-2 rounded bg-[#299A4A]" style={{ width: `${progress}%` }} />
          </div>
        )}
      </div>
      {images.length === 0 && (
        <p className="text-sm text-charcoal/65">
          No uploaded images — the default Pickloo photo is used. Upload one to replace it.
        </p>
      )}
      <ul className="space-y-2">
        {images.map((img, i) => (
          <li key={`${img.url}-${i}`} draggable
            onDragStart={() => setDragIndex(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragIndex !== null) setImages(moveImage(images, dragIndex, i));
              setDragIndex(null);
            }}
            className="flex flex-wrap items-center gap-3 rounded-xl border border-charcoal/15 p-2">
            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg">
              <FadeImage src={img.url} alt={img.alt} fill sizes="64px" className="object-cover" />
            </div>
            {i === 0
              ? <span className="rounded-full bg-[#299A4A] px-2 py-0.5 text-xs font-bold text-white">Primary</span>
              : <button type="button" className={btnGhost}
                  onClick={() => setImages(makePrimary(images, i))}>Make primary</button>}
            <input aria-label="Alt text" placeholder="Alt text (describe the photo)"
              className={`${inputClass} min-w-40 flex-1`} value={img.alt}
              onChange={(e) => setImages(images.map((x, j) =>
                j === i ? { ...x, alt: e.target.value } : x))} />
            <button type="button" className={btnGhost} aria-label="Move up"
              onClick={() => setImages(moveImage(images, i, i - 1))}>↑</button>
            <button type="button" className={btnGhost} aria-label="Move down"
              onClick={() => setImages(moveImage(images, i, i + 1))}>↓</button>
            <button type="button" className={btnGhost}
              onClick={() => setImages(images.filter((_, j) => j !== i))}>Remove</button>
          </li>
        ))}
      </ul>
      {(onSave || msg) && (
        <div className="flex items-center gap-3">
          {onSave && (
            <button type="button" className={btnPrimary}
              onClick={() => onSave(images).then(() => setMsg("Images saved."))
                .catch((e) => setMsg(e instanceof Error ? e.message : "Save failed."))}>
              Save images
            </button>
          )}
          {msg && <p role="status" className="text-sm text-charcoal/70">{msg}</p>}
        </div>
      )}
    </div>
  );
}
