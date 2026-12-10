import { NextResponse } from "next/server";
import path from "node:path";
import { getSessionUser } from "@/lib/auth";
import { getStorageBucket } from "@/lib/firebase-admin";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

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

export async function POST(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Admin authorization required" },
        { status: 403 }
      );
    }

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
    const safeExt = [".png", ".jpg", ".jpeg", ".webp", ".gif"].includes(ext)
      ? rawName
      : `${rawName}.png`;
    const filename = `${Date.now()}-${safeExt}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    if (!hasValidImageSignature(buffer)) {
      return NextResponse.json(
        { error: "Uploaded file is not a valid PNG, JPG, WebP, or GIF image." },
        { status: 400 }
      );
    }

    const bucket = getStorageBucket();
    const storageFile = bucket.file(`uploads/${filename}`);
    await storageFile.save(buffer, {
      resumable: false,
      metadata: {
        contentType: file.type,
        cacheControl: "public, max-age=31536000, immutable",
      },
    });

    return NextResponse.json({
      url: `/api/uploads/${encodeURIComponent(filename)}`,
      filename,
    });
  } catch (err) {
    console.error("Firebase Storage upload error:", err);
    return NextResponse.json(
      { error: "Failed to upload image" },
      { status: 500 }
    );
  }
}
