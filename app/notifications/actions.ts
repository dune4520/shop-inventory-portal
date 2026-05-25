"use server";

import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { UserRole } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function readInteger(formData: FormData, key: string) {
  const value = formData.get(key);
  const numberValue = Number.parseInt(typeof value === "string" ? value : "", 10);
  return Number.isFinite(numberValue) ? numberValue : 0;
}

function asUserRole(role: string | undefined) {
  return Object.values(UserRole).includes(role as UserRole) ? (role as UserRole) : null;
}

export async function markNotificationRead(formData: FormData) {
  const id = readInteger(formData, "id");

  if (!id) {
    return;
  }

  await prisma.notification.update({
    where: { id },
    data: {
      readAt: new Date()
    }
  });

  revalidatePath("/notifications");
}

export async function markMyNotificationsRead() {
  const session = await getServerSession(authOptions);
  const role = asUserRole(session?.user?.role);
  const email = session?.user?.email;

  if (!role && !email) {
    return;
  }

  await prisma.notification.updateMany({
    where: {
      readAt: null,
      OR: [
        ...(role ? [{ targetRole: role }] : []),
        ...(email ? [{ recipientEmail: email }] : [])
      ]
    },
    data: {
      readAt: new Date()
    }
  });

  revalidatePath("/notifications");
}
