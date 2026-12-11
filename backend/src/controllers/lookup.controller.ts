import { NextFunction, Request, Response } from "express";
import { lookupService } from "../services/lookup.service";

export async function lookupCustomerRisk(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await lookupService.lookupCustomerRisk(req.currentUser!, req.body.phone);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function getLookupHistory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const business = req.currentUser!.business!;
    const result = await lookupService.getQuotaAndHistory(
      business.id,
      business.dailyLookupLimit
    );
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
