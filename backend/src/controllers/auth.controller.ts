import { NextFunction, Request, Response } from "express";

export function getCurrentUser(req: Request, res: Response, next: NextFunction): void {
  try {
    const user = req.currentUser!;
    res.status(200).json({
      user: {
        id: user.id,
        clerkUserId: user.clerkUserId,
        email: user.email,
        name: user.name,
        role: user.role,
        businessId: user.businessId,
        business: user.business,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
}
