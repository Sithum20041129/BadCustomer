import "dotenv/config";
import {
  BusinessStatus,
  PrismaClient,
  RejectionReason,
  ReportStatus,
  UserRole,
} from "@prisma/client";
import { calculateRiskScore } from "../src/services/riskScore.service";
import { hashPhoneNumber } from "../src/utils/hash";
import { normalizePhoneToE164 } from "../src/utils/phone";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding BadCustomer database...");

  // 1. Seed Super Admin
  const superAdmin = await prisma.user.upsert({
    where: { clerkUserId: "user_seed_super_admin" },
    update: {},
    create: {
      clerkUserId: "user_seed_super_admin",
      email: "admin@badcustomer.lk",
      name: "Platform Moderator",
      role: UserRole.SUPER_ADMIN,
    },
  });

  // 2. Seed Businesses (2 VERIFIED, 1 PENDING)
  const colomboThreads = await prisma.business.upsert({
    where: { id: "biz_seed_colombo_threads" },
    update: {},
    create: {
      id: "biz_seed_colombo_threads",
      name: "Colombo Threads Apparel",
      brnOrUrl: "PV00234891",
      contactPhone: normalizePhoneToE164("077-200-1111"),
      status: BusinessStatus.VERIFIED,
      dailyLookupLimit: 100,
    },
  });

  const lankaGadgets = await prisma.business.upsert({
    where: { id: "biz_seed_lanka_gadgets" },
    update: {},
    create: {
      id: "biz_seed_lanka_gadgets",
      name: "Lanka Gadgets Store",
      brnOrUrl: "https://lankagadgets.lk",
      contactPhone: normalizePhoneToE164("071-300-2222"),
      status: BusinessStatus.VERIFIED,
      dailyLookupLimit: 150,
    },
  });

  const kandyCrafts = await prisma.business.upsert({
    where: { id: "biz_seed_kandy_crafts" },
    update: {},
    create: {
      id: "biz_seed_kandy_crafts",
      name: "Kandy Crafts Boutique",
      brnOrUrl: "https://instagram.com/kandycrafts.lk",
      contactPhone: normalizePhoneToE164("076-400-3333"),
      status: BusinessStatus.PENDING,
      dailyLookupLimit: 100,
    },
  });

  // 3. Seed Business Owners & Staff
  const owner1 = await prisma.user.upsert({
    where: { clerkUserId: "user_seed_owner_colombo" },
    update: {},
    create: {
      clerkUserId: "user_seed_owner_colombo",
      email: "owner@colombothreads.lk",
      name: "Nimal Perera",
      role: UserRole.BUSINESS_OWNER,
      businessId: colomboThreads.id,
    },
  });

  await prisma.user.upsert({
    where: { clerkUserId: "user_seed_staff_colombo" },
    update: {},
    create: {
      clerkUserId: "user_seed_staff_colombo",
      email: "dispatch@colombothreads.lk",
      name: "Kasun Silva",
      role: UserRole.BUSINESS_STAFF,
      businessId: colomboThreads.id,
    },
  });

  const owner2 = await prisma.user.upsert({
    where: { clerkUserId: "user_seed_owner_gadgets" },
    update: {},
    create: {
      clerkUserId: "user_seed_owner_gadgets",
      email: "owner@lankagadgets.lk",
      name: "Dilshan Fernando",
      role: UserRole.BUSINESS_OWNER,
      businessId: lankaGadgets.id,
    },
  });

  await prisma.user.upsert({
    where: { clerkUserId: "user_seed_owner_kandy" },
    update: {},
    create: {
      clerkUserId: "user_seed_owner_kandy",
      email: "owner@kandycrafts.lk",
      name: "Amaya Bandara",
      role: UserRole.BUSINESS_OWNER,
      businessId: kandyCrafts.id,
    },
  });

  // 4. Seed Customer Profiles (strictly hashed E.164 phones)
  const highRiskPhoneHash = hashPhoneNumber(normalizePhoneToE164("077-123-4567"));
  const mediumRiskPhoneHash = hashPhoneNumber(normalizePhoneToE164("071-987-6543"));

  const highRiskCustomer = await prisma.customerProfile.upsert({
    where: { phoneHash: highRiskPhoneHash },
    update: {},
    create: {
      phoneHash: highRiskPhoneHash,
      lastKnownCity: "Dehiwala",
    },
  });

  const mediumRiskCustomer = await prisma.customerProfile.upsert({
    where: { phoneHash: mediumRiskPhoneHash },
    update: {},
    create: {
      phoneHash: mediumRiskPhoneHash,
      lastKnownCity: "Maharagama",
    },
  });

  // 5. Seed Incident Reports
  const now = new Date();
  const tenDaysAgo = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  await prisma.incidentReport.upsert({
    where: {
      businessId_customerProfileId_trackingNumber: {
        businessId: colomboThreads.id,
        customerProfileId: highRiskCustomer.id,
        trackingNumber: "PX-90011223",
      },
    },
    update: {},
    create: {
      businessId: colomboThreads.id,
      submittedByUserId: owner1.id,
      customerProfileId: highRiskCustomer.id,
      customerName: "Seed Sample A",
      deliveryCity: "Dehiwala",
      courierName: "PromptX",
      trackingNumber: "PX-90011223",
      orderValue: 7500.0,
      reason: RejectionReason.REFUSED_AT_DOORSTEP,
      proofImageUrl: "http://localhost:4000/api/v1/uploads/local/seed-proof-1.jpg",
      status: ReportStatus.VERIFIED,
      adminNote: "Verified courier return slip.",
      createdAt: thirtyDaysAgo,
    },
  });

  await prisma.incidentReport.upsert({
    where: {
      businessId_customerProfileId_trackingNumber: {
        businessId: lankaGadgets.id,
        customerProfileId: highRiskCustomer.id,
        trackingNumber: "DMX-44556677",
      },
    },
    update: {},
    create: {
      businessId: lankaGadgets.id,
      submittedByUserId: owner2.id,
      customerProfileId: highRiskCustomer.id,
      customerName: "Seed Sample A",
      deliveryCity: "Dehiwala",
      courierName: "Domex",
      trackingNumber: "DMX-44556677",
      orderValue: 14500.0,
      reason: RejectionReason.ABUSIVE_BEHAVIOR,
      proofImageUrl: "http://localhost:4000/api/v1/uploads/local/seed-proof-2.jpg",
      status: ReportStatus.VERIFIED,
      adminNote: "Verified WhatsApp & courier log.",
      createdAt: tenDaysAgo,
    },
  });

  await prisma.incidentReport.upsert({
    where: {
      businessId_customerProfileId_trackingNumber: {
        businessId: colomboThreads.id,
        customerProfileId: mediumRiskCustomer.id,
        trackingNumber: "KMB-77889900",
      },
    },
    update: {},
    create: {
      businessId: colomboThreads.id,
      submittedByUserId: owner1.id,
      customerProfileId: mediumRiskCustomer.id,
      customerName: "Seed Sample B",
      deliveryCity: "Maharagama",
      courierName: "Koombiyo",
      trackingNumber: "KMB-77889900",
      orderValue: 4200.0,
      reason: RejectionReason.UNREACHABLE_FAKE_NUMBER,
      proofImageUrl: "http://localhost:4000/api/v1/uploads/local/seed-proof-3.jpg",
      status: ReportStatus.PENDING,
      createdAt: now,
    },
  });

  // 6. Recalculate risk metrics for seeded customer profiles
  for (const customer of [highRiskCustomer, mediumRiskCustomer]) {
    const reports = await prisma.incidentReport.findMany({
      where: { customerProfileId: customer.id },
      select: { businessId: true, reason: true, status: true, createdAt: true },
    });
    const result = calculateRiskScore(reports, now);
    await prisma.customerProfile.update({
      where: { id: customer.id },
      data: {
        riskScore: result.riskScore,
        verifiedReportCount: result.verifiedReportCount,
        distinctBusinessCount: result.distinctBusinessCount,
        lastReportedAt: result.lastReportedAt,
      },
    });
  }

  // 7. Seed sample AuditLog
  const existingLogs = await prisma.auditLog.count({
    where: { businessId: colomboThreads.id, searchedPhoneHash: highRiskPhoneHash },
  });
  if (existingLogs === 0) {
    await prisma.auditLog.create({
      data: {
        businessId: colomboThreads.id,
        userId: owner1.id,
        searchedPhoneHash: highRiskPhoneHash,
      },
    });
  }

  console.log("Seed completed successfully:", {
    superAdminId: superAdmin.id,
    businesses: [colomboThreads.name, lankaGadgets.name, kandyCrafts.name],
  });
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
