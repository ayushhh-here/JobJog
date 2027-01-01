import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient, Role } from '@prisma/client';

const prisma = new PrismaClient();

const DEMO_RECRUITER_EMAIL = 'recruiter@jobjog.demo';

interface SeedJob {
  title: string;
  description: string;
  requiredSkills: string[];
  minCgpa: number;
  minExperience: number;
}

const SAMPLE_JOBS: SeedJob[] = [
  {
    title: 'Backend Software Engineer (Node.js & PostgreSQL)',
    description:
      'Build scalable REST APIs, Redis-backed caching layers, and background job workers using Node.js, TypeScript, Express, and PostgreSQL with Prisma ORM.',
    requiredSkills: ['node.js', 'typescript', 'express', 'postgresql', 'prisma', 'redis'],
    minCgpa: 7.0,
    minExperience: 0,
  },
  {
    title: 'Full-Stack Developer (React & TypeScript)',
    description:
      'Own end-to-end product features across our React 19 + Tailwind CSS frontend and TypeScript/Node.js APIs, including real-time WebSocket experiences.',
    requiredSkills: ['react', 'typescript', 'node.js', 'tailwind css', 'postgresql', 'git'],
    minCgpa: 7.0,
    minExperience: 0,
  },
  {
    title: 'Frontend Engineer Intern (React + Vite)',
    description:
      'Craft accessible, responsive dashboards and data visualizations in React, TypeScript, and Tailwind CSS while collaborating closely with backend engineers.',
    requiredSkills: ['react', 'typescript', 'javascript', 'html', 'css', 'tailwind css'],
    minCgpa: 6.5,
    minExperience: 0,
  },
  {
    title: 'Data & ML Engineer (Python & SQL)',
    description:
      'Design data pipelines, feature extraction workflows, and LLM-powered document processing services using Python, SQL, and Docker.',
    requiredSkills: ['python', 'sql', 'postgresql', 'docker', 'machine learning', 'git'],
    minCgpa: 7.5,
    minExperience: 0,
  },
  {
    title: 'Cloud & DevOps Engineer (Docker & CI/CD)',
    description:
      'Automate CI/CD pipelines, containerize microservices with Docker, and manage Linux/cloud deployments with Redis and PostgreSQL monitoring.',
    requiredSkills: ['docker', 'linux', 'git', 'ci/cd', 'node.js', 'redis'],
    minCgpa: 6.5,
    minExperience: 0,
  },
  {
    title: 'Software Development Engineer I (Distributed Systems)',
    description:
      'Work on high-throughput message queues, idempotent API design, and fault-tolerant microservices using TypeScript, Redis, BullMQ, and PostgreSQL.',
    requiredSkills: ['typescript', 'node.js', 'redis', 'bullmq', 'postgresql', 'system design'],
    minCgpa: 7.5,
    minExperience: 1,
  },
];

async function main(): Promise<void> {
  const demoPassword = process.env['SEED_DEMO_PASSWORD'] ?? 'DemoRecruiter@123';
  const passwordHash = await bcrypt.hash(demoPassword, 10);

  const recruiter = await prisma.user.upsert({
    where: { email: DEMO_RECRUITER_EMAIL },
    update: {},
    create: {
      email: DEMO_RECRUITER_EMAIL,
      passwordHash,
      role: Role.RECRUITER,
      recruiterProfile: {
        create: {
          companyName: 'JobJog Partner Labs',
          designation: 'University Talent Lead',
        },
      },
    },
    include: { recruiterProfile: true },
  });

  const existingJobs = await prisma.job.findMany({
    where: { recruiterId: recruiter.id },
    select: { title: true },
  });
  const existingTitles = new Set(existingJobs.map((j) => j.title));

  let createdCount = 0;
  for (const job of SAMPLE_JOBS) {
    if (existingTitles.has(job.title)) continue;
    await prisma.job.create({
      data: {
        recruiterId: recruiter.id,
        title: job.title,
        description: job.description,
        requiredSkills: job.requiredSkills,
        minCgpa: job.minCgpa,
        minExperience: job.minExperience,
        isActive: true,
      },
    });
    createdCount += 1;
  }

  console.log(
    `[Seed] Recruiter ${recruiter.email} ready. Created ${createdCount} new sample job(s) (${SAMPLE_JOBS.length - createdCount} already existed).`,
  );
}

main()
  .catch((error) => {
    console.error('[Seed] Failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
