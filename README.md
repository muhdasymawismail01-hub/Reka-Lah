# Reka-Lah

[Bahasa Melayu](#bahasa-melayu) · [English](#english)

## Bahasa Melayu

Reka-Lah ialah app reka bentuk dalaman yang berjalan dalam browser. Lukis pelan dalam mm, cm atau kaki, susun perabot, lihat bilik dalam 3D, tunjuk kepada pelanggan, dan hasilkan lukisan untuk tukang.

**Untuk siapa:** pereka dalaman, tukang kabinet, kontraktor kecil, dan sesiapa yang mahu merancang susun atur rumah.

### Apa yang boleh dibuat

- Pelan 2D: lukis dinding, pintu dan tingkap dengan ukuran dalam mm.
- Pilihan unit mm, cm atau kaki dan inci. Lukisan tukang kekal dalam mm.
- Katalog perabot, perkakas, hiasan dan kabinet built-in, dengan pilihan gaya dan kemasan.
- Kabinet built-in terperinci: sudut L, laci, pintu kaca, pintu angkat, rel baju, ruang oven dan mesin, serta pilihan pemegang.
- Bahan sendiri: muat naik gambar jubin, laminate, kain atau wallpaper dan lihat pada saiz sebenar dalam 3D.
- 3D: lihat dari luar atau berjalan dalam rumah, cahaya siang dan malam, simpan sudut kamera dan gambar PNG.
- Render realistik untuk gambar yang lebih cantik (perlukan kad grafik yang menyokong WebGL 2).
- Kemasan dinding (jubin, marmar, panel kayu, wainscoting), susunan jubin lantai, siling kapur dan lampu tersorok, dengan pelan siling, pelan jubin dan jadual kemasan.
- Paip & aircond: titik air, buangan dan aircond, laluan, amaran, x-ray 3D, dan jadual untuk tukang.
- Wiring: letak suis, soket dan lampu, laluan konduit ikut litar, amaran, dan jadual untuk wireman.
- Senarai barang wiring dengan anggaran panjang konduit dan wayar, jadual DB untuk diisi wireman, dan semakan tempat konduit bertemu paip dalam dinding.
- Rekod gambar tapak: lekatkan gambar konduit dan paip sebelum plaster pada dinding dalam pelan, dan cetak bersama laluan yang dirancang.
- Mod **Bentang** skrin penuh untuk ditunjukkan kepada pelanggan.
- Lukisan tukang A3: pelan lantai, pandangan dinding, butiran kabinet dan senarai barang, boleh disimpan sebagai PDF.
- Antara muka Bahasa Melayu dan Inggeris, undur dan buat semula.
- Projek disimpan dalam browser anda. Simpan juga **fail projek** sebagai salinan selamat atau untuk dibuka di komputer lain.

Semua ukuran mesti disahkan di tapak sebelum kerja dimulakan. Lukisan wiring menunjukkan laluan dan kedudukan sahaja; kerja elektrik mesti diputuskan dan dilaksanakan oleh orang yang kompeten dan berdaftar. Lukisan paip dan aircond juga menunjukkan kedudukan dan laluan sahaja; saiz paip, tekanan, kelulusan dan kapasiti aircond ditentukan oleh tukang paip dan kontraktor aircond berlesen.

### Jalankan di komputer sendiri

Anda perlukan:

- [Python 3](https://www.python.org/) dan [Node.js](https://nodejs.org/) (yang membawa arahan `npm`)
- browser moden yang menyokong WebGL (untuk 3D)

Dalam folder projek:

```
npm start
```

Kemudian buka http://localhost:8080. Tiada `npm install` dan tiada langkah build. Jangan buka `index.html` terus dengan klik dua kali; app tidak akan dimuatkan. Di Windows, jika arahan `python3` tidak dijumpai, jalankan `python -m http.server 8080`.

### Game Jutawan Basikal

Folder `basikal/` ialah game berasingan: bermula membaiki basikal di depan rumah sehingga memiliki kilang. Selepas `npm start`, buka http://localhost:8080/basikal/.

### Ujian

```
npm test
```

Ujian dijalankan dengan Node.js 22 dan 24.

### Susunan folder

| Lokasi | Isi |
| --- | --- |
| `index.html`, `*.css` | Halaman dan rupa app |
| `js/` | Kod app: model projek dan geometri, pelan 2D, panel dan dialog, lukisan tukang (`draw-*.js`, `drawings.js`), wiring (`wiring*.js`), paip dan aircond (`pipe*.js`) |
| `js/3d/` | Binaan 3D: rumah, perabot, bahan, cahaya dan kamera |
| `vendor/` | Pustaka pihak ketiga |
| `tests/` | Ujian automatik |
| `docs/superpowers/` | Nota reka bentuk dan pelan kerja |

## English

Reka-Lah is an interior design app that runs in the browser. Draw a floor plan in millimetres, place furniture, view the rooms in 3D, present them to a client, and produce drawings for the workshop.

**Who it is for:** interior designers, cabinet makers, small contractors, and anyone planning the layout of a home.

### What it does

- 2D plan: draw walls, doors and windows with dimensions in mm.
- Choose mm, cm, or feet and inches. Contractor drawings stay in mm.
- Catalogue of furniture, appliances, decor and built-in cabinets, with styles and finishes.
- 3D: orbit or walk through the house, day and night light, saved camera angles and PNG pictures.
- Realistic render for better-looking pictures (needs a graphics card with WebGL 2).
- Detailed built-in cabinets: L corners, drawers, glass and lift-up doors, hanging rails, oven and appliance spaces, and handle choices.
- Your own materials: upload pictures of tiles, laminate, fabric or wallpaper and see them at real size in 3D.
- Wall finishes (tiles, marble, wood slats, wainscoting), floor tile layout, plaster ceilings and cove light, with ceiling plan, tile plan and finish schedule.
- Pipes & air-cond: water, waste and air-conditioner points, routes, warnings, 3D x-ray, and schedules for contractors.
- Wiring: place switches, sockets and lights, conduit routes per circuit, warnings, and schedules for the wireman.
- Wiring materials list with estimated conduit and wire lengths, a DB schedule the wireman fills in, and a check for places where conduit and pipes meet in a wall.
- Site photo record: attach photos of conduit and pipes before plastering to walls in the plan, and print them beside the planned routes.
- Full-screen **Present** mode for showing clients.
- A3 workshop drawings: floor plan, wall elevations, cabinet details and item schedule, saved as PDF.
- Malay and English interface, undo and redo.
- Projects are saved in your browser. Also save a **project file** as a safe copy or to open on another computer.

Verify all dimensions on site before work begins. Wiring drawings show routes and positions only; electrical work must be decided and carried out by a competent, registered person. Pipe and air-cond drawings also show positions and routes only; pipe sizes, pressure, approvals and air-cond capacity are decided by a licensed plumber and air-cond contractor.

### Run it on your computer

You need:

- [Python 3](https://www.python.org/) and [Node.js](https://nodejs.org/) (which provides `npm`)
- a modern browser with WebGL (for 3D)

In the project folder:

```
npm start
```

Then open http://localhost:8080. There is no `npm install` and no build step. Do not open `index.html` by double-clicking it; the app will not load. On Windows, if `python3` is not found, run `python -m http.server 8080`.

### Tests

```
npm test
```

The tests are run with Node.js 22 and 24.

### Folders

| Path | Contents |
| --- | --- |
| `index.html`, `*.css` | The page and its styling |
| `js/` | App code: project model and geometry, 2D plan, panels and dialogs, workshop drawings (`draw-*.js`, `drawings.js`), wiring (`wiring*.js`), pipes and air-cond (`pipe*.js`) |
| `js/3d/` | 3D building: house, furniture, materials, lights and camera |
| `vendor/` | Third-party libraries |
| `tests/` | Automated tests |
| `docs/superpowers/` | Design notes and work plans |

## Lesen / Licence

Percuma untuk digunakan. Tidak boleh diubah suai, diedarkan semula atau dijual tanpa kebenaran bertulis pemilik. Lihat [LICENSE](LICENSE).

Free to use. It may not be modified, redistributed or sold without the owner's written permission. See [LICENSE](LICENSE).

Pustaka dalam `vendor/` (three.js, jsPDF, three-gpu-pathtracer, three-mesh-bvh) kekal di bawah lesen MIT masing-masing. / The libraries in `vendor/` remain under their own MIT licences: [LICENSES.txt](vendor/LICENSES.txt), [three-gpu-pathtracer.LICENSE.txt](vendor/three-gpu-pathtracer.LICENSE.txt).
