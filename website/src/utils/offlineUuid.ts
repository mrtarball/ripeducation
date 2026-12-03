/**
 * Pure TypeScript implementation of RFC 4122 MD5 v3 UUID for `OfflinePlayer:<username>`
 * matching java.util.UUID.nameUUIDFromBytes(("OfflinePlayer:" + username).getBytes(UTF_8))
 * used inside EDU.RIP's Minecraft offline authentication engine.
 */
function md5Bytes(input: string): Uint8Array {
  const utf8 = new TextEncoder().encode(input)
  const bitLen = utf8.length * 8
  const padLen = ((utf8.length + 8) >>> 6) * 64 + 64
  const buf = new Uint8Array(padLen)
  buf.set(utf8)
  buf[utf8.length] = 0x80
  const view = new DataView(buf.buffer)
  view.setUint32(padLen - 8, bitLen >>> 0, true)
  view.setUint32(padLen - 4, Math.floor(bitLen / 0x100000000), true)

  let a0 = 0x67452301
  let b0 = 0xefcdab89
  let c0 = 0x98badcfe
  let d0 = 0x10325476

  const s = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20,
    5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
  ]
  const k = new Uint32Array(64)
  for (let i = 0; i < 64; i++) {
    k[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0
  }

  const rotl = (x: number, n: number) => ((x << n) | (x >>> (32 - n))) >>> 0

  for (let offset = 0; offset < padLen; offset += 64) {
    let a = a0
    let b = b0
    let c = c0
    let d = d0

    for (let i = 0; i < 64; i++) {
      let f = 0
      let g = 0
      if (i < 16) {
        f = (b & c) | (~b & d)
        g = i
      } else if (i < 32) {
        f = (d & b) | (~d & c)
        g = (5 * i + 1) % 16
      } else if (i < 48) {
        f = b ^ c ^ d
        g = (3 * i + 5) % 16
      } else {
        f = c ^ (b | ~d)
        g = (7 * i) % 16
      }
      const m = view.getUint32(offset + g * 4, true)
      const temp = d
      d = c
      c = b
      b = (b + rotl((a + f + k[i] + m) >>> 0, s[i])) >>> 0
      a = temp
    }

    a0 = (a0 + a) >>> 0
    b0 = (b0 + b) >>> 0
    c0 = (c0 + c) >>> 0
    d0 = (d0 + d) >>> 0
  }

  const out = new Uint8Array(16)
  const outView = new DataView(out.buffer)
  outView.setUint32(0, a0, true)
  outView.setUint32(4, b0, true)
  outView.setUint32(8, c0, true)
  outView.setUint32(12, d0, true)
  return out
}

export function computeOfflinePlayerUuid(username: string): {
  dashed: string
  trimmed: string
} {
  const clean = username.trim() || 'Player'
  const raw = md5Bytes(`OfflinePlayer:${clean}`)
  raw[6] = (raw[6] & 0x0f) | 0x30 // Version 3 (MD5 namespace)
  raw[8] = (raw[8] & 0x3f) | 0x80 // RFC 4122 IETF variant
  const hex = Array.from(raw)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
  return {
    trimmed: hex,
    dashed: `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
  }
}
