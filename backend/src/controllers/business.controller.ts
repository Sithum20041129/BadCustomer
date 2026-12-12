import { NextFunction, Request, Response } from "express";
import { businessService } from "../services/business.service";

export async function registerBusiness(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const business = await businessService.registerBusiness(req.currentUser!, req.body);
    res.status(201).json({ business });
  } catch (error) {
    next(error);
  }
}

export async function getMyBusiness(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const business = await businessService.getMyBusiness(req.currentUser!);
    res.status(200).json({ business });
  } catch (error) {
    next(error);
  }
}

export async function updateMyBusiness(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const business = await businessService.updateMyBusiness(req.currentUser!, req.body);
    res.status(200).json({ business });
  } catch (error) {
    next(error);
  }
}

export async function joinBusinessByCode(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const business = await businessService.joinBusinessByCode(req.currentUser!, req.body);
    res.status(200).json({ business });
  } catch (error) {
    next(error);
  }
}

export async function linkStaffMember(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const staffMember = await businessService.linkStaffMember(req.currentUser!, req.body);
    res.status(200).json({ staffMember });
  } catch (error) {
    next(error);
  }
}

export async function removeStaffMember(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await businessService.removeStaffMember(
      req.currentUser!,
      String(req.params.userId)
    );
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
