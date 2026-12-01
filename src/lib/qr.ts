import qrcode from "qrcode-generator";

/** QR code of a wallet address as an inline SVG string (rendered on the server, no third-party service). */
export function qrSvg(text: string): string {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
}
