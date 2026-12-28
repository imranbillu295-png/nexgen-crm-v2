import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const fileName = typeof body.fileName === 'string' ? body.fileName.trim() : '';
  if (!fileName) {
    return NextResponse.json({ error: 'fileName is required' }, { status: 400 });
  }

  const updated = await prisma.document.update({
    where: { id: params.id },
    data: {
      fileName: fileName.toUpperCase(),
      ...(typeof body.category === 'string' && body.category.trim()
        ? { category: body.category.trim().toUpperCase() }
        : {}),
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  await prisma.document.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
