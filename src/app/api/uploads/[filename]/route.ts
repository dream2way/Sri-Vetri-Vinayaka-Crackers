import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { getStorageBucket } from "@/lib/firebase-admin";

const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await params;
    const safeName = path.basename(decodeURIComponent(filename));
    const ext = path.extname(safeName).toLowerCase();
    const contentType = MIME_BY_EXT[ext] || "application/octet-stream";

    let data: Buffer | null = null;

    try {
      const bucket = getStorageBucket();
      const [fileBuffer] = await bucket.file(`uploads/${safeName}`).download();
      data = fileBuffer;
    } catch {
      // Fallback for legacy bundled assets in public/uploads
      const localPath = path.join(process.cwd(), "public", "uploads", safeName);
      data = await fs.readFile(localPath);
    }

    return new NextResponse(new Uint8Array(data), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Image not found" }, { status: 404 });
  }
}
