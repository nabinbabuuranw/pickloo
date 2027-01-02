"use client";

/**
 * Gallery editor: upload via /api/admin/uploads (progress bar, drag &
 * drop or pick, multiple files), add by URL/path, inline caption/alt
 * on every card (no separate off-screen form), reorder with up/down
 * buttons or drag, deactivate (row stays, hidden on storefront) as a
 * separate action from the real Delete (row + uploaded blob removed).
 * "Save gallery" PUTs the whole list; the server upserts by URL in
 * list order inside one transaction with an audit row.
 */
import { useEffect, useRef, useState } from "react";
import { Badge, btnGhost, btnPrimary, Card } from "./dashboard";
import { FadeImage } from "./motion/fade-image";
import { Field, inputClass } from "./ui";
import { AdminShell, adminSend, useAdminResource } from "./admin-real";
import { PanelSkeleton } from "@/components/delayed-skeleton";
import { validateImageUpload } from "@/lib/image-upload";
import {
  moveGalleryItem, renumberGallery, toGalleryItem, upsertGalleryItem,
  type GalleryItem,
} from "@/lib/gallery";

const serialize = (items: GalleryItem[]) => JSON.stringify(
  renumberGallery(items).map(({ id, url, caption, alt, blurDataUrl, isActive }) =>
    ({ id, url, caption, alt, blurDataUrl, isActive })));

