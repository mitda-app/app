/** Printing a page of our own is the browser's (print.web.ts). Phones hand a file to the share sheet instead, which prints. */
export async function printHtml(_html: string): Promise<void> {
  throw new Error('printHtml is web only');
}
