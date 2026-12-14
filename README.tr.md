<p align="right"><a href="README.md">English</a>　·　<b>Türkçe</b></p>

<h1><img src="docs/readme/void-music-adaptive.png" width="100%" alt="Windows ve macOS için Void Music"></h1>

<p align="center">YouTube Music arşivin, şarkıyla akan sözler ve dinleme özetin tek pencerede.</p>

<p align="center">
  <a href="https://github.com/mephistoggz/void-music/releases/latest/download/Void-Music-Setup.exe"><img width="238" src="docs/readme/windows-adaptive.svg" alt="Windows x64 için indir"></a>
  <a href="https://github.com/mephistoggz/void-music/releases/latest/download/Void.dmg"><img width="238" src="docs/readme/macos-adaptive.svg" alt="Intel ve Apple Silicon Mac için indir"></a>
  <a href="https://github.com/mephistoggz/void-mobile"><img width="238" src="docs/readme/android-adaptive.svg" alt="Android için Void Mobile GitHub deposunu aç"></a>
</p>
<p align="center"><a href="#kurulum">Kurulum</a> &nbsp;·&nbsp; <a href="docs/guide.tr.md">Kullanım&nbsp;rehberi</a> &nbsp;·&nbsp; <a href="https://github.com/mephistoggz/void-music/releases/latest">Sürüm&nbsp;notları</a></p>

<img src="docs/screenshots/home.png" width="100%" alt="Void Music ana sayfasında günün listesi, öne çıkan şarkı, öneriler ve en çok dinlenen sanatçılar">

## Bir şarkıyla başla

Şarkı, sanatçı veya liste ara. Sözleri büyütmek için sağdaki karta, şarkının istediğin bölümüne gitmek için o satıra tıkla. Dilersen sözleri cihazında çevir. **Adaptif** temada renkler çalan şarkının kapağına göre değişir.

| Arşivin | Keşfet |
| --- | --- |
| [![Arşiv ve indirilenler](docs/screenshots/archive.png)](docs/screenshots/archive.png) | [![Yeni çıkan albümler ve ruh halleri](docs/screenshots/explore.png)](docs/screenshots/explore.png) |
| Listelerini sürükleyip sırala, kapaklarını kırp veya Spotify’dan bir liste aktar. Liste adı ve içeriği YouTube Music ile eşitlenir. Seçtiğin kapak cihazında kalır. | Dinlediklerine göre önerilen şarkıları ve yeni çıkanları keşfet. Giriş yaptıktan sonra müzik dinlediğin YouTube kanalını seçebilirsin. |

## Dinleme özetin

Bu ay, bu yıl veya tüm zamanlar arasından seçim yap. En çok hangi saatte müzik dinlediğini tahmin et, sanatçı kartlarını çevir ve paylaşım kartını kaydet. Özet, bu cihazda dinlediğin sürelerden hazırlanır.

<p align="center"><a href="docs/screenshots/quiz.png"><img width="32%" src="docs/screenshots/quiz.png" alt="Dinleme sorusu"></a> <a href="docs/screenshots/artist.png"><img width="32%" src="docs/screenshots/artist.png" alt="Sanatçı kartı"></a> <a href="docs/screenshots/hours.png"><img width="32%" src="docs/screenshots/hours.png" alt="Dinleme saatleri"></a></p>

## Kurulum

- **Windows x64** — Kurulum dosyasını açıp yükleme klasörünü seç. Bu sürümde yayıncı sertifikası bulunmuyor.
- **macOS** — DMG dosyasını açıp **Void Music** uygulamasını Uygulamalar klasörüne sürükle. Intel ve Apple Silicon desteklenir. Uygulama geçici imzalıdır ve Apple noter onayı yoktur.

**v1.6’dan geçiyorsan** yeni uygulamada sağ üstten YouTube Music hesabına giriş yap. Swift sürümünün oturumu ve bilgisayardan eklediğin dosyalar taşınmaz. Bu dosyaları kullanıyorsan [eski Mac sürümünü](https://github.com/mephistoggz/void-music/releases/tag/v1.6) saklayabilirsin. Daha önce aynı bilgisayarda Void Desktop kullandıysan o profil kullanılmaya devam eder.

<details>
<summary><b>Ses, indirmeler ve gizlilik</b></summary>

- Ayarlar → Ekolayzer altında Akıllı geçiş’i aç. Çalan şarkı sona yaklaşırken sıradaki şarkı hazırlanır. Bağlantı yavaşsa normal geçiş yapılır.
- Yalnızca kaydetme hakkın olan müzikleri indir. Erişim şarkıya ve bölgeye göre değişebilir. İndirilenler oturumu kapattığında cihazda kalır.
- Otomatik söz araması şarkı ve sanatçı adını LRCLIB’e gönderir. Ayarlardan kapatabilirsin. Çeviri, ilk indirmeden sonra Mozilla dil paketleriyle cihazında çalışır. Mecazlarda ve deyimlerde yanılabilir.
- YouTube Music’in web arayüzündeki değişiklikler oynatmayı veya eşitlemeyi etkileyebilir. Ekran görüntülerinde örnek bir dinleme geçmişi kullanıldı.

</details>

## Kaynaktan çalıştırma

Node.js 24 ve pnpm 11.25 kullan. Araç kurulumu yt-dlp dosyalarını indirir ve SHA-256 değerlerini doğrular.

```sh
pnpm install --frozen-lockfile
pnpm tools
pnpm test
pnpm start
```

Windows x64 için `pnpm pack:win`, Mac için macOS üzerinde `pnpm pack:mac` çalıştır. Testler ve kısayollar için [ayrıntılı rehberi](docs/guide.tr.md) incele.

[GPL-3.0](LICENSE) · [Katkılar ve lisanslar](NOTICE) · [Shakuro’nun tasarım referansı](https://dribbble.com/shots/22791298-Music-Streaming-Website) · [Güvenlik](SECURITY.md)

Void Music bağımsız bir projedir. YouTube, Google veya Spotify ile resmî bir bağı yoktur.
