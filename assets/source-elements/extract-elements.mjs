import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const input = process.argv[2];
if (!input) throw new Error('Usage: node extract-elements.mjs <source-image.png>');

const here = path.dirname(fileURLToPath(import.meta.url));
const outputRoot = here;
const transparentDir = path.join(outputRoot, 'transparent');
const sourceCropsDir = path.join(outputRoot, 'source-crops');
fs.mkdirSync(transparentDir, { recursive: true });
fs.mkdirSync(sourceCropsDir, { recursive: true });

function decodePng(filePath) {
  const file = fs.readFileSync(filePath);
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (!file.subarray(0, 8).equals(signature)) throw new Error('Input is not a PNG file.');

  let width, height, bitDepth, colorType, interlace;
  let palette = null;
  let transparency = null;
  const imageData = [];
  for (let offset = 8; offset < file.length;) {
    const length = file.readUInt32BE(offset);
    const type = file.toString('ascii', offset + 4, offset + 8);
    const data = file.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === 'PLTE') palette = data;
    else if (type === 'tRNS') transparency = data;
    else if (type === 'IDAT') imageData.push(data);
    else if (type === 'IEND') break;
    offset += 12 + length;
  }

  if (bitDepth !== 8 || interlace !== 0) throw new Error(`Unsupported PNG encoding: bit depth ${bitDepth}, interlace ${interlace}.`);
  const channelsByType = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  const channels = channelsByType[colorType];
  if (!channels) throw new Error(`Unsupported PNG color type ${colorType}.`);
  const packed = zlib.inflateSync(Buffer.concat(imageData));
  const stride = width * channels;
  const raw = Buffer.alloc(stride * height);

  for (let y = 0; y < height; y++) {
    const filter = packed[y * (stride + 1)];
    const rowStart = y * (stride + 1) + 1;
    for (let x = 0; x < stride; x++) {
      const sourceByte = packed[rowStart + x];
      const left = x >= channels ? raw[y * stride + x - channels] : 0;
      const above = y > 0 ? raw[(y - 1) * stride + x] : 0;
      const upperLeft = y > 0 && x >= channels ? raw[(y - 1) * stride + x - channels] : 0;
      let predictor = 0;
      if (filter === 1) predictor = left;
      else if (filter === 2) predictor = above;
      else if (filter === 3) predictor = Math.floor((left + above) / 2);
      else if (filter === 4) {
        const p = left + above - upperLeft;
        const pa = Math.abs(p - left), pb = Math.abs(p - above), pc = Math.abs(p - upperLeft);
        predictor = pa <= pb && pa <= pc ? left : pb <= pc ? above : upperLeft;
      } else if (filter !== 0) throw new Error(`Unsupported PNG filter ${filter}.`);
      raw[y * stride + x] = (sourceByte + predictor) & 255;
    }
  }

  const rgba = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const src = i * channels, dst = i * 4;
    if (colorType === 6) {
      rgba[dst] = raw[src]; rgba[dst + 1] = raw[src + 1]; rgba[dst + 2] = raw[src + 2]; rgba[dst + 3] = raw[src + 3];
    } else if (colorType === 2) {
      rgba[dst] = raw[src]; rgba[dst + 1] = raw[src + 1]; rgba[dst + 2] = raw[src + 2]; rgba[dst + 3] = 255;
    } else if (colorType === 3) {
      const p = raw[src] * 3;
      rgba[dst] = palette[p]; rgba[dst + 1] = palette[p + 1]; rgba[dst + 2] = palette[p + 2];
      rgba[dst + 3] = transparency && raw[src] < transparency.length ? transparency[raw[src]] : 255;
    } else if (colorType === 0) {
      rgba[dst] = rgba[dst + 1] = rgba[dst + 2] = raw[src]; rgba[dst + 3] = 255;
    } else {
      rgba[dst] = rgba[dst + 1] = rgba[dst + 2] = raw[src]; rgba[dst + 3] = raw[src + 1];
    }
  }
  return { width, height, rgba };
}

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}
function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = crcTable[(c ^ byte) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const name = Buffer.from(type, 'ascii');
  const crcInput = Buffer.concat([name, data]);
  const out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length, 0);
  name.copy(out, 4);
  data.copy(out, 8);
  out.writeUInt32BE(crc32(crcInput), data.length + 8);
  return out;
}
function encodePng(width, height, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4);
  header[8] = 8; header[9] = 6; header[10] = 0; header[11] = 0; header[12] = 0;
  const rows = Buffer.alloc(height * (width * 4 + 1));
  const stride = width * 4;
  for (let y = 0; y < height; y++) rgba.copy(rows, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}
