import { Request, Response, NextFunction } from 'express';

export type AsyncControllerFn = (req: Request, res: Response, next: NextFunction) => Promise<any>;

/**
 * Utility higher-order function to wrap async controllers and automatically catch errors
 */
export const catchAsync = (fn: AsyncControllerFn) => {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
};
