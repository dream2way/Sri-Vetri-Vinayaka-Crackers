import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { getSessionUser } from "@/lib/auth";
import { normalizeIndianPhone } from "@/lib/utils";
import type { DbUser } from "@/lib/serializers";

export async function PATCH(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "CUSTOMER") {
      return NextResponse.json(
        { error: "Customer sign-in required" },
        { status: 401 }
      );
    }

    const db = getDb();
    const userRef = db.collection(COLLECTIONS.users).doc(session.userId);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }

    const patch: Record<string, unknown> = {};
    if (body.name !== undefined) {
      const nextName = String(body.name).trim();
      if (!nextName) {
        return NextResponse.json(
          { error: "Full name cannot be empty." },
          { status: 400 }
        );
      }
      patch.name = nextName;
    }
    if (body.phone !== undefined) {
      const nextPhone = String(body.phone).trim();
      const normalized = normalizeIndianPhone(nextPhone);
      if (nextPhone && normalized.length !== 10) {
        return NextResponse.json(
          { error: "Please enter a valid 10-digit mobile number." },
          { status: 400 }
        );
      }
      if (normalized.length === 10) {
        const dupSnap = await db
          .collection(COLLECTIONS.users)
          .where("phoneNormalized", "==", normalized)
          .get();
        if (dupSnap.docs.some((d) => d.id !== session.userId)) {
          return NextResponse.json(
            { error: "This mobile number is already linked to another account." },
            { status: 409 }
          );
        }
      }
      if (nextPhone) {
        const exactSnap = await db
          .collection(COLLECTIONS.users)
          .where("phone", "==", nextPhone)
          .get();
        if (exactSnap.docs.some((d) => d.id !== session.userId)) {
          return NextResponse.json(
            { error: "This mobile number is already linked to another account." },
            { status: 409 }
          );
        }
      }
      patch.phone = nextPhone;
      patch.phoneNormalized = normalized;
    }
    if (body.city !== undefined) patch.city = String(body.city).trim();
    if (body.whatsappConsent !== undefined) {
      patch.whatsappConsent = Boolean(body.whatsappConsent);
    }
    if (body.offerAlerts !== undefined) {
      patch.offerAlerts = Boolean(body.offerAlerts);
    }

    if (Object.keys(patch).length === 0) {
      return NextResponse.json(
        { error: "No valid profile fields provided" },
        { status: 400 }
      );
    }

    await userRef.update(patch);
    const updatedSnap = await userRef.get();
    const updated = updatedSnap.data() as DbUser;

    return NextResponse.json({
      profile: {
        name: updated.name,
        email: updated.email,
        phone: updated.phone,
        city: updated.city,
        whatsappConsent: updated.whatsappConsent,
        offerAlerts: updated.offerAlerts,
      },
    });
  } catch (err) {
    console.error("Update profile error:", err);
    return NextResponse.json(
      { error: "Failed to update profile" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "CUSTOMER") {
      return NextResponse.json(
        { error: "Customer sign-in required" },
        { status: 401 }
      );
    }

    const db = getDb();
    const userRef = db.collection(COLLECTIONS.users).doc(session.userId);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }

    if (body.action === "add_address") {
      const addr = body.address ?? {};
      const line = String(addr.line || "").trim();
      const city = String(addr.city || "").trim();
      const pincode = String(addr.pincode || "").trim();
      if (!line || !city || !/^\d{6}$/.test(pincode)) {
        return NextResponse.json(
          { error: "Street address, city, and a valid 6-digit pincode are required." },
          { status: 400 }
        );
      }
      const newAddress = {
        id: `addr-${crypto.randomUUID().slice(0, 8)}`,
        label: String(addr.label || "").trim() || "Home",
        name: String(addr.name || "").trim() || session.name,
        line,
        city,
        pincode,
        phone: String(addr.phone || "").trim(),
        isDefault: Boolean(addr.isDefault),
      };

      await db.runTransaction(async (tx) => {
        const snap = await tx.get(userRef);
        const user = (snap.data() as DbUser | undefined) ?? { addresses: [] };
        const existing = Array.isArray(user.addresses) ? user.addresses : [];
        const nextAddresses = newAddress.isDefault
          ? existing.map((a) => ({ ...a, isDefault: false }))
          : existing;
        tx.update(userRef, { addresses: [...nextAddresses, newAddress] });
      });

      return NextResponse.json({ address: newAddress });
    }

    if (body.action === "set_default_address") {
      const targetId = String(body.id || "");
      const found = await db.runTransaction(async (tx) => {
        const snap = await tx.get(userRef);
        const user = snap.data() as DbUser | undefined;
        const existing = Array.isArray(user?.addresses) ? user.addresses : [];
        if (!existing.some((a) => a.id === targetId)) return false;
        tx.update(userRef, {
          addresses: existing.map((a) => ({
            ...a,
            isDefault: a.id === targetId,
          })),
        });
        return true;
      });

      if (!found) {
        return NextResponse.json(
          { error: "Address not found" },
          { status: 404 }
        );
      }
      return NextResponse.json({ ok: true });
    }

    if (body.action === "save_list") {
      const listName = String(body.name || "").trim() || "Saved Festive List";
      const productIds = Array.isArray(body.productIds)
        ? Array.from(new Set(body.productIds.map((id: unknown) => String(id).trim()).filter(Boolean)))
        : [];
      const newList = {
        id: `list-${crypto.randomUUID().slice(0, 8)}`,
        name: listName,
        date: new Date().toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
        productIds,
      };

      await db.runTransaction(async (tx) => {
        const snap = await tx.get(userRef);
        const user = snap.data() as DbUser | undefined;
        const existing = Array.isArray(user?.savedLists)
          ? user.savedLists
          : [];
        tx.update(userRef, { savedLists: [newList, ...existing] });
      });

      return NextResponse.json({ list: newList });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    console.error("Account POST error:", err);
    return NextResponse.json(
      { error: "Account action failed" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "CUSTOMER") {
      return NextResponse.json(
        { error: "Customer sign-in required" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const addressId = searchParams.get("addressId");
    const listId = searchParams.get("listId");
    if (!addressId && !listId) {
      return NextResponse.json(
        { error: "addressId or listId required" },
        { status: 400 }
      );
    }

    const db = getDb();
    const userRef = db.collection(COLLECTIONS.users).doc(session.userId);
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(userRef);
      const user = snap.data() as DbUser | undefined;
      if (addressId) {
        const existing = Array.isArray(user?.addresses) ? user.addresses : [];
        const remaining = existing.filter((a) => a.id !== addressId);
        if (remaining.length > 0 && !remaining.some((a) => a.isDefault)) {
          remaining[0] = { ...remaining[0], isDefault: true };
        }
        tx.update(userRef, { addresses: remaining });
      }
      if (listId) {
        const existingLists = Array.isArray(user?.savedLists) ? user.savedLists : [];
        tx.update(userRef, {
          savedLists: existingLists.filter((l) => l.id !== listId),
        });
      }
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete account item error:", err);
    return NextResponse.json(
      { error: "Failed to delete item" },
      { status: 500 }
    );
  }
}
