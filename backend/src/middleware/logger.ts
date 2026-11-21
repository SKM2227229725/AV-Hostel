import { Request, Response, NextFunction } from 'express';

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const start = process.hrtime.bigint();
  const requestId = req.id || (res.locals.requestId as string) || 'unknown';

  res.on('finish', () => {
    const end = process.hrtime.bigint();
    const durationMs = Number(end - start) / 1_000_000;
    const formattedDuration = `${durationMs.toFixed(2)}ms`;
    const timestamp = new Date().toISOString();

    // Log structure: [TIMESTAMP] [REQUEST_ID] METHOD PATH STATUS DURATION
    console.log(
      `[${timestamp}] [${requestId}] ${req.method} ${req.originalUrl || req.url} ${res.statusCode} ${formattedDuration}`
    );
  });

  next();
}
