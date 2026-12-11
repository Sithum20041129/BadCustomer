import { BusinessStatus, ReportStatus } from "@prisma/client";
import { NextFunction, Request, Response } from "express";
import { adminService } from "../services/admin.service";

export async function getAdminOverview(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const overview = await adminService.getOverview();
    res.status(200).json(overview);
  } catch (error) {
    next(error);
  }
}

export async function listAdminBusinesses(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { status, page, limit } = req.query as unknown as {
      status?: BusinessStatus;
      page: number;
      limit: number;
    };
    const result = await adminService.listBusinesses({ status, page, limit });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function updateAdminBusinessStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const business = await adminService.updateBusinessStatus(
      String(req.params.id),
      req.body.status,
      req.body.dailyLookupLimit
    );
    res.status(200).json({ business });
  } catch (error) {
    next(error);
  }
}

export async function listAdminReports(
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
    const result = await adminService.listReports({ status, page, limit });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function updateAdminReportStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await adminService.updateReportStatus(String(req.params.id), {
      status: req.body.status,
      adminNote: req.body.adminNote,
    });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function listAdminReportReasons(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const reasons = await adminService.listReportReasons();
    res.status(200).json({ items: reasons });
  } catch (error) {
    next(error);
  }
}

export async function createAdminReportReason(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const reason = await adminService.createReportReason(req.body);
    res.status(201).json({ reason });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminReportReason(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const reason = await adminService.updateReportReason(String(req.params.id), req.body);
    res.status(200).json({ reason });
  } catch (error) {
    next(error);
  }
}

export async function deleteAdminReportReason(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await adminService.deleteReportReason(String(req.params.id));
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
