/* Prints an SVG QR code for the URL given as argv[2], using the QR encoder that
   ships inside npm's qrcode-terminal package (error correction level M). */
const QR = "/usr/lib/nodejs24/lib/node_modules/npm/node_modules/qrcode-terminal/vendor/QRCode";
const QRCode = require(QR);
const ECL = require(QR + "/QRErrorCorrectLevel");

const url = process.argv[2];
if(!url) throw new Error("usage: node qr.js <url>");
const qr = new QRCode(-1, ECL.M);
qr.addData(url);
qr.make();
const n = qr.getModuleCount(), q = 2; /* 2-module quiet zone; the ticket adds white padding */
let d = "";
for(let r = 0; r < n; r++) for(let c = 0; c < n; c++) if(qr.isDark(r, c)) d += "M" + (c + q) + " " + (r + q) + "h1v1h-1z";
process.stdout.write('<svg class="qr" viewBox="0 0 ' + (n + 2 * q) + " " + (n + 2 * q) + '" shape-rendering="crispEdges" role="img" aria-label="QR code linking to ' + url + '">' +
  '<rect width="100%" height="100%" fill="#fff"/><path fill="#070b0a" d="' + d + '"/></svg>');
