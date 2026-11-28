/** Share, vote and invite links carry tokens that open a plan: an error report keeps the route, never the token. */
export const scrubUrl = (url: string) => url.replace(/[?#].*$/, '').replace(/\/[A-Za-z0-9_-]{16,}/g, '/:id');
