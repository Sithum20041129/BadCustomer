import { NextFunction, Request, Response } from "express";
import { uploadService } from "../services/upload.service";

export async function createPresignedUpload(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await uploadService.createPresignedProofUpload(
      req.currentUser!.businessId!,
      req.body.contentType
    );
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function uploadLocalMockFile(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body ?? "");
    const result = await uploadService.saveLocalMockFile(String(req.params.key), buffer);
    res.status(200).json({ uploaded: true, ...result });
  } catch (error) {
    next(error);
  }
}

export async function getLocalMockFile(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { buffer, contentType } = await uploadService.readLocalMockFile(String(req.params.key));
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.status(200).send(buffer);
  } catch (error) {
    next(error);
  }
}
