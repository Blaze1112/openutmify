import { z } from 'zod';
import { h, parse, userId, HttpError } from '../lib/http';
import { registerUser, loginUser, getUserById } from '../services/auth.service';
import { prisma } from '../utils/prisma';
import bcrypt from 'bcryptjs';

const registerSchema = z.object({
  name: z.string().trim().min(2, 'mínimo 2 caracteres').max(100),
  email: z.string().email('e-mail inválido').max(200),
  password: z.string().min(8, 'mínimo 8 caracteres').max(200),
});
const loginSchema = z.object({ email: z.string().email('e-mail inválido'), password: z.string().min(1) });

export const register = h(async (req, res) => {
  const { email, password, name } = parse(registerSchema, req.body);
  res.status(201).json(await registerUser(email, password, name));
});

export const login = h(async (req, res) => {
  const { email, password } = parse(loginSchema, req.body);
  res.json(await loginUser(email, password));
});

export const me = h(async (req, res) => {
  const user = await getUserById(userId(req));
  if (!user) throw new HttpError(404, 'Usuário não encontrado');
  res.json({ user });
});

const updateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8, 'mínimo 8 caracteres').max(200).optional(),
});

export const updateMe = h(async (req, res) => {
  const id = userId(req);
  const body = parse(updateSchema, req.body);
  const data: { name?: string; passwordHash?: string } = {};
  if (body.name) data.name = body.name;
  if (body.newPassword) {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user || !(await bcrypt.compare(body.currentPassword ?? '', user.passwordHash))) {
      throw new HttpError(400, 'Senha atual incorreta');
    }
    data.passwordHash = await bcrypt.hash(body.newPassword, 10);
  }
  await prisma.user.update({ where: { id }, data });
  res.json({ user: await getUserById(id) });
});

export const rotateApiKey = h(async (req, res) => {
  const id = userId(req);
  const { randomUUID } = await import('crypto');
  await prisma.user.update({ where: { id }, data: { apiKey: randomUUID() } });
  res.json({ user: await getUserById(id) });
});
