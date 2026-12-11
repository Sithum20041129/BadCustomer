import { prisma } from "../config/prisma";

const DEFAULT_SYSTEM_REASONS = [
  {
    code: "REFUSED_AT_DOORSTEP",
    label: "Refused order at doorstep",
    description: "Customer refused to accept or pay for the COD parcel upon delivery.",
    weight: 25,
    isSystem: true,
    isActive: true,
  },
  {
    code: "UNREACHABLE_FAKE_NUMBER",
    label: "Phone unreachable / fake number",
    description: "Phone number was switched off, fake, or unanswered across courier attempts.",
    weight: 20,
    isSystem: true,
    isActive: true,
  },
  {
    code: "REPEATEDLY_RESCHEDULED",
    label: "Kept rescheduling delivery",
    description: "Customer repeatedly postponed delivery until the parcel was returned.",
    weight: 10,
    isSystem: true,
    isActive: true,
  },
  {
    code: "ABUSIVE_BEHAVIOR",
    label: "Rude or abusive to delivery rider",
    description: "Customer used abusive language or threatened the courier rider.",
    weight: 30,
    isSystem: true,
    isActive: true,
  },
];

export interface ReportReasonOptionRecord {
  id: string;
  code: string;
  label: string;
  description: string | null;
  weight: number;
  isSystem: boolean;
  isActive: boolean;
  createdAt: Date;
}

export class ReportReasonRepository {
  async ensureDefaults(): Promise<void> {
    const count = await prisma.$queryRaw<Array<{ count: bigint }>>`
      SELECT COUNT(*)::bigint AS count FROM "ReportReasonOption"
    `;
    if (Number(count[0]?.count ?? 0) === 0) {
      for (const reason of DEFAULT_SYSTEM_REASONS) {
        await prisma.$executeRaw`
          INSERT INTO "ReportReasonOption" ("id", "code", "label", "description", "weight", "isSystem", "isActive", "createdAt")
          VALUES (${`sys_${reason.code.toLowerCase()}`}, ${reason.code}, ${reason.label}, ${reason.description}, ${reason.weight}, ${reason.isSystem}, ${reason.isActive}, NOW())
          ON CONFLICT ("code") DO NOTHING
        `;
      }
    }
  }

  async listAll(): Promise<ReportReasonOptionRecord[]> {
    await this.ensureDefaults();
    return prisma.$queryRaw<ReportReasonOptionRecord[]>`
      SELECT "id", "code", "label", "description", "weight", "isSystem", "isActive", "createdAt"
      FROM "ReportReasonOption"
      ORDER BY "isSystem" DESC, "createdAt" ASC
    `;
  }

  async findById(id: string): Promise<ReportReasonOptionRecord | null> {
    const rows = await prisma.$queryRaw<ReportReasonOptionRecord[]>`
      SELECT "id", "code", "label", "description", "weight", "isSystem", "isActive", "createdAt"
      FROM "ReportReasonOption"
      WHERE "id" = ${id}
      LIMIT 1
    `;
    return rows[0] ?? null;
  }

  async create(data: {
    id: string;
    code: string;
    label: string;
    description?: string | null;
    weight: number;
  }): Promise<ReportReasonOptionRecord> {
    const rows = await prisma.$queryRaw<ReportReasonOptionRecord[]>`
      INSERT INTO "ReportReasonOption" ("id", "code", "label", "description", "weight", "isSystem", "isActive", "createdAt")
      VALUES (${data.id}, ${data.code}, ${data.label}, ${data.description ?? null}, ${data.weight}, false, true, NOW())
      RETURNING "id", "code", "label", "description", "weight", "isSystem", "isActive", "createdAt"
    `;
    return rows[0];
  }

  async update(
    id: string,
    data: { label?: string; description?: string | null; weight?: number; isActive?: boolean }
  ): Promise<ReportReasonOptionRecord> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new Error("ReportReasonOption not found");
    }
    const rows = await prisma.$queryRaw<ReportReasonOptionRecord[]>`
      UPDATE "ReportReasonOption"
      SET
        "label" = ${data.label ?? existing.label},
        "description" = ${data.description !== undefined ? data.description : existing.description},
        "weight" = ${data.weight ?? existing.weight},
        "isActive" = ${data.isActive ?? existing.isActive}
      WHERE "id" = ${id}
      RETURNING "id", "code", "label", "description", "weight", "isSystem", "isActive", "createdAt"
    `;
    return rows[0];
  }

  async delete(id: string): Promise<void> {
    await prisma.$executeRaw`
      DELETE FROM "ReportReasonOption" WHERE "id" = ${id}
    `;
  }
}

export const reportReasonRepository = new ReportReasonRepository();
