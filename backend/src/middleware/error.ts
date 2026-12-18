import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { HttpError } from '../lib/http';

export const errorHandler = (err: any, _req: Request, res: Response, _next: NextFunction): void => {
  let status = err.statusCode || err.status || 500;
  let message = err.message || 'Erro interno do servidor';

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') { status = 409; message = 'Registo duplicado'; }
    else if (err.code === 'P2025') { status = 404; message = 'Registo não encontrado'; }
  }
  if (err.type === 'entity.parse.failed') { status = 400; message = 'JSON inválido'; }

  if (status >= 500) console.error('Erro:', err);
  // Erros lançados de propósito (HttpError, incl. respostas da Meta) mostram a mensagem; os inesperados não.
  const expose = err instanceof HttpError || status < 500 || process.env.NODE_ENV !== 'production';
  res.status(status).json({ error: expose ? message : 'Erro interno do servidor' });
};
