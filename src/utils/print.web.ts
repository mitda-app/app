/**
 * Prints a document of our own through the browser's print dialog (which also saves it as a PDF): the page is loaded
 * into a hidden frame, so nothing of the app is on the paper and the document's own `@page` sets the paper size.
 * Resolves once the dialog has been opened, after the document's pictures have loaded.
 */
export function printHtml(html: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    frame.onload = () => {
      const view = frame.contentWindow;
      if (!view) return reject(new Error('no frame'));
      // The frame goes when the dialog is closed, or after a minute where the browser never says so.
      const remove = () => frame.remove();
      view.onafterprint = remove;
      setTimeout(remove, 60_000);
      view.focus();
      view.print();
      resolve();
    };
    frame.srcdoc = html;
    document.body.appendChild(frame);
  });
}
