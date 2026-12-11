import { ReportStatus } from "@prisma/client";
import { NextFunction, Request, Response } from "express";
import { reportService } from "../services/report.service";

export async function createIncidentReport(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const report = await reportService.createIncidentReport(req.currentUser!, req.body);
    res.status(201).json({ report });
  } catch (error) {
    next(error);
  }
}

export async function listBusinessReports(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { status, page, limit } = req.query as unknown as {
      status?: ReportStatus;
      page: number;
      limit: number;
    };

    const result = await reportService.listBusinessReports(req.currentUser!.businessId!, {
      status,
      page,
      limit,
    });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
