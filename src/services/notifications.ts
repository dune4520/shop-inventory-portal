import { NotificationType, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type CreateNotificationInput = {
  actionUrl?: string | null;
  message: string;
  recipientEmail?: string | null;
  targetRole?: UserRole | null;
  title: string;
  type?: NotificationType;
};

export async function createNotification({
  actionUrl = null,
  message,
  recipientEmail = null,
  targetRole = null,
  title,
  type = NotificationType.INFO
}: CreateNotificationInput) {
  return prisma.notification.create({
    data: {
      actionUrl,
      message,
      recipientEmail,
      targetRole,
      title,
      type
    }
  });
}

export async function notifyRoles(
  roles: UserRole[],
  notification: Omit<CreateNotificationInput, "targetRole" | "recipientEmail">
) {
  await Promise.all(
    roles.map((targetRole) =>
      createNotification({
        ...notification,
        targetRole
      })
    )
  );
}
