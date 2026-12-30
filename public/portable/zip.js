'use strict';

// A narrow ZIP32 profile: STORE, ASCII paths, no extras, descriptors or comments.
// Read from memory only. Requiring identical local and central headers prevents
// overlapping entries and means the expanded size is always bounded by file size.
const cacheZip = (() => {
    const maxBytes = 64 * 1024 * 1024;
    const maxEntries = 4096;
    const encoder = new TextEncoder();
    const table = Uint32Array.from({ length: 256 }, (_, n) => {
        for (let i = 0; i < 8; i++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
        return n;
    });
    function crc(bytes) {
        let c = -1;
        for (let i = 0; i < bytes.length; i++) c = (c >>> 8) ^ table[(c ^ bytes[i]) & 255];
        return (c ^ -1) >>> 0;
    }
    function requireZip(valid) {
        if (!valid) throw new Error('Damaged or unsupported cache ZIP. Use the original exported file.');
    }
    function safe(name) {
        return /^(README\.md|cache\.json|notes\/[1-9]\d*\.(md|txt)|images\/[1-9]\d*\.(png|jpg)|atlas\/[1-9]\d*\.json)$/.test(name);
    }
    function pack(files) {
        if (files.size > maxEntries) throw new Error('Cache exceeds 4,096 files.');
        let size = 22;
        for (const [name, data] of files) {
            requireZip(safe(name));
            size += 76 + 2 * name.length + data.length;
        }
        if (size > maxBytes) throw new Error('Cache exceeds 64 MiB. Nothing was exported.');
        const bytes = new Uint8Array(size);
        const view = new DataView(bytes.buffer);
        const u16 = (offset, n) => view.setUint16(offset, n, true);
        const u32 = (offset, n) => view.setUint32(offset, n, true);
        const offsets = [];
        let pos = 0;
        for (const [name, data] of files) {
            offsets.push(pos);
            u32(pos, 0x04034b50);
            u16(pos + 4, 20);
            u16(pos + 12, 33); // DOS epoch
            u32(pos + 14, crc(data));
            u32(pos + 18, data.length);
            u32(pos + 22, data.length);
            u16(pos + 26, name.length);
            bytes.set(encoder.encode(name), pos + 30);
            pos += 30 + name.length;
            bytes.set(data, pos);
            pos += data.length;
        }
        const start = pos;
        for (const local of offsets) {
            const length = view.getUint16(local + 26, true);
            u32(pos, 0x02014b50);
            u16(pos + 4, 20);
            bytes.set(bytes.subarray(local + 4, local + 30), pos + 6);
            u32(pos + 42, local);
            bytes.set(bytes.subarray(local + 30, local + 30 + length), pos + 46);
            pos += 46 + length;
        }
        u32(pos, 0x06054b50);
        u16(pos + 8, files.size);
        u16(pos + 10, files.size);
        u32(pos + 12, pos - start);
        u32(pos + 16, start);
        return bytes;
    }

    function unpack(bytes) {
        const end = bytes.length - 22;
        requireZip(end > 0 && bytes.length <= maxBytes);
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
        const u16 = offset => view.getUint16(offset, true);
        const u32 = offset => view.getUint32(offset, true);
        const count = u16(end + 10);
        const start = u32(end + 16);
        requireZip(u32(end) === 0x06054b50 && !u32(end + 4) && !u16(end + 20) &&
            count === u16(end + 8) && count <= maxEntries && start + u32(end + 12) === end);
        const files = new Map();
        let pos = start, local = 0;
        for (let i = 0; i < count; i++) {
            requireZip(pos + 46 <= end && local + 30 <= start && u32(pos) === 0x02014b50 &&
                u16(pos + 4) === 20 && !u32(pos + 34) && !u32(pos + 38) && !u16(pos + 32) &&
                u32(pos + 42) === local && u32(local) === 0x04034b50 && !u32(local + 6) && !u16(local + 28));
            for (let j = 4; j < 30; j++) requireZip(bytes[local + j] === bytes[pos + j + 2]);
            const length = u16(local + 26);
            const size = u32(local + 18);
            const offset = local + 30 + length;
            requireZip(length <= 64 && size === u32(local + 22) && offset + size <= start && pos + 46 + length <= end);
            const name = String.fromCharCode(...bytes.subarray(local + 30, offset));
            requireZip(safe(name) && !files.has(name) &&
                name === String.fromCharCode(...bytes.subarray(pos + 46, pos + 46 + length)));
            const data = bytes.subarray(offset, offset + size);
            requireZip(crc(data) === u32(local + 14));
            files.set(name, data);
            local = offset + size;
            pos += 46 + length;
        }
        requireZip(pos === end && local === start);
        return files;
    }
    return { pack, unpack };
})();
if (typeof module !== 'undefined') module.exports = cacheZip;
