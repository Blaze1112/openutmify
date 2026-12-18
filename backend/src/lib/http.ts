import { Request, Response, NextFunction, RequestHandler } from 'express';
import { ZodError, ZodTypeAny, z } from 'zod';

export class HttpError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message);
  }
}

/** Envolve um handler async e encaminha erros para o errorHandler. */
export const h =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };

export const parse = <S extends ZodTypeAny>(schema: S, data: unknown): z.output<S> => {
  const r = schema.safeParse(data);
  if (!r.success) {
    const msg = r.error.issues.map((i) => `${i.path.join('.') || 'campo'}: ${i.message}`).join('; ');
    throw new HttpError(400, msg);
  }
  return r.data;
};

export const userId = (req: Request): string => {
  const id = (req as any).user?.id as string | undefined;
  if (!id) throw new HttpError(401, 'Não autenticado');
  return id;
};

export { ZodError };
