import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { requireAdmin } from "@/lib/auth";
import { COLLECTIONS, getDb, getStorageBucket, logAdminActivity } from "@/lib/firebase-admin";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const ALLOWED_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);

function hasValidImageSignature(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return true;
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return true;
  }
  // GIF: GIF87a / GIF89a
  if (buf.subarray(0, 4).toString("ascii") === "GIF8") {
    return true;
  }
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return true;
  }
  return false;
}

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function GET() {
  try {
    const auth = await requireAdmin(["Owner", "Manager"]);
    if (!auth.ok) return auth.response;

    const byName = new Map<
      string,
      { filename: string; url: string; size: number; updatedAt: string; source: "storage" | "local" }
    >();

    try {
      const bucket = getStorageBucket();
      const [files] = await bucket.getFiles({ prefix: "uploads/" });
      for (const f of files) {
        const name = path.basename(f.name);
        if (!name || !ALLOWED_EXTS.has(path.extname(name).toLowerCase())) continue;
        byName.set(name, {
          filename: name,
          url: `/api/uploads/${encodeURIComponent(name)}`,
          size: Number(f.metadata?.size || 0),
          updatedAt: String(f.metadata?.updated || f.metadata?.timeCreated || ""),
          source: "storage",
        });
      }
    } catch {
      // Storage unavailable locally; fall back to public/uploads
    }

    try {
      const localDir = path.join(process.cwd(), "public", "uploads");
      const entries = await fs.readdir(localDir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isFile()) continue;
        if (!ALLOWED_EXTS.has(path.extname(entry.name).toLowerCase())) continue;
        if (byName.has(entry.name)) continue;
        const stat = await fs.stat(path.join(localDir, entry.name));
        byName.set(entry.name, {
          filename: entry.name,
          url: `/api/uploads/${encodeURIComponent(entry.name)}`,
          size: stat.size,
          updatedAt: stat.mtime.toISOString(),
          source: "local",
        });
      }
    } catch {
      // public/uploads may not exist yet
    }

    const files = Array.from(byName.values()).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
    return NextResponse.json({ files });
  } catch (err) {
    console.error("List uploads error:", err);
    return NextResponse.json(
      { error: "Failed to list media library" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin(["Owner", "Manager"]);
    if (!auth.ok) return auth.response;

    const formData = await request.formData();
    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Image file is required" },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        {
          error:
            "Unsupported image format. Use PNG, JPG, WebP, or GIF.",
        },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be 5 MB or smaller." },
        { status: 400 }
      );
    }

    const rawName = path
      .basename(file.name || "product.png")
      .replace(/[^a-zA-Z0-9._-]/g, "_");
    const ext = path.extname(rawName).toLowerCase();
    const safeExt = ALLOWED_EXTS.has(ext) ? rawName : `${rawName}.png`;
    const filename = `${Date.now()}-${safeExt}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    if (!hasValidImageSignature(buffer)) {
      return NextResponse.json(
        { error: "Uploaded file is not a valid PNG, JPG, WebP, or GIF image." },
        { status: 400 }
      );
    }

    try {
      const bucket = getStorageBucket();
      const storageFile = bucket.file(`uploads/${filename}`);
      await storageFile.save(buffer, {
        resumable: false,
        metadata: {
          contentType: file.type,
          cacheControl: "public, max-age=31536000, immutable",
        },
      });
    } catch (storageErr) {
      if (process.env.NODE_ENV === "production") {
        throw storageErr;
      }
      const localDir = path.join(process.cwd(), "public", "uploads");
      await fs.mkdir(localDir, { recursive: true });
      await fs.writeFile(path.join(localDir, filename), buffer);
    }

    return NextResponse.json({
      url: `/api/uploads/${encodeURIComponent(filename)}`,
      filename,
    });
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json(
      { error: "Failed to upload image" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireAdmin(["Owner", "Manager"]);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { searchParams } = new URL(request.url);
    const rawFilename = (searchParams.get("filename") || "").trim();
    const safeName = path.basename(decodeURIComponent(rawFilename));
    if (!safeName || safeName === "." || safeName === "..") {
      return NextResponse.json({ error: "Valid filename is required" }, { status: 400 });
    }

    let deletedAny = false;
    try {
      const bucket = getStorageBucket();
      const file = bucket.file(`uploads/${safeName}`);
      const [exists] = await file.exists();
      if (exists) {
        await file.delete();
        deletedAny = true;
      }
    } catch {
      // Ignore if storage isn't configured
    }

    try {
      const localPath = path.join(process.cwd(), "public", "uploads", safeName);
      await fs.unlink(localPath);
      deletedAny = true;
    } catch {
      // Ignore if local file doesn't exist
    }

    if (!deletedAny) {
      return NextResponse.json({ error: "Media file not found" }, { status: 404 });
    }

    const assetUrl = `/api/uploads/${encodeURIComponent(safeName)}`;
    const rawUrl = `/api/uploads/${safeName}`;
    const isTargetUrl = (u: unknown) => u === assetUrl || u === rawUrl;

    const db = getDb();
    const [prodsSnap, settingsSnap] = await Promise.all([
      db.collection(COLLECTIONS.products).get(),
      db.collection(COLLECTIONS.settings).doc("main").get(),
    ]);
    const batch = db.batch();
    let hasDbCleanup = false;
    for (const doc of prodsSnap.docs) {
      const p = doc.data() as { imageUrl?: string; galleryImages?: string[] };
      const patch: Record<string, unknown> = {};
      if (isTargetUrl(p.imageUrl)) {
        patch.imageUrl = "";
      }
      if (Array.isArray(p.galleryImages) && p.galleryImages.some(isTargetUrl)) {
        patch.galleryImages = p.galleryImages.filter((g) => !isTargetUrl(g));
      }
      if (Object.keys(patch).length > 0) {
        batch.update(doc.ref, patch);
        hasDbCleanup = true;
      }
    }
    if (settingsSnap.exists && isTargetUrl(settingsSnap.data()?.specialOfferImageUrl)) {
      batch.update(settingsSnap.ref, { specialOfferImageUrl: "" });
      hasDbCleanup = true;
    }
    if (hasDbCleanup) {
      await batch.commit();
    }

    await logAdminActivity({
      title: `Deleted media asset "${safeName}"`,
      by: session.name,
      dotColor: "bg-[#991B1B]",
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete upload error:", err);
    return NextResponse.json(
      { error: "Failed to delete media file" },
      { status: 500 }
    );
  }
}
