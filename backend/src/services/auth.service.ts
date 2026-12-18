import { prisma } from '../utils/prisma';
import bcrypt from 'bcryptjs';
import { generateToken } from '../middleware/auth';
import { HttpError } from '../lib/http';

const publicUser = { id: true, email: true, name: true, role: true, createdAt: true } as const;

export const registerUser = async (email: string, password: string, name: string) => {
  email = email.toLowerCase().trim();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new HttpError(409, 'E-mail já cadastrado');

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({ data: { email, passwordHash, name }, select: publicUser });
  const token = generateToken({ id: user.id, email: user.email, role: user.role });
  return { user, token };
};

export const loginUser = async (email: string, password: string) => {
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  // compara mesmo sem utilizador para não revelar quais e-mails existem pelo tempo de resposta
  const ok = await bcrypt.compare(password, user?.passwordHash ?? '$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv');
  if (!user || !ok) throw new HttpError(401, 'Credenciais inválidas');

  const token = generateToken({ id: user.id, email: user.email, role: user.role });
  return { user: { id: user.id, email: user.email, name: user.name, role: user.role }, token };
};

export const getUserById = (id: string) =>
  prisma.user.findUnique({
    where: { id },
    select: { ...publicUser, twoFactorEnabled: true, apiKey: true },
  });
