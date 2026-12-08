import { Request, Response } from 'express';
import { PublicMenuService } from '../services/public.menu.service';

export class PublicMenuController {
  private publicMenuService = new PublicMenuService();

  getPublicMenuTree = async (_req: Request, res: Response): Promise<void> => {
    try {
      const tree = await this.publicMenuService.getPublicMenuTree();
      res.status(200).json({
        success: true,
        data: tree,
      });
    } catch {
      res.status(200).json({
        success: true,
        data: [],
      });
    }
  };
}