function savePng(filePath, width, height, rgba) {
  fs.writeFileSync(filePath, encodePng(width, height, rgba));
}

const source = decodePng(input);
const bg = [source.rgba[0], source.rgba[1], source.rgba[2]];
const gold = [253, 213, 4];
const mint = [170, 241, 251];
const cyan = [11, 194, 221];
const specs = [
  { name: 'oval-node', label: '타원 노드', bounds: { x: 132, y: 146, width: 366, height: 183 }, crop: { x: 130, y: 144, width: 370, height: 187 }, palette: [gold] },
  { name: 'wiki-diamond', label: '가운데 위키 문양', bounds: { x: 532, y: 197, width: 392, height: 227 }, crop: { x: 530, y: 195, width: 396, height: 231 }, preserveEnclosedBlue: true, palette: [gold] },
  { name: 'connector-line', label: '노드 연결선', bounds: { x: 1033, y: 171, width: 415, height: 5 }, crop: { x: 1031, y: 169, width: 419, height: 9 }, palette: [gold] },
  { name: 'crown-node', label: '왕관형 노드', bounds: { x: 100, y: 453, width: 359, height: 231 }, crop: { x: 98, y: 451, width: 363, height: 235 }, palette: [gold] },
  { name: 'mint-explanation-panel', label: '민트 설명칸', bounds: { x: 1257, y: 326, width: 289, height: 410 }, crop: { x: 1255, y: 324, width: 293, height: 412 }, palette: [mint, cyan] },
];

function sourcePixel(image, x, y) {
  const i = (y * image.width + x) * 4;
  return [image.rgba[i], image.rgba[i + 1], image.rgba[i + 2], image.rgba[i + 3]];
}
function getMatte(pixel, foreground) {
  const d = foreground.map((v, i) => v - bg[i]);
  const c = pixel.slice(0, 3).map((v, i) => v - bg[i]);
  const denominator = d.reduce((sum, v) => sum + v * v, 0);
  let alpha = c.reduce((sum, v, i) => sum + v * d[i], 0) / denominator;
  alpha = Math.max(0, Math.min(1, alpha));
  const error = Math.sqrt(c.reduce((sum, v, i) => sum + (v - alpha * d[i]) ** 2, 0));
  if (alpha <= 0.0001 || error > 24) return { error, rgba: [0, 0, 0, 0] };
  const rgb = foreground.map((_, i) => Math.max(0, Math.min(255, Math.round(bg[i] + (pixel[i] - bg[i]) / alpha))));
  return { error, rgba: [...rgb, Math.round(alpha * 255)] };
}
function nearBackground(pixel, limit = 300) {
  const d = pixel.slice(0, 3).reduce((sum, v, i) => sum + (v - bg[i]) ** 2, 0);
  return d <= limit * limit;
}
function findExteriorBackground(spec) {
  const { x, y, width, height } = spec.crop;
  const count = width * height;
  const eligible = new Uint8Array(count), exterior = new Uint8Array(count);
  const queue = new Int32Array(count);
  let start = 0, end = 0;
  for (let cy = 0; cy < height; cy++) for (let cx = 0; cx < width; cx++) {
    const i = cy * width + cx;
    eligible[i] = nearBackground(sourcePixel(source, x + cx, y + cy)) ? 1 : 0;
    if (eligible[i] && (cx === 0 || cy === 0 || cx === width - 1 || cy === height - 1)) {
      exterior[i] = 1; queue[end++] = i;
    }
  }
  while (start < end) {
    const i = queue[start++], cx = i % width, cy = Math.floor(i / width);
    for (let yy = Math.max(0, cy - 1); yy <= Math.min(height - 1, cy + 1); yy++) {
      for (let xx = Math.max(0, cx - 1); xx <= Math.min(width - 1, cx + 1); xx++) {
        const next = yy * width + xx;
        if (eligible[next] && !exterior[next]) { exterior[next] = 1; queue[end++] = next; }
      }
    }
  }
  return exterior;
}

