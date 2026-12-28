// Baca gambar pengguna dan kecilkan. Gambar dilukis semula, jadi lokasi dan data lain daripada telefon tidak ikut disimpan.
const LARGEST = 3e7; // bait fail asal

function shrink(img, side) {
  const k = Math.min(1, side / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * k));
  c.height = Math.max(1, Math.round(img.height * k));
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff'; // PNG lut sinar
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  return { c, g };
}
// { url, ratio, c, g }: ratio = tinggi ÷ lebar; c dan g = kanvas kecil
export async function readPicture(file, side, quality) {
  if (file.size > LARGEST) throw new Error('besar');
  const img = await createImageBitmap(file), small = shrink(img, side), ratio = img.height / img.width;
  img.close();
  return { ...small, ratio, url: small.c.toDataURL('image/jpeg', quality) };
}
