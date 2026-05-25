"use server";

import bcrypt from "bcrypt";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";

function readString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function readInteger(formData: FormData, key: string) {
  const value = Number.parseInt(readString(formData, key), 10);
  return Number.isFinite(value) ? value : 0;
}

function readRole(formData: FormData) {
  const role = readString(formData, "role");
  return Object.values(UserRole).includes(role as UserRole) ? (role as UserRole) : UserRole.TECHNICIAN;
}

function redirectWith(params: Record<string, string | number>) {
  const searchParams = new URLSearchParams(
    Object.entries(params).map(([key, value]) => [key, String(value)])
  );
  redirect(`/users?${searchParams.toString()}`);
}

function isActiveChecked(formData: FormData) {
  return formData.get("isActive") === "on";
}

export async function createShopUser(formData: FormData) {
  const email = readString(formData, "email").toLowerCase();
  const name = readString(formData, "name");
  const password = readString(formData, "password");
  const role = readRole(formData);

  if (!email || !password) {
    redirectWith({ error: "missing-user-fields" });
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.user.upsert({
    where: { email },
    create: {
      email,
      isActive: true,
      name: name || null,
      passwordHash,
      role
    },
    update: {
      isActive: true,
      name: name || null,
      passwordHash,
      role
    }
  });

  revalidatePath("/users");
  redirectWith({ success: "created", user: email });
}

export async function updateShopUser(formData: FormData) {
  const id = readInteger(formData, "id");
  const name = readString(formData, "name");
  const password = readString(formData, "password");
  const role = readRole(formData);
  const isActive = isActiveChecked(formData);

  if (!id) {
    redirectWith({ error: "missing-user" });
  }

  const updateData = {
    isActive,
    name: name || null,
    role,
    ...(password ? { passwordHash: await bcrypt.hash(password, 12) } : {})
  };

  await prisma.user.update({
    where: { id },
    data: updateData
  });

  revalidatePath("/users");
  redirectWith({ success: "updated" });
}
