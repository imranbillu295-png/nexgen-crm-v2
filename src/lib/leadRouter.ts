import { prisma } from '@/lib/prisma';

/**
 * Picks the active staff member with the fewest open enquiries in the target branch
 * (falling back to any active staff member if the branch has no counsellors).
 */
export async function assignNextCounsellor(branchId: string, interestedIn?: string): Promise<{
  id: string;
  name: string;
} | null> {
  const preferredRoles =
    interestedIn && ['MIGRATION', 'ART', 'JRP', 'SKILLS_ASSESSMENT'].includes(interestedIn.toUpperCase())
      ? ['VISA_OFFICER', 'COUNSELLOR', 'BRANCH_MANAGER']
      : ['COUNSELLOR', 'FRONT_DESK', 'BRANCH_MANAGER'];

  let candidates = await prisma.user.findMany({
    where: {
      active: true,
      branchId,
      role: { in: preferredRoles },
    },
    select: {
      id: true,
      name: true,
      _count: {
        select: {
          assignedEnquiries: {
            where: { status: { in: ['NEW', 'CONTACTED', 'QUALIFIED'] } },
          },
        },
      },
    },
  });

  if (candidates.length === 0) {
    candidates = await prisma.user.findMany({
      where: { active: true, role: { in: ['COUNSELLOR', 'VISA_OFFICER', 'BRANCH_MANAGER', 'SUPER_ADMIN'] } },
      select: {
        id: true,
        name: true,
        _count: {
          select: {
            assignedEnquiries: {
              where: { status: { in: ['NEW', 'CONTACTED', 'QUALIFIED'] } },
            },
          },
        },
      },
    });
  }

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => a._count.assignedEnquiries - b._count.assignedEnquiries);
  return { id: candidates[0].id, name: candidates[0].name };
}
