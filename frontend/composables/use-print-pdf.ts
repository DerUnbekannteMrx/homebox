/**
 * Prints a PDF rendered by the server through the browser.
 *
 * The PDF opens in a new tab and the print dialog is offered once it shows.
 * Label PDFs carry one page per label in the label's exact size, which the
 * browser's PDF viewer prints at 100 % without the margins, headers and
 * scaling an HTML print adds; that is what tape and roll printer drivers need.
 *
 * Call it directly from a click handler: the tab is opened before the PDF is
 * rendered, because browsers block pop-ups opened after an await. When the tab
 * is blocked anyway, the PDF is downloaded instead.
 *
 * Returns "opened", "downloaded" (pop-up blocked) or throws the render error.
 */
export async function printPdfInNewTab(
  render: () => Promise<Blob>,
  filename = "labels.pdf"
): Promise<"opened" | "downloaded"> {
  const win = window.open("", "_blank");
  let blob: Blob;
  try {
    blob = await render();
  } catch (e) {
    win?.close();
    throw e;
  }

  const url = URL.createObjectURL(blob);
  if (!win || win.closed) {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return "downloaded";
  }

  win.location.href = url;
  // Offer the print dialog once the PDF is shown. Browsers that refuse
  // print() on a PDF tab still have the viewer's own print button.
  let tries = 0;
  const timer = setInterval(() => {
    tries++;
    try {
      if (win.closed || tries > 40) {
        clearInterval(timer);
      } else if (win.location.href === url && win.document.readyState === "complete") {
        clearInterval(timer);
        setTimeout(() => {
          win.focus();
          win.print();
        }, 300);
      }
    } catch {
      clearInterval(timer);
    }
  }, 250);
  setTimeout(() => URL.revokeObjectURL(url), 10 * 60_000);
  return "opened";
}
