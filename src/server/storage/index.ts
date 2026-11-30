import "server-only";
import { isDemo } from "../config";
import { signFileToken } from "./signed-token";

/** Platnost podepsaných odkazů na dokumenty (s). */
export const SIGNED_URL_TTL_S = 60;
const BUCKET = "documents";

export interface DocumentStorage {
  put(path: string, bytes: Uint8Array, contentType: string): Promise<void>;
  get(path: string): Promise<Uint8Array>;
  remove(paths: string[]): Promise<void>;
  /** Krátkodobý podepsaný odkaz. Volat jen po kontrole oprávnění (RLS) a se zápisem do auditu. */
  signedUrl(path: string, options?: { download?: string }): Promise<string>;
}

type DemoFile = { bytes: Uint8Array; contentType: string };
const g = globalThis as unknown as { __uvFiles?: Map<string, DemoFile> };

/** Demo: soubory v paměti serveru, odkazy podepsané HMAC (`/api/soubory/[token]`). */
export function demoFiles() {
  g.__uvFiles ??= new Map();
  return g.__uvFiles;
}

const demoStorage: DocumentStorage = {
  async put(path, bytes, contentType) {
    if (demoFiles().has(path)) throw new Error("Soubor už existuje");
    demoFiles().set(path, { bytes, contentType });
  },
  async get(path) {
    const file = demoFiles().get(path);
    if (!file) throw new Error("Soubor nenalezen");
    return file.bytes;
  },
  async remove(paths) {
    for (const p of paths) demoFiles().delete(p);
  },
  async signedUrl(path, options) {
    return `/api/soubory/${signFileToken(path, SIGNED_URL_TTL_S, options?.download)}`;
  },
};

async function supabaseStorage(): Promise<DocumentStorage> {
  const { supabaseAdmin } = await import("../auth/supabase");
  const bucket = () => supabaseAdmin().storage.from(BUCKET);
  return {
    async put(path, bytes, contentType) {
      const { error } = await bucket().upload(path, bytes, { contentType, upsert: false });
      if (error) throw new Error(`Úložiště: ${error.message}`);
    },
    async get(path) {
      const { data, error } = await bucket().download(path);
      if (error || !data) throw new Error(`Úložiště: ${error?.message ?? "nenalezeno"}`);
      return new Uint8Array(await data.arrayBuffer());
    },
    async remove(paths) {
      if (!paths.length) return;
      const { error } = await bucket().remove(paths);
      if (error) throw new Error(`Úložiště: ${error.message}`);
    },
    async signedUrl(path, options) {
      const { data, error } = await bucket().createSignedUrl(
        path,
        SIGNED_URL_TTL_S,
        options?.download ? { download: options.download } : undefined,
      );
      if (error || !data) throw new Error(`Úložiště: ${error?.message ?? "nelze podepsat"}`);
      return data.signedUrl;
    },
  };
}

export async function getStorage(): Promise<DocumentStorage> {
  return isDemo ? demoStorage : supabaseStorage();
}
