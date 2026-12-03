import { PrismaClient, StaffRole } from '@prisma/client';
import { randomBytes, scryptSync } from 'crypto';

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

async function main() {
  const programmes = [
    {
      code: 'FOOD_RELIEF',
      name: 'Lagos Eko Food Relief Pack',
      category: 'Social Welfare',
      agency: 'Lagos State Ministry of Agriculture & Social Support',
      description:
        'Monthly subsidized food relief support for verified Lagos residents and vulnerable households.',
      isActive: true,
    },
    {
      code: 'SME_MICROGRANT',
      name: 'Lagos Micro-Enterprise Stabilization Grant',
      category: 'Economic Empowerment',
      agency: 'Lagos State Employment Trust Fund (LSETF)',
      description:
        'Working-capital micro-grant for registered artisans, market traders, and small business owners.',
      isActive: true,
    },
    {
      code: 'HEALTH_VOUCHER',
      name: 'Ilera Eko Primary Healthcare Access Voucher',
      category: 'Healthcare Access',
      agency: 'Lagos State Health Management Agency (LASHMA)',
      description:
        'Primary care consultation and maternal/child health voucher linked to a verified LagID.',
      isActive: true,
    },
    {
      code: 'TRANSIT_SUBSIDY',
      name: 'Lagos Commuter BRT Subsidy Pass',
      category: 'Public Transit',
      agency: 'LAMATA Commuter Support Desk',
      description:
        'Targeted public transit fare rebate for students, seniors, and essential workers in Lagos.',
      isActive: true,
    },
    {
      code: 'HOUSING_AID',
      name: 'Emergency Tenancy & Shelter Assistance',
      category: 'Housing & Community',
      agency: 'Lagos State Housing & Community Relief Unit',
      description:
        'Short-term emergency housing and rent relief referral for displaced or distressed residents.',
      isActive: true,
    },
    {
      code: 'EDUCATION_BURSARY',
      name: 'Lagos State Youth & Tertiary Bursary',
      category: 'Education & Youth',
      agency: 'Lagos State Scholarship Board (LSSB)',
      description:
        'Tuition and vocational training support grant for verified Lagos State students and apprentices.',
      isActive: true,
    },
  ];

  for (const prog of programmes) {
    await prisma.programme.upsert({
      where: { code: prog.code },
      update: {
        name: prog.name,
        category: prog.category,
        agency: prog.agency,
        description: prog.description,
        isActive: prog.isActive,
      },
      create: prog,
    });
  }

  console.log(`Seeded ${programmes.length} Lagos TrustPass programmes.`);

  const staffUsers = [
    {
      email: 'supervisor@lagostrustpass.gov.ng',
      fullName: 'Ismail Hassan (Supervisor)',
      department: 'Lagos State Digital Identity & Relief Desk',
      role: StaffRole.ADMIN,
      passwordHash: hashPassword('TrustPass@2026!'),
      isActive: true,
    },
    {
      email: 'reviewer@lagostrustpass.gov.ng',
      fullName: 'Amina Balogun (Case Reviewer)',
      department: 'Lagos Social Welfare Operations',
      role: StaffRole.REVIEWER,
      passwordHash: hashPassword('Reviewer@2026!'),
      isActive: true,
    },
  ];

  for (const staff of staffUsers) {
    await prisma.staffUser.upsert({
      where: { email: staff.email },
      update: {
        fullName: staff.fullName,
        department: staff.department,
        role: staff.role,
        isActive: staff.isActive,
      },
      create: staff,
    });
  }

  console.log(`Seeded ${staffUsers.length} Lagos TrustPass staff accounts.`);
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
