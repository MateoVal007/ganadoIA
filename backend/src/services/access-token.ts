import jwt, { type SignOptions } from 'jsonwebtoken';

/** Aplica un límite más corto sin permitir extender la duración normal de una sesión. */
export function signSessionToken(
  payload: Record<string, unknown>,
  secret: string,
  options: SignOptions,
  shortSessionSeconds?: number,
) {
  const token = jwt.sign(payload, secret, options);
  if (shortSessionSeconds === undefined) return token;
  const claims = jwt.decode(token) as jwt.JwtPayload;
  if (typeof claims.iat !== 'number' || typeof claims.exp !== 'number')
    throw new Error('La sesión debe tener fecha de emisión y vencimiento.');
  return jwt.sign(
    { ...claims, exp: Math.min(claims.exp, claims.iat + shortSessionSeconds) },
    secret,
    { algorithm: 'HS256' },
  );
}
