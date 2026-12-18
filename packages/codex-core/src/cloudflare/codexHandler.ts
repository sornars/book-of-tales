export interface CodexR2ObjectBody {
  body: ReadableStream<Uint8Array> | string | ArrayBuffer | null;
  httpEtag?: string;
  size?: number;
}

export interface CodexR2Bucket {
  get(key: string): Promise<CodexR2ObjectBody | null>;
  put?(
    key: string,
    value: ArrayBuffer | Uint8Array | string,
    options?: { httpMetadata?: { contentType?: string } },
  ): Promise<unknown>;
}

export interface CodexFunctionEnv {
  CODEX_BUCKET?: CodexR2Bucket;
  CODEX_SYNC_KEY?: string;
}

export interface CodexFunctionContext {
  request: Request;
  env: CodexFunctionEnv;
}

const NO_STORE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
};

function jsonError(status: number, error: string, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: {
      ...NO_STORE_HEADERS,
      ...extraHeaders,
    },
  });
}

export async function constantTimeBearerMatch(provided: string, expected: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [digestA, digestB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(provided)),
    crypto.subtle.digest('SHA-256', encoder.encode(expected)),
  ]);
  const bytesA = new Uint8Array(digestA);
  const bytesB = new Uint8Array(digestB);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < bytesA.length; i += 1) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}

export function extractBearerToken(request: Request): string | null {
  const auth = request.headers.get('Authorization');
  if (!auth) return null;
  const match = /^Bearer\s+(.+)$/i.exec(auth.trim());
  return match ? match[1].trim() : null;
}

/**
 * Serves private R2 codex artifacts (`meta.json` or `tales.json`) behind constant-time Bearer auth.
 */
export async function handleCodexRequest(
  context: CodexFunctionContext,
  gameSlug: string,
  resource: 'meta' | 'tales',
): Promise<Response> {
  if (context.request.method !== 'GET') {
    return jsonError(405, 'Method Not Allowed', { Allow: 'GET' });
  }

  const bucket = context.env.CODEX_BUCKET;
  const expectedKey = context.env.CODEX_SYNC_KEY?.trim() ?? '';
  if (!bucket || !expectedKey) {
    return jsonError(503, 'Codex sync is not configured.');
  }

  const provided = extractBearerToken(context.request);
  if (!provided || !(await constantTimeBearerMatch(provided, expectedKey))) {
    return jsonError(401, 'Unauthorized.', {
      'WWW-Authenticate': 'Bearer realm="codex"',
    });
  }

  const objectKey = `${gameSlug}/${resource === 'meta' ? 'meta.json' : 'tales.json'}`;
  const object = await bucket.get(objectKey);
  if (!object || object.body === null) {
    return jsonError(404, 'Codex resource not found.');
  }

  const headers: Record<string, string> = {
    ...NO_STORE_HEADERS,
  };
  if (object.httpEtag) {
    headers.ETag = object.httpEtag;
  }

  return new Response(object.body as BodyInit, {
    status: 200,
    headers,
  });
}
