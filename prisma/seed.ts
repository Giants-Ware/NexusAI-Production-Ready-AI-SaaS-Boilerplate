import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...\n');

  // Create admin user
  const adminPassword = await bcrypt.hash('admin123456', 12);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@nexusai.dev' },
    update: {},
    create: {
      email: 'admin@nexusai.dev',
      name: 'Admin User',
      passwordHash: adminPassword,
      role: 'ADMIN',
      isVerified: true,
      subscription: {
        create: {
          plan: 'PRO',
          status: 'ACTIVE',
          requestsUsed: 42,
          requestsLimit: 1000,
          tokensUsed: 25000,
          tokensLimit: 5000000,
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        },
      },
    },
  });

  // Create demo user
  const userPassword = await bcrypt.hash('password123', 12);
  const demoUser = await prisma.user.upsert({
    where: { email: 'demo@nexusai.dev' },
    update: {},
    create: {
      email: 'demo@nexusai.dev',
      name: 'Demo User',
      passwordHash: userPassword,
      role: 'USER',
      isVerified: true,
      subscription: {
        create: {
          plan: 'FREE',
          status: 'ACTIVE',
          requestsUsed: 12,
          requestsLimit: 50,
          tokensUsed: 5000,
          tokensLimit: 100000,
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        },
      },
    },
  });

  // Create organization (idempotent)
  const existingOrg = await prisma.organization.findUnique({ where: { slug: 'engineering' } });
  let org;
  if (existingOrg) {
    org = existingOrg;
    // Ensure memberships exist
    await prisma.organizationMember.upsert({
      where: { userId_organizationId: { userId: admin.id, organizationId: org.id } },
      update: {},
      create: { userId: admin.id, organizationId: org.id, role: 'OWNER' },
    });
    await prisma.organizationMember.upsert({
      where: { userId_organizationId: { userId: demoUser.id, organizationId: org.id } },
      update: {},
      create: { userId: demoUser.id, organizationId: org.id, role: 'MEMBER' },
    });
  } else {
    org = await prisma.organization.create({
      data: {
        name: 'Engineering Team',
        slug: 'engineering',
        description: 'Main engineering team workspace',
        ownerId: admin.id,
        members: {
          create: [
            { userId: admin.id, role: 'OWNER' },
            { userId: demoUser.id, role: 'MEMBER' },
          ],
        },
      },
    });
  }

  // Create sample conversations
  const conversation1 = await prisma.conversation.create({
    data: {
      userId: demoUser.id,
      title: 'Getting started with AI',
      organizationId: org.id,
      messages: {
        create: [
          {
            role: 'user',
            content: 'Hello! Can you help me get started with the AI platform?',
            tokensUsed: 12,
            latencyMs: 150,
          },
          {
            role: 'assistant',
            content: 'Welcome to NexusAI! I\'m your AI assistant. Here\'s how to get started:\n\n1. **Dashboard** - View your usage stats and manage your account\n2. **AI Chat** - Start conversations with AI models\n3. **Organizations** - Collaborate with your team\n4. **Billing** - Manage your subscription\n\nFeel free to ask me anything!',
            tokensUsed: 85,
            model: 'default',
            latencyMs: 1200,
          },
        ],
      },
    },
  });

  const conversation2 = await prisma.conversation.create({
    data: {
      userId: demoUser.id,
      title: 'Code review assistance',
      messages: {
        create: [
          {
            role: 'user',
            content: 'Can you review this React component for best practices?',
            tokensUsed: 15,
            latencyMs: 180,
          },
          {
            role: 'assistant',
            content: 'I\'d be happy to help! Please share the component code and I\'ll review it for:\n\n- Performance optimizations\n- Accessibility compliance\n- Type safety\n- Code organization\n- Error handling\n\nPaste your code and I\'ll provide detailed feedback.',
            tokensUsed: 65,
            model: 'default',
            latencyMs: 980,
          },
        ],
      },
    },
  });

  // Create prompt templates
  await prisma.promptTemplate.createMany({
    data: [
      {
        name: 'Code Reviewer',
        description: 'Review code for bugs, performance, and best practices',
        content: 'You are an expert code reviewer. Analyze the following code for bugs, performance issues, security vulnerabilities, and adherence to best practices. Provide specific, actionable suggestions.',
        category: 'Development',
        isPublic: true,
        userId: admin.id,
        organizationId: org.id,
      },
      {
        name: 'Technical Writer',
        description: 'Create clear and concise technical documentation',
        content: 'You are a technical writer specializing in developer documentation. Write clear, concise, and well-structured documentation. Use proper formatting with headers, code blocks, and examples.',
        category: 'Writing',
        isPublic: true,
        userId: admin.id,
      },
      {
        name: 'Data Analyst',
        description: 'Analyze data and provide insights',
        content: 'You are a data analyst. Analyze the provided data, identify trends and patterns, and present actionable insights with supporting evidence. Use clear visualizations when appropriate.',
        category: 'Analytics',
        isPublic: true,
        userId: demoUser.id,
        organizationId: org.id,
      },
    ],
  });

  // Create usage records for the last 14 days
  const usageRecords = [];
  for (let i = 13; i >= 0; i--) {
    const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const requests = Math.floor(Math.random() * 5) + 1;
    for (let j = 0; j < requests; j++) {
      usageRecords.push({
        userId: demoUser.id,
        organizationId: org.id,
        type: i % 3 === 0 ? 'stream' : 'chat',
        model: 'default',
        tokensInput: Math.floor(Math.random() * 50) + 10,
        tokensOutput: Math.floor(Math.random() * 200) + 50,
        tokensTotal: 0,
        latencyMs: Math.floor(Math.random() * 2000) + 500,
        endpoint: i % 3 === 0 ? '/api/ai/stream' : '/api/ai/chat',
        createdAt: new Date(date.getTime() + j * 3600000).toISOString(),
      });
    }
  }

  // Fix total tokens
  for (const record of usageRecords) {
    (record as typeof record & { tokensTotal: number }).tokensTotal =
      record.tokensInput + record.tokensOutput;
  }

  await prisma.usageRecord.createMany({ data: usageRecords as Parameters<typeof prisma.usageRecord.createMany>[0]['data'] });

  // Create a second regular user for testing
  const user2Password = await bcrypt.hash('password123', 12);
  const user2 = await prisma.user.upsert({
    where: { email: 'user2@example.com' },
    update: {},
    create: {
      email: 'user2@example.com',
      name: 'Jane Developer',
      passwordHash: user2Password,
      role: 'USER',
      isVerified: true,
      subscription: {
        create: {
          plan: 'FREE',
          status: 'ACTIVE',
          requestsUsed: 3,
          requestsLimit: 50,
          tokensUsed: 1200,
          tokensLimit: 100000,
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        },
      },
    },
  });

  console.log('✅ Seed completed successfully!\n');
  console.log('Created accounts:');
  console.log('  ┌─────────────────────────────────────────────┐');
  console.log('  │ Admin:  admin@nexusai.dev / admin123456     │');
  console.log('  │ Demo:   demo@nexusai.dev  / password123     │');
  console.log('  │ User2:  user2@example.com / password123     │');
  console.log('  └─────────────────────────────────────────────┘');
  console.log('\nCreated data:');
  console.log(`  - ${2 + 1} users`);
  console.log(`  - 1 organization (${org.name})`);
  console.log(`  - ${2} conversations with messages`);
  console.log(`  - 3 prompt templates`);
  console.log(`  - ${usageRecords.length} usage records`);
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
