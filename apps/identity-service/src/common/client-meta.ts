import { createParamDecorator, ExecutionContext } from "@nestjs/common";

/** Where a request came from, stored on sessions so users can see their devices. */
export interface ClientMeta {
  ip: string | null;
  userAgent: string | null;
}

export const Client = createParamDecorator((_: unknown, ctx: ExecutionContext): ClientMeta => {
  const req = ctx.switchToHttp().getRequest();
  const ua = req.headers["user-agent"];
  return { ip: req.ip ?? null, userAgent: typeof ua === "string" ? ua.slice(0, 512) : null };
});
