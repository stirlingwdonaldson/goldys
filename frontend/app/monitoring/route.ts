

export const dynamic = "force-dynamic";

const MAX_ENVELOPE_BYTES = 1_000_000;

function configuredDsn(): URL | null {
  const raw = process.env.SENTRY_DSN;
  if (!raw) return null;
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

const projectIdOf = (dsn: URL) => dsn.pathname.replace(/^\/+|\/+$/g, "");

export async function POST(request: Request): Promise<Response> {
  const dsn = configuredDsn();

  if (!dsn) return new Response(null, { status: 204 });

  const body = await request.arrayBuffer();
  if (body.byteLength > MAX_ENVELOPE_BYTES) return new Response(null, { status: 413 });

  const headerLine = new TextDecoder()
    .decode(body.slice(0, Math.min(body.byteLength, 8192)))
    .split("\n", 1)[0];
  let envelopeDsn: URL;
  try {
    envelopeDsn = new URL((JSON.parse(headerLine) as { dsn?: string }).dsn ?? "");
  } catch {
    return new Response(null, { status: 400 });
  }

  const projectId = projectIdOf(dsn);
  if (
    envelopeDsn.host !== dsn.host ||
    envelopeDsn.username !== dsn.username ||
    projectIdOf(envelopeDsn) !== projectId
  ) {
    return new Response(null, { status: 403, headers: { "X-Sentry-Tunnel": "dsn-mismatch" } });
  }

  const target = (process.env.SENTRY_TUNNEL_TARGET || `${dsn.protocol}//${dsn.host}`).replace(
    /\/+$/,
    "",
  );
  try {
    const upstream = await fetch(`${target}/api/${projectId}/envelope/`, {
      method: "POST",
      body,
      headers: {
        "Content-Type": "application/x-sentry-envelope",

        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${dsn.username}, sentry_client=goldys-tunnel/1.0`,
      },
    });

    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: { "X-Sentry-Tunnel": "upstream" },
    });
  } catch {

    return new Response(null, { status: 202, headers: { "X-Sentry-Tunnel": "unreachable" } });
  }
}
