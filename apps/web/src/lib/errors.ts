export class ApiError extends Error {
  status: number;
  body: string;
  constructor(status: number, body: string) {
    super(body || `Request failed (${status})`);
    this.status = status;
    this.body = body;
  }
}

export const RECORDED_MUTATION_MESSAGE =
  "Recorded hosting mode: live Fiber mutations are disabled. Use RECORDED EVIDENCE only.";
