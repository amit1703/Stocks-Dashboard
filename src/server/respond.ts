import { UpstreamUnavailableError } from './live';

/** The answer of an API route when neither the SEC nor the store has the data. Other errors are passed on. */
export function unavailableResponse(error: unknown): Response {
  if (error instanceof UpstreamUnavailableError) return Response.json({ error: error.code }, { status: 503 });
  throw error;
}