export function RealGalleryPage() {
  const { data, error, load } = useAdminResource("gallery");
  const [items, setItems] = useState<GalleryItem[] | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [storage, setStorage] = useState<{ configured: boolean; hint: string } | null>(null);
  const [progress, setProgress] = useState<{ name: string; pct: number } | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [newUrl, setNewUrl] = useState("");
  const [newCaption, setNewCaption] = useState("");
  const [newAlt, setNewAlt] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  // Seed local state once the list first loads; later reloads (after
  // delete/deactivate) refresh only when there are no unsaved edits,
  // so a background reload can never eat typed captions.
  useEffect(() => {
    if (!Array.isArray(data)) return;
    const fresh = renumberGallery(data.map((r: Record<string, unknown>, i: number) =>
      toGalleryItem(r, i)));
    if (items === null || serialize(items) === savedSnapshot) {
      setItems(fresh);
      setSavedSnapshot(serialize(fresh));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  useEffect(() => {
    fetch("/api/admin/uploads")
      .then((r) => r.json())
      .then((d) => setStorage({ configured: Boolean(d.configured), hint: d.hint ?? "" }))
      .catch(() => setStorage({ configured: false, hint: "Could not check image storage." }));
  }, []);

  const dirty = items !== null && serialize(items) !== savedSnapshot;
  const patchLocal = (index: number, patch: Partial<GalleryItem>) =>
    setItems((prev) => prev && renumberGallery(
      prev.map((g, i) => i === index ? { ...g, ...patch } : g)));

  function uploadOne(file: File): Promise<void> {
    return new Promise((resolve) => {
      const check = validateImageUpload(file.type, file.size);
      if (!check.ok) { setMsg(`${file.name}: ${check.error}`); resolve(); return; }
      const form = new FormData();
      form.append("file", file);
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/admin/uploads");
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable)
          setProgress({ name: file.name, pct: Math.round((e.loaded / e.total) * 100) });
      };
      xhr.onload = () => {
        setProgress(null);
        try {
          const body = JSON.parse(xhr.responseText);
          if (xhr.status >= 200 && xhr.status < 300 && body.url) {
            setItems((prev) => prev && renumberGallery(upsertGalleryItem(prev, {
              id: null, url: body.url, caption: "",
              alt: body.alt ?? "", blurDataUrl: body.blurDataUrl ?? "",
              isActive: true, sortOrder: prev.length,
            })));
            setMsg("Uploaded — add a caption/alt if needed, then Save gallery.");
          } else setMsg(body.error ?? `Upload failed for ${file.name}.`);
        } catch { setMsg(`Upload failed for ${file.name}.`); }
        resolve();
      };
      xhr.onerror = () => { setProgress(null); setMsg(`Upload failed for ${file.name}.`); resolve(); };
      setProgress({ name: file.name, pct: 0 });
      xhr.send(form);
    });
  }

  async function uploadFiles(files: FileList | File[]) {
    for (const file of [...files]) await uploadOne(file);
    if (fileRef.current) fileRef.current.value = "";
  }

  function addByUrl() {
    const url = newUrl.trim();
    if (!url.startsWith("/") && !/^https?:\/\//.test(url)) {
      setMsg("Image must be a site path (/images/…) or an http(s) URL.");
      return;
    }
    const existed = items?.some((g) => g.url === url);
    setItems((prev) => prev && renumberGallery(upsertGalleryItem(prev, {
      id: null, url, caption: newCaption.trim(), alt: newAlt.trim(),
      blurDataUrl: "", isActive: true, sortOrder: prev.length,
    })));
    setNewUrl(""); setNewCaption(""); setNewAlt("");
    setMsg(existed
      ? "That URL is already in the gallery — its entry was updated in place. Save gallery to publish."
      : "Added — Save gallery to publish.");
  }

  async function save() {
    if (!items) return;
    setBusy(true);
    try {
      const result = await adminSend("PUT", "/api/admin/gallery", {
        items: renumberGallery(items).map((g) => ({
          id: g.id, url: g.url, caption: g.caption, alt: g.alt,
          blurDataUrl: g.blurDataUrl, isActive: g.isActive,
          sortOrder: g.sortOrder,
        })),
      });
      const fresh = renumberGallery((result.data ?? []).map(
        (r: Record<string, unknown>, i: number) => toGalleryItem(r, i)));
      setItems(fresh);
      setSavedSnapshot(serialize(fresh));
      const removed = result.deletedUrls?.length ?? 0;
      setMsg(`Gallery saved — active images show on the homepage in this order.${removed ? ` ${removed} removed image(s) deleted.` : ""}`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Save failed");
    } finally { setBusy(false); }
  }

  async function toggleActive(index: number) {
    const item = items?.[index];
    if (!item) return;
    const nextActive = !item.isActive;
    if (item.id === null) { // unsaved: local only until Save
      patchLocal(index, { isActive: nextActive });
      setMsg(nextActive ? "Marked active — Save gallery to publish."
        : "Marked inactive — Save gallery to publish.");
      return;
    }
    setBusy(true);
    try {
      await adminSend("PATCH", `/api/admin/gallery/${item.id}`,
        { isActive: nextActive });
      patchLocal(index, { isActive: nextActive });
      // Keep the snapshot in step so this alone does not read as dirty.
      setSavedSnapshot((snap) => {
        if (!snap) return snap;
        const parsed = JSON.parse(snap) as { id: number | null; isActive: boolean }[];
        return JSON.stringify(parsed.map((g) =>
          g.id === item.id ? { ...g, isActive: nextActive } : g));
      });
      setMsg(nextActive
        ? "Reactivated — it shows on the homepage again."
        : "Deactivated — hidden on the homepage, row kept. Delete is separate.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not update");
    } finally { setBusy(false); }
  }

  async function deleteReal(index: number) {
    const item = items?.[index];
    if (!item) return;
    if (!window.confirm(
      `Delete this gallery image permanently?${item.id !== null
        ? " The row and its uploaded file are removed."
        : " It has not been saved yet; its uploaded file is removed."}`))
      return;
    setBusy(true);
    try {
      if (item.id !== null) {
        const result = await adminSend("DELETE", `/api/admin/gallery/${item.id}`);
        const blobNote = result.deleted?.blobApplicable
          ? result.deleted.blobsDeleted > 0
            ? " Uploaded file deleted too."
            : " Row deleted; storage did not confirm the file delete."
          : "";
        setMsg(`Deleted permanently.${blobNote}`);
      } else {
        // Unsaved upload: clean its blob so storage has no orphan.
        await adminSend("DELETE", "/api/admin/uploads", { url: item.url })
          .catch(() => undefined);
        setMsg("Removed (it was not saved yet).");
      }
      setItems((prev) => prev && renumberGallery(
        prev.filter((_, i) => i !== index)));
      setSavedSnapshot((snap) => {
        if (!snap || item.id === null) return snap;
        const parsed = JSON.parse(snap) as { id: number | null }[];
        return JSON.stringify(parsed.filter((g) => g.id !== item.id));
      });
      load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Delete failed");
    } finally { setBusy(false); }
  }

  return (
    <AdminShell title="Gallery" error={data === null ? error : ""}>
      <div className="space-y-6">
        <Card title="Add images">
          <p className="mb-4 text-sm text-charcoal/65">
            Active images appear in the homepage gallery strip in the order
            below. Upload, or add an existing site path / URL, edit caption
            and alt text inline on each card, reorder, then Save gallery.
          </p>
          {storage && !storage.configured && (
            <p role="alert" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              {storage.hint} Adding by site path / URL still works.
            </p>
          )}
          <div
            className="rounded-xl border-2 border-dashed border-charcoal/25 p-4 text-center text-sm"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files?.length) void uploadFiles(e.dataTransfer.files);
            }}
          >
            Drag &amp; drop photos here, or{" "}
            <button type="button" className="font-semibold underline"
              disabled={storage?.configured === false || progress !== null}
              onClick={() => fileRef.current?.click()}>
              pick files
            </button>{" "}
            (JPEG/PNG/WebP/AVIF/HEIC, max 5MB each)
            <input ref={fileRef} type="file" multiple
              accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif"
              className="hidden" aria-label="Upload gallery images"
              onChange={(e) => { if (e.target.files?.length) void uploadFiles(e.target.files); }} />
            {progress !== null && (
              <div className="mt-3 text-left">
                <p className="text-xs font-semibold">
                  Uploading {progress.name} — {progress.pct}%
                </p>
                <div className="mt-1 h-2 rounded bg-charcoal/10" role="progressbar"
                  aria-label={`Upload progress for ${progress.name}`}
                  aria-valuenow={progress.pct} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-2 rounded bg-primary-dark transition-[width]"
                    style={{ width: `${progress.pct}%` }} />
                </div>
              </div>
            )}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Field label="Or image path / URL" htmlFor="g-new-url">
              <input id="g-new-url" className={inputClass} value={newUrl}
                placeholder="/images/pickloo/… or https://…"
                onChange={(e) => setNewUrl(e.target.value)} /></Field>
            <Field label="Caption (optional)" htmlFor="g-new-caption">
              <input id="g-new-caption" className={inputClass} value={newCaption}
                onChange={(e) => setNewCaption(e.target.value)} /></Field>
            <Field label="Alt text (optional)" htmlFor="g-new-alt">
              <input id="g-new-alt" className={inputClass} value={newAlt}
                onChange={(e) => setNewAlt(e.target.value)} /></Field>
          </div>
          <button type="button" className={`${btnGhost} mt-3`} onClick={addByUrl}>
            Add by URL
          </button>
        </Card>

        <Card title={`Gallery images${items ? ` (${items.length})` : ""}`}>
          {items === null ? <PanelSkeleton /> : items.length === 0 ? (
            <p className="text-charcoal/65">
              No gallery images. The homepage strip stays hidden until you
              add one above and Save.
            </p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((g, i) => (
                <li key={`${g.id ?? "new"}-${g.url}`}
                  draggable
                  onDragStart={() => setDragIndex(i)}
                  onDragEnd={() => { setDragIndex(null); setDropIndex(null); }}
                  onDragOver={(e) => { e.preventDefault(); setDropIndex(i); }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIndex !== null)
                      setItems((prev) => prev && moveGalleryItem(prev, dragIndex, i));
                    setDragIndex(null); setDropIndex(null);
                  }}
                  className={`rounded-2xl border p-3 ${dropIndex === i && dragIndex !== null && dragIndex !== i
                    ? "border-primary-dark ring-2 ring-primary-dark/30" : "border-line"} ${g.isActive ? "" : "opacity-75"}`}>
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-warm">
                    <FadeImage src={g.url} alt={g.alt || g.caption || "Gallery image"}
                      fill sizes="(max-width: 640px) 90vw, 400px" className="object-cover" />
                  </div>
                  <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-charcoal/65">
                    <span className="cursor-grab font-bold" aria-hidden="true">⠿</span>
                    <span>#{i + 1}</span>
                    {!g.isActive && <Badge tone="red">Inactive</Badge>}
                    {g.id === null && <Badge tone="amber">Unsaved</Badge>}
                    <span className="min-w-0 flex-1 truncate">{g.url}</span>
                  </p>
                  <div className="mt-2 grid gap-2">
                    <Field label="Caption" htmlFor={`g-caption-${i}`}>
                      <input id={`g-caption-${i}`} className={inputClass}
                        value={g.caption} placeholder="Shown under the photo"
                        onChange={(e) => patchLocal(i, { caption: e.target.value })} />
                    </Field>
                    <Field label="Alt text" htmlFor={`g-alt-${i}`}>
                      <input id={`g-alt-${i}`} className={inputClass}
                        value={g.alt} placeholder="Describe the photo"
                        onChange={(e) => patchLocal(i, { alt: e.target.value })} />
                    </Field>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className={btnGhost} disabled={i === 0 || busy}
                      aria-label={`Move image ${i + 1} up`}
                      onClick={() => setItems((prev) => prev && moveGalleryItem(prev, i, i - 1))}>
                      ↑ Up</button>
                    <button type="button" className={btnGhost}
                      disabled={i === items.length - 1 || busy}
                      aria-label={`Move image ${i + 1} down`}
                      onClick={() => setItems((prev) => prev && moveGalleryItem(prev, i, i + 1))}>
                      ↓ Down</button>
                    <button type="button" className={btnGhost} disabled={busy}
                      onClick={() => void toggleActive(i)}>
                      {g.isActive ? "Deactivate" : "Reactivate"}</button>
                    <button type="button" disabled={busy}
                      className="inline-flex min-h-11 items-center justify-center rounded-full border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-700 transition-colors hover:border-red-500 disabled:cursor-not-allowed disabled:opacity-50"
                      onClick={() => void deleteReal(i)}>
                      Delete</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="button" className={btnPrimary}
              disabled={busy || items === null || !dirty} onClick={() => void save()}>
              {busy ? "Working…" : "Save gallery"}
            </button>
            {dirty && <span className="text-sm font-semibold text-amber-700">
              Unsaved changes</span>}
            {msg && <p role="status" className="text-sm font-semibold text-primary-dark">{msg}</p>}
          </div>
          <p className="mt-2 text-xs text-charcoal/65">
            Drag a card or use Up/Down to reorder. Deactivate hides an image
            but keeps it here; Delete removes the row and its uploaded file
            permanently.
          </p>
        </Card>
      </div>
    </AdminShell>
  );
}
