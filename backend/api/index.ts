import type { Request, Response } from 'express';
import { app } from '../src/app';
import { connectDatabase } from '../src/database';

export default async function handler(req: Request, res: Response) {
  try {
    await connectDatabase();
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown database error';
    console.error('[Vercel Serverless] Database connection error:', errorMsg);
  }

  return app(req, res);
}
