import type { NextFunction, Request, Response } from 'express';

const LOCAL_HOST = /^(localhost|127\.0\.0\.1)(:\d+)?$/;

/**
 * There is no login, so another website open in the same browser must not be able to
 * read or change chats by calling this API. CORS alone does not stop every request.
 */
export function onlyLocal(webOrigin: string) {
  return (request: Request, response: Response, next: NextFunction): void => {
    const { host = '', origin } = request.headers;
    if (LOCAL_HOST.test(host) && (!origin || origin === webOrigin)) return next();
    response.status(403).json({ message: 'Only the dashboard on this computer can use this API.' });
  };
}
