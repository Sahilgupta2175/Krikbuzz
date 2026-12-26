import { createHash, generateKeyPairSync, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';

// A stand-in for MyAuth: the same OpenID Connect endpoints, with real signatures and a real PKCE check. It asks nobody for
// a password and signs in `person`. The SDK allows plain http only on "localhost".
type Person = { sub: string; email?: string; email_verified?: boolean; name?: string; given_name?: string };

export async function startFakeMyAuth(port: number, clientSecret: string) {
  const issuer = `http://localhost:${port}`;
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const codes = new Map<string, { nonce: string; challenge: string; clientId: string; person: Person }>();
  const people = new Map<string, Person>();
  const provider = {
    person: { sub: randomUUID(), email: `ma+${randomUUID()}@test.krikbuzz.live`, email_verified: true, name: 'Riya Sharma', given_name: 'Riya' } as Person,
    /** What the next visit to the sign-in page answers instead of a code, e.g. access_denied */
    refuse: null as string | null,
    close: () => new Promise((resolve) => server.close(resolve)),
  };

  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', issuer);
    const json = (status: number, body: unknown) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      switch (url.pathname) {
        case '/.well-known/openid-configuration':
          return json(200, {
            issuer, authorization_endpoint: `${issuer}/authorize`, token_endpoint: `${issuer}/token`, userinfo_endpoint: `${issuer}/userinfo`, jwks_uri: `${issuer}/jwks`,
            response_types_supported: ['code'], subject_types_supported: ['public'], id_token_signing_alg_values_supported: ['RS256'], code_challenge_methods_supported: ['S256'],
          });
        case '/jwks':
          return json(200, { keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' }] });
        case '/authorize': {
          const q = url.searchParams;
          const back = new URL(q.get('redirect_uri') as string);
          back.searchParams.set('state', q.get('state') as string);
          if (provider.refuse) back.searchParams.set('error', provider.refuse);
          else {
            const code = randomUUID();
            codes.set(code, { nonce: q.get('nonce') as string, challenge: q.get('code_challenge') as string, clientId: q.get('client_id') as string, person: provider.person });
            back.searchParams.set('code', code);
          }
          provider.refuse = null;
          return res.writeHead(302, { Location: back.href }).end();
        }
        case '/token': {
          const body = new URLSearchParams(raw);
          const grant = codes.get(body.get('code') as string);
          codes.delete(body.get('code') as string);
          if (body.get('client_secret') !== clientSecret) return json(401, { error: 'invalid_client' });
          if (!grant || createHash('sha256').update(body.get('code_verifier') as string).digest('base64url') !== grant.challenge) return json(400, { error: 'invalid_grant' });
          const access = randomUUID();
          people.set(access, grant.person);
          const id_token = jwt.sign({ nonce: grant.nonce }, privateKey, { algorithm: 'RS256', keyid: 'k1', issuer, audience: grant.clientId, subject: grant.person.sub, expiresIn: 900 });
          return json(200, { access_token: access, token_type: 'Bearer', expires_in: 900, id_token });
        }
        case '/userinfo': {
          const person = people.get((req.headers.authorization ?? '').replace(/^Bearer /i, ''));
          return person ? json(200, person) : json(401, { error: 'invalid_token' });
        }
        default:
          return json(404, {});
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(port, resolve));
  return provider;
}

// The browser tests start it as a program: tsx fake-myauth.ts <port> <client secret>
if (process.argv[1] === fileURLToPath(import.meta.url)) await startFakeMyAuth(Number(process.argv[2]), process.argv[3] as string);
