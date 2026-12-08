import { Request, Response, NextFunction } from 'express';
import { saveBase64Image } from '../utils/image.util.js';
import { ApiError } from '../utils/ApiError.js';

export class UploadController {
  uploadImage = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { image, folder } = req.body;
      if (!image || typeof image !== 'string') {
        throw new ApiError(400, 'Image data is required in request body.');
      }

      const prefix = folder && typeof folder === 'string' ? folder.replace(/[^a-zA-Z0-9_-]/g, '') : 'img';
      const fileUrl = await saveBase64Image(image, prefix);

      if (!fileUrl) {
        throw new ApiError(400, 'Failed to process image upload.');
      }

      res.status(200).json({
        success: true,
        message: 'Image uploaded successfully',
        data: {
          url: fileUrl,
        },
      });
    } catch (error: any) {
      next(error);
    }
  };
}
