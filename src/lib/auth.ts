import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "mk_ducorte_session";

export interface SessionPayload {
  barberId: string;
  email: string;
  name: string;
  role: string;
  tokenVersion?: number;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET environment variable is required in production.");
  }
  return new TextEncoder().encode(
    secret || "mk-ducorte-dev-secret-change-in-production-9f8e7d6c5b4a"
  );
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.barberId === "string" &&
      typeof payload.email === "string" &&
      typeof payload.name === "string" &&
      typeof payload.role === "string"
    ) {
      return {
        barberId: payload.barberId,
        email: payload.email,
        name: payload.name,
        role: payload.role,
        tokenVersion:
          typeof payload.tokenVersion === "number" ? payload.tokenVersion : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const { prisma } = await import("@/lib/prisma");
  const barber = await prisma.barber.findUnique({
    where: { id: payload.barberId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      tokenVersion: true,
    },
  });

  if (!barber || !barber.isActive || barber.tokenVersion !== (payload.tokenVersion ?? 0)) {
    return null;
  }

  return {
    barberId: barber.id,
    email: barber.email,
    name: barber.name,
    role: barber.role,
    tokenVersion: barber.tokenVersion,
  };
}

export async function requireAdminSession(): Promise<SessionPayload> {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  return session;
}
