// Images are stored in IndexedDB separately from the main state, so that
// ordinary state writes stay small. State only keeps the image id.
// With Supabase configured, each image is also uploaded to the private "images"
// storage bucket at <user id>/<image id>.jpg, and downloaded on devices that lack it.
import { get, set, del } from 'idb-keyval';
import { useEffect, useState } from 'react';
import { uid } from './util';
import { supabase } from './supabase';

const cache = new Map<string, string>();
const key = (id: string) => `minxag-img:${id}`;
const BUCKET = 'images';

async function userId() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}
const pathOf = (uidv: string, id: string) => `${uidv}/${id}.jpg`;

function dataUrlToBlob(dataUrl: string) {
  const [head, b64] = dataUrl.split(',');
  const type = /data:([^;]+)/.exec(head)?.[1] ?? 'image/jpeg';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}
const blobToDataUrl = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = () => rej(r.error); r.readAsDataURL(b); });

async function uploadImage(id: string, dataUrl: string) {
  const u = await userId();
  if (!supabase || !u) return;
  const { error } = await supabase.storage.from(BUCKET).upload(pathOf(u, id), dataUrlToBlob(dataUrl), { upsert: true, contentType: 'image/jpeg' });
  if (error) console.warn('[minxag] Could not upload image:', error.message);
}

async function downloadImage(id: string): Promise<string | undefined> {
  const u = await userId();
  if (!supabase || !u) return undefined;
  const { data, error } = await supabase.storage.from(BUCKET).download(pathOf(u, id));
  if (error || !data) return undefined;
  return blobToDataUrl(data);
}

/** Upload the account's images that are only on this device (run after sign-in). */
export async function syncImages(ids: string[]) {
  const u = await userId();
  if (!supabase || !u || !ids.length) return;
  const { data, error } = await supabase.storage.from(BUCKET).list(u, { limit: 1000 });
  if (error) { console.warn('[minxag] Could not list images:', error.message); return; }
  const there = new Set((data ?? []).map((f) => f.name.replace(/\.jpg$/, '')));
  for (const id of ids) {
    if (there.has(id)) continue;
    const v = await get<string>(key(id));
    if (v) await uploadImage(id, v);
  }
}

/** Downscale an uploaded file and return it as a JPEG data URL. */
export function fileToDataUrl(file: File, maxSize = 1600, quality = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('The selected file is not a valid image.'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export async function saveImage(file: File, maxSize?: number): Promise<string> {
  const dataUrl = await fileToDataUrl(file, maxSize);
  const id = uid();
  await set(key(id), dataUrl);
  cache.set(id, dataUrl);
  void uploadImage(id, dataUrl);
  return id;
}

export async function putImage(id: string, dataUrl: string) {
  await set(key(id), dataUrl);
  cache.set(id, dataUrl);
  void uploadImage(id, dataUrl);
}

export async function loadImage(id: string): Promise<string | undefined> {
  if (cache.has(id)) return cache.get(id);
  let v = await get<string>(key(id));
  if (!v) {
    v = await downloadImage(id); // made on another device
    if (v) await set(key(id), v);
  }
  if (v) cache.set(id, v);
  return v;
}

export async function deleteImage(id: string) {
  cache.delete(id);
  await del(key(id));
  const u = await userId();
  if (supabase && u) await supabase.storage.from(BUCKET).remove([pathOf(u, id)]);
}

export function useImage(id: string | undefined): string | undefined {
  const [src, setSrc] = useState<string | undefined>(id ? cache.get(id) : undefined);
  useEffect(() => {
    let alive = true;
    if (!id) {
      setSrc(undefined);
      return;
    }
    loadImage(id).then((v) => alive && setSrc(v));
    return () => {
      alive = false;
    };
  }, [id]);
  return src;
}
