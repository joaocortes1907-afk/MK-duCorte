import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const CLIENT_COOKIE_NAME = "mk_ducorte_client_session";

export interface ClientSessionPayload {
  clientId: string;
  email: string;
  name: string;
  phone: string;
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

export async function signClientToken(payload: ClientSessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifyClientToken(token: string): Promise<ClientSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.clientId === "string" &&
      typeof payload.email === "string" &&
      typeof payload.name === "string" &&
      typeof payload.phone === "string"
    ) {
      return {
        clientId: payload.clientId,
        email: payload.email,
        name: payload.name,
        phone: payload.phone,
        tokenVersion:
          typeof payload.tokenVersion === "number" ? payload.tokenVersion : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getClientSession(): Promise<ClientSessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(CLIENT_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifyClientToken(token);
  if (!payload) return null;

  const { prisma } = await import("@/lib/prisma");
  const client = await prisma.client.findUnique({
    where: { id: payload.clientId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      tokenVersion: true,
    },
  });

  if (!client || client.tokenVersion !== (payload.tokenVersion ?? 0)) {
    return null;
  }

  return {
    clientId: client.id,
    name: client.name,
    email: client.email,
    phone: client.phone,
    tokenVersion: client.tokenVersion,
  };
}