for (const spec of specs) {
  const { x, y, width, height } = spec.crop;
  const crop = Buffer.alloc(width * height * 4);
  const separated = Buffer.alloc(width * height * 4);
  const exterior = spec.preserveEnclosedBlue ? findExteriorBackground(spec) : null;
  for (let cy = 0; cy < height; cy++) for (let cx = 0; cx < width; cx++) {
    const pixel = sourcePixel(source, x + cx, y + cy);
    const i = (cy * width + cx) * 4;
    crop[i] = pixel[0]; crop[i + 1] = pixel[1]; crop[i + 2] = pixel[2]; crop[i + 3] = 255;
    let result;
    if (exterior) {
      if (exterior[cy * width + cx]) result = getMatte(pixel, gold).rgba;
      else result = [pixel[0], pixel[1], pixel[2], 255];
    } else if (pixel[0] === bg[0] && pixel[1] === bg[1] && pixel[2] === bg[2]) {
      result = [0, 0, 0, 0];
    } else {
      let best = null;
      for (const color of spec.palette) {
        const candidate = getMatte(pixel, color);
        if (!best || candidate.error < best.error) best = candidate;
      }
      result = best.error <= 24 ? best.rgba : [pixel[0], pixel[1], pixel[2], 255];
    }
    separated[i] = result[0]; separated[i + 1] = result[1]; separated[i + 2] = result[2]; separated[i + 3] = result[3];
  }
  savePng(path.join(sourceCropsDir, `${spec.name}.png`), width, height, crop);
  savePng(path.join(transparentDir, `${spec.name}.png`), width, height, separated);
}

const preview = Buffer.alloc(source.width * source.height * 4);
for (let y = 0; y < source.height; y++) for (let x = 0; x < source.width; x++) {
  const light = (Math.floor(x / 24) + Math.floor(y / 24)) % 2 === 0;
  const i = (y * source.width + x) * 4;
  const c = light ? 248 : 218;
  preview[i] = preview[i + 1] = preview[i + 2] = c; preview[i + 3] = 255;
}
for (const spec of specs) {
  const { x, y, width, height } = spec.crop;
  const image = decodePng(path.join(transparentDir, `${spec.name}.png`));
  for (let cy = 0; cy < height; cy++) for (let cx = 0; cx < width; cx++) {
    const srcIndex = (cy * width + cx) * 4, dstIndex = ((y + cy) * source.width + x + cx) * 4;
    const alpha = image.rgba[srcIndex + 3] / 255;
    if (!alpha) continue;
    for (let channel = 0; channel < 3; channel++) {
      preview[dstIndex + channel] = Math.round(image.rgba[srcIndex + channel] * alpha + preview[dstIndex + channel] * (1 - alpha));
    }
  }
}
savePng(path.join(outputRoot, 'separated-preview.png'), source.width, source.height, preview);

const metadata = {
  source: path.basename(input),
  sourceDimensions: { width: source.width, height: source.height },
  colorKey: `#${bg.map(v => v.toString(16).padStart(2, '0')).join('')}`,
  note: '요소의 원본 비율과 모양을 유지했습니다. web 폴더는 단순 도형을 4배 고해상도로 보간했고, 가운데 위키 문양은 원본 세부를 보존하기 위해 원본 크기를 사용합니다.',
  webRasterScale: { simpleShapes: 4, wikiDiamond: 1 },
  elements: specs.map(({ name, label, bounds, crop }) => ({ name, label, bounds, crop, naturalAspectRatio: `${crop.width}/${crop.height}` })),
};
fs.writeFileSync(path.join(outputRoot, 'elements.json'), `${JSON.stringify(metadata, null, 2)}\n`, 'utf8');
console.log(`Separated ${specs.length} elements from ${source.width}x${source.height} image.`);
