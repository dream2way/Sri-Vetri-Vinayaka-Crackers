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
  "image/svg+xml",
]);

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
            "Unsupported image format. Use PNG, JPG, WebP, GIF, or SVG.",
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
    const filename = `${Date.now()}-${rawName}`;
    const buffer = Buffer.from(await file.arrayBuffer());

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
