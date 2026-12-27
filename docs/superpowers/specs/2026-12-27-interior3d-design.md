# Interior 3D – reka bentuk (diluluskan 2026-12-27)

**Kenapa:** seorang interior designer perlu tunjuk idea kepada client (cantik) dan beri arahan kepada tukang (ukuran jelas) daripada satu model.

**Matlamat**
- App browser, tanpa login atau pemasangan; laptop dan tablet. UI Bahasa Melayu. Semua ukuran mm.
- Pelan 2D: bilik segi empat atau lukis dinding; pintu dan tingkap.
- 3D: orbit, berjalan pada paras mata, dinding penghalang disorok, siang/malam, bahan dinding/lantai.
- Katalog ~30 barang: seret, pusing, saiz, warna; melekat pada dinding; amaran bertindih.
- Kabinet built-in: L/T/D, pintu, laci, rak, kemasan.
- Client: mod pembentangan, sudut kamera tersimpan, simpan PNG.
- Tukang: PDF A3 – pelan berukuran, pandangan depan setiap dinding, senarai barang.
- Simpan automatik, undo/redo, eksport/import fail projek.

**Bukan matlamat:** cutting list, wiring/paip, bertingkat, kos, import model 3D, render fotorealistik, akaun.
**Anti-matlamat:** ukuran di lukisan berbeza daripada 3D. Semua output mesti datang daripada satu model.

**Pendekatan:** (1) app browser – dipilih; mudah dibuka, satu model. (2) plugin SketchUp/Blender – perlu software lain. (3) Unity/Unreal – berat, lukisan susah.

**Pilihan pembina:** three.js + TypeScript + Vite, dibina jadi satu fail HTML; perabot dijana secara prosedur; PDF dijana sebagai vektor dengan jsPDF.

## Tambahan (diminta pengguna, 2026-12-27)

**Kenapa:** client perlu nampak gambar yang realistik supaya faham dan setuju. Wireman yang mula daripada kosong perlu ikut laluan wiring yang ditentukan designer, dan laluan itu mesti senang diselenggara kemudian. Spec asal menolak fotorealistik dan wiring; bahagian ini menggantikannya.

**Render realistik** (`js/render.js`): path tracing dalam browser (cahaya memantul sebenar, bayang lembut, pantulan) daripada scene 3D yang sama. Gambar makin bersih mengikut masa; boleh dihenti dan disimpan bila-bila.

**Wiring** (`js/wiring.js`, tulen): titik elektrik diletak pada dinding atau siling; laluan dijana automatik daripada DB.
- Laluan mendatar hanya pada satu aras dekat siling, mengikut dinding; turun menegak tepat ke titik. Tiada laluan serong atau merentas dinding di tengah, supaya sesiapa boleh agak di mana wayar sebelum menebuk.
- Setiap litar ada nama dan warna. Titik mudah dicapai; amaran jika terlindung oleh perabot.
- Output: pelan wiring, pandangan dinding dengan kedudukan dan tinggi titik, jadual titik dan litar, dan paparan "x-ray" dalam 3D.
- Bukan matlamat: saiz kabel, rating MCB, kiraan beban, pematuhan. Itu keputusan wireman berdaftar.

## Turutan keluaran (pengguna minta ikut cadangan: yang penting dahulu, 2026-12-27)

1. **Keluaran 1:** asas app yang stabil, render realistik untuk client, lukisan kabinet dan dinding, pelan wiring untuk wireman. Siap, diuji dan boleh digunakan sebelum yang lain ditambah.
2. **Keluaran 2:** paip air dan aircond. Laluannya tersembunyi, jadi mesti diputuskan sebelum plaster; guna semula enjin laluan wiring.
3. **Keluaran 3:** pelan siling, pelan jubin (corak dan titik mula), jadual cat (kod warna dan luas).

Di luar skop: struktur, asas, bumbung (jurutera dan arkitek).

## Dwibahasa (diminta pengguna, 2026-12-27)

Seluruh app dalam Bahasa Melayu dan Inggeris, ditukar dengan satu butang di bar atas (BM/EN) tanpa muat semula. Pilihan diingat. Bermula dalam BM.
- Termasuk katalog, amaran, dialog, lukisan dan PDF, render serta wiring. Tiada teks separuh-separuh.
- Teks Melayu dalam kod ialah kunci; terjemahan didaftar setiap modul melalui `js/i18n.js`.
- Nama yang ditaip pengguna tidak diubah. Nama lalai (perabot, bilik) diterjemah semasa dipapar, bukan semasa disimpan.
