// Gera os ícones PNG exigidos pelo manifest (192, 512 e maskable) a partir
// do mesmo desenho do icons/icon.svg, usando apenas módulos nativos do Node.
// Uso: node scripts/gerar-icones.js

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const AZUL = [0x1e, 0x3a, 0x8a];
const BRANCO = [0xff, 0xff, 0xff];
const CHECK = [[150, 268], [224, 342], [366, 184]]; // coordenadas no espaço 512x512
const ESPESSURA = 24; // metade da largura do traço

function distanciaSegmento(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function dentroRetanguloArredondado(x, y, raio) {
  const cx = Math.min(Math.max(x, raio), 512 - raio);
  const cy = Math.min(Math.max(y, raio), 512 - raio);
  return Math.hypot(x - cx, y - cy) <= raio;
}

// maskable: fundo ocupa tudo e o desenho encolhe para a "zona segura" (80%).
function pixel(x, y, maskable) {
  let u = x, v = y;
  if (maskable) {
    u = 256 + (x - 256) / 0.8;
    v = 256 + (y - 256) / 0.8;
  } else if (!dentroRetanguloArredondado(x, y, 112)) {
    return null; // transparente
  }
  const d = Math.min(distanciaSegmento(u, v, CHECK[0], CHECK[1]), distanciaSegmento(u, v, CHECK[1], CHECK[2]));
  return d <= ESPESSURA ? BRANCO : AZUL;
}

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (const byte of buf) {
    c = (crc ^ byte) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(tipo, dados) {
  const tamanho = Buffer.alloc(4);
  tamanho.writeUInt32BE(dados.length);
  const corpo = Buffer.concat([Buffer.from(tipo), dados]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(corpo));
  return Buffer.concat([tamanho, corpo, crc]);
}

function png(tamanho, maskable) {
  const AMOSTRAS = 3; // supersampling 3x3 para suavizar as bordas
  const linhas = [];
  for (let y = 0; y < tamanho; y++) {
    const linha = Buffer.alloc(1 + tamanho * 4);
    for (let x = 0; x < tamanho; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < AMOSTRAS; sy++) {
        for (let sx = 0; sx < AMOSTRAS; sx++) {
          const cor = pixel(((x + (sx + 0.5) / AMOSTRAS) * 512) / tamanho, ((y + (sy + 0.5) / AMOSTRAS) * 512) / tamanho, maskable);
          if (cor) { r += cor[0]; g += cor[1]; b += cor[2]; a++; }
        }
      }
      const i = 1 + x * 4;
      if (a) {
        linha[i] = Math.round(r / a);
        linha[i + 1] = Math.round(g / a);
        linha[i + 2] = Math.round(b / a);
      }
      linha[i + 3] = Math.round((a / (AMOSTRAS * AMOSTRAS)) * 255);
    }
    linhas.push(linha);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(tamanho, 0);
  ihdr.writeUInt32BE(tamanho, 4);
  ihdr[8] = 8;  // bits por canal
  ihdr[9] = 6;  // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(Buffer.concat(linhas))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const destino = path.join(__dirname, '..', 'icons');
fs.writeFileSync(path.join(destino, 'icon-192.png'), png(192, false));
fs.writeFileSync(path.join(destino, 'icon-512.png'), png(512, false));
fs.writeFileSync(path.join(destino, 'icon-maskable-512.png'), png(512, true));
console.log('Ícones gerados em', destino);
