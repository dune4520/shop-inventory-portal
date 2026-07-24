import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined;
};

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL!;
  const adapter = new PrismaPg({ connectionString });
  const basePrisma = new PrismaClient({ adapter });

  return basePrisma.$extends({
    query: {
      // Removed unused 'model' and 'operation' arguments to satisfy the compiler
      $allOperations: async ({ args, query }) => {
        const maxRetries = 3;
        let delay = 1000;

        for (let attempt = 1; attempt <= maxRetries; attempt++) {
          try {
            return await query(args);
          } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : '';
            const errorCode = (error as { code?: string })?.code;

            const isConnectionError = 
              errorMessage.includes('closed the connection') || 
              errorCode === 'P2024' ||
              errorMessage.includes("Can't reach database server");

            if (isConnectionError && attempt < maxRetries) {
              console.warn(`[Prisma] Connection lost. Retry attempt ${attempt}/${maxRetries} in ${delay}ms...`);
              
              try {
                await basePrisma.$disconnect();
              } catch {
                // Safely catch errors without defining an unused variable token
              }

              await new Promise((resolve) => setTimeout(resolve, delay));
              delay *= 2;
              continue; 
            }
            throw error;
          }
        }
      },
    },
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
