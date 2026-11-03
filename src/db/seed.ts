import argon2 from "argon2";
import { AppDataSource } from "./config.js";
import { Profile } from "./entities/Profile.js";
import { Contract } from "./entities/Contract.js";
import { Job } from "./entities/Job.js";
import { Payments } from "./entities/Payments.js";

const PASSWORD = "password123";
const ADMIN_USERNAME = "admin";
const DAY_MS = 24 * 60 * 60 * 1000;

const clients = [
  { userName: "client1", firstName: "Sara", lastName: "Ali", leftover: 750 },
  { userName: "client2", firstName: "Omar", lastName: "Haddad", leftover: 400 },
  { userName: "client3", firstName: "Lina", lastName: "Nasser", leftover: 1200 }
];

const contractors = [
  {
    userName: "contractor1",
    firstName: "Yousef",
    lastName: "Saleh",
    profession: "Developer"
  },
  {
    userName: "contractor2",
    firstName: "Maya",
    lastName: "Khalil",
    profession: "Designer"
  },
  {
    userName: "contractor3",
    firstName: "Karim",
    lastName: "Odeh",
    profession: "Writer"
  }
];

const contracts = [
  {
    client: 0,
    contractor: 0,
    status: "in_progress",
    terms: "Build the company website"
  },
  {
    client: 1,
    contractor: 1,
    status: "in_progress",
    terms: "Design a brand identity"
  },
  {
    client: 0,
    contractor: 2,
    status: "terminated",
    terms: "Write blog articles"
  },
  {
    client: 2,
    contractor: 1,
    status: "terminated",
    terms: "Design a mobile app UI"
  },
  {
    client: 1,
    contractor: 2,
    status: "new",
    terms: "Write product descriptions"
  },
  {
    client: 2,
    contractor: 0,
    status: "new",
    terms: "Build an internal dashboard"
  }
] as const;

const jobs: {
  contract: number;
  description: string;
  price: number;
  paidAt: string | null;
}[] = [
  {
    contract: 0,
    description: "Homepage layout",
    price: 150.5,
    paidAt: "2026-01-12"
  },
  { contract: 0, description: "Contact form", price: 80, paidAt: "2026-02-03" },
  { contract: 0, description: "Blog section", price: 220, paidAt: null },
  { contract: 0, description: "SEO setup", price: 95.25, paidAt: null },
  { contract: 0, description: "Deployment", price: 60, paidAt: null },
  {
    contract: 1,
    description: "Logo concepts",
    price: 300,
    paidAt: "2026-01-20"
  },
  {
    contract: 1,
    description: "Color palette",
    price: 120,
    paidAt: "2026-02-14"
  },
  {
    contract: 1,
    description: "Typography guide",
    price: 90,
    paidAt: "2026-03-02"
  },
  { contract: 1, description: "Business cards", price: 75.75, paidAt: null },
  { contract: 1, description: "Brand book", price: 410, paidAt: null },
  {
    contract: 2,
    description: "Article: remote work",
    price: 45,
    paidAt: "2026-01-08"
  },
  {
    contract: 2,
    description: "Article: productivity",
    price: 45,
    paidAt: "2026-01-22"
  },
  {
    contract: 2,
    description: "Article: hiring",
    price: 50,
    paidAt: "2026-02-10"
  },
  {
    contract: 2,
    description: "Article: onboarding",
    price: 50,
    paidAt: "2026-03-05"
  },
  { contract: 2, description: "Article: culture", price: 55, paidAt: null },
  { contract: 3, description: "Wireframes", price: 250, paidAt: "2026-01-15" },
  {
    contract: 3,
    description: "Login screens",
    price: 180,
    paidAt: "2026-02-01"
  },
  {
    contract: 3,
    description: "Dashboard screens",
    price: 320.4,
    paidAt: "2026-02-25"
  },
  {
    contract: 3,
    description: "Settings screens",
    price: 140,
    paidAt: "2026-03-18"
  },
  {
    contract: 3,
    description: "Design handoff",
    price: 99.99,
    paidAt: "2026-04-02"
  }
];

const toCents = (amount: number) => Math.round(amount * 100);

async function seed() {
  await AppDataSource.initialize();

  try {
    await AppDataSource.transaction(async (manager) => {
      const existingAdmin = await manager.findOneBy(Profile, {
        userName: ADMIN_USERNAME
      });
      if (existingAdmin) {
        console.log("Seed skipped: the admin user already exists.");
        return;
      }

      const passwordHash = await argon2.hash(PASSWORD);

      const earnedCents = contractors.map(() => 0);
      for (const job of jobs) {
        if (job.paidAt) {
          earnedCents[contracts[job.contract].contractor] += toCents(job.price);
        }
      }

      await manager.save(Profile, {
        userName: ADMIN_USERNAME,
        passwordHash,
        firstName: "Admin",
        lastName: "User",
        profession: null,
        type: "client",
        balance: 0,
        isAdmin: true
      });

      const clientProfiles = await manager.save(
        Profile,
        clients.map(({ leftover, ...client }) => ({
          ...client,
          passwordHash,
          profession: null,
          type: "client" as const,
          balance: leftover
        }))
      );

      const contractorProfiles = await manager.save(
        Profile,
        contractors.map((contractor, i) => ({
          ...contractor,
          passwordHash,
          type: "contractor" as const,
          balance: earnedCents[i] / 100
        }))
      );

      const contractRows = await manager.save(
        Contract,
        contracts.map((contract) => ({
          terms: contract.terms,
          status: contract.status,
          clientId: clientProfiles[contract.client].id,
          contractorId: contractorProfiles[contract.contractor].id,
          createdAt: new Date("2026-01-01")
        }))
      );

      for (const job of jobs) {
        const contract = contractRows[job.contract];
        const paidAt = job.paidAt ? new Date(job.paidAt) : null;

        const jobRow = await manager.save(Job, {
          description: job.description,
          price: job.price,
          contractId: contract.id,
          paid: paidAt !== null,
          paymentDate: paidAt,
          createdAt: paidAt
            ? new Date(paidAt.getTime() - 5 * DAY_MS)
            : undefined
        });

        if (paidAt) {
          await manager.save(Payments, {
            jobId: jobRow.id,
            payerId: contract.clientId,
            receiverId: contract.contractorId,
            payment: job.price,
            status: "completed",
            createdAt: paidAt
          });
        }
      }

      const paidCount = jobs.filter((job) => job.paidAt).length;
      console.log(
        `Seeded 1 admin, ${String(clients.length)} clients, ${String(contractors.length)} contractors, ` +
          `${String(contracts.length)} contracts, ${String(jobs.length)} jobs (${String(paidCount)} paid). ` +
          `Every password is "${PASSWORD}".`
      );
    });
  } finally {
    await AppDataSource.destroy();
  }
}

await seed();
