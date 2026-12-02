<p align="center"><img src="docs/icon.png" width="96" alt="Void"></p>

<h1 align="center">Void Music</h1>

<p align="center">YouTube Music ve Mac’indeki ses dosyaları tek arşivde. Çalışırken Mini Player’ı aç, sözlere dönmek istediğinde albüm kapağına tıkla.</p>

<p align="center"><strong><a href="https://github.com/mephistoggz/void-music/releases/latest/download/Void.dmg">macOS için indir (DMG)</a></strong> &nbsp;·&nbsp; macOS 14+ · Intel &amp; Apple Silicon</p>

<p align="center"><a href="https://github.com/mephistoggz/void-music/releases">Sürüm notları</a> · <a href="https://github.com/mephistoggz/void-mobile">Android uygulaması</a> · <a href="https://mephistoggz.github.io/void-music/tr/">Web sitesi</a> · <a href="README.md">English</a></p>

<p align="center">
  <a href="https://mephistoggz.github.io/void-music/promo.mp4"><img src="docs/promo.gif" width="720" alt="Mac uygulamasının hareketli önizlemesi"></a><br>
  <sub><a href="https://mephistoggz.github.io/void-music/promo.mp4">30 saniyelik videoyu sesli izle</a> · Mac tanıtımı, Nocturne döneminden</sub>
</p>

## İlk kullanım

1. [Void.dmg](https://github.com/mephistoggz/void-music/releases/latest/download/Void.dmg) dosyasını indirip aç. Void’i Uygulamalar klasörüne sürükle.
2. Void’i aç. Uygulama ad hoc imzalıdır. macOS onay isterse **Sistem Ayarları → Gizlilik ve Güvenlik** bölümünü aç.
3. Müzik aramak için **⌘F**, YouTube bağlantısı eklemek için **⌘L**, Mac’indeki ses dosyalarını içe aktarmak için **⌘O** kullan.

## Arşivin

- **Sıradaki şarkını bul.** YouTube’da ara, Keşfet’ten yeni çıkanlara, türlere ve ruh hâline göre listelere göz at. Bölgesel sıralamaları incele veya ana ekranda son dinlediklerine göre öneriler al.
- **Arşivini taşı.** Yerel ses dosyalarını etiketleri ve kapaklarıyla içe aktar, herkese açık liste veya albüm bağlantısı yapıştır ya da Google Takeout’taki çalma listesi CSV dosyalarını seç. Yerel dosyalar kendi klasörlerinde kalır.
- **Listelerini düzenle.** Şarkıları sürükleyerek listelere ekle, sırala ve özel kapakları kırp. Favorilerine, albümlere, sanatçılara ve dinleme geçmişine Mac arşivinden eriş.

## Oynatıcı

- **Sözleri takip et.** Oynatıcıdaki kapağa tıklayıp çalan parçayı aç. Eşzamanlı sözlerde o anki satır vurgulanır. Bir satıra tıklayarak şarkının o kısmına geçebilirsin. Sözler, bulunduğunda LRCLIB’den gelir.
- **Oynatıcıyı elinin altında tut.** Mini Player’a geç, kuyruğu karıştır veya yinele. Medya tuşları, Denetim Merkezi, Dock menüsü ve Touch Bar ile oynatmayı yönet. Pencereyi gizlediğinde müzik devam eder.
- **Görünümü değiştir.** Açık veya koyu görünümü seç, kendi arka plan resmini kullan ve arayüzü Türkçe ya da İngilizce yap.

### Arşiv, Keşfet ve bölgesel sıralamalar

![macOS üzerinde Void arşivi](docs/screenshots/home.png)

| Keşfet | Bölgesel sıralamalar |
| --- | --- |
| ![Keşfet](docs/screenshots/explore.png) | ![Bölgesel sıralamalar](docs/screenshots/charts.png) |

## Hesap ve oynatma

Listeleri ve beğenileri eşitlemek için **Settings → Google account → Sign in to YouTube Music** yolunu izle. Void arşivi açılışta ve uygulama açıkken 30 dakikada bir yeniler. Bu oturumla liste oluşturabilir, parça sırasını değiştirebilir ve favorilerini eşitleyebilirsin. Hesaptaki bir listeyi kaldırırken onay penceresi, kendi listenin silineceğini veya kaydettiğin listenin arşivinden kaldırılacağını belirtir.

YouTube parçaları resmî gömülü oynatıcıda çalar ve internet bağlantısı gerektirir. Reklamları, bölgesel erişimi ve gömme izinlerini YouTube belirler. Yerel dosyaları AVFoundation oynatır. Arşivin Mac’indeki SQLite veritabanında, oturum çerezlerin WebKit’te saklanır.

## Klavye kısayolları

| Tuşlar | İşlev |
| --- | --- |
| ⌘F | Ara |
| ⌘L | Şarkı, liste veya albüm bağlantısı ekle |
| ⌘O | Yerel ses dosyası ekle |
| ⌘N | Liste oluştur |
| Boşluk | Oynat veya duraklat |
| ⌘→ / ⌘← | Sonraki veya önceki şarkı |
| ⇧⌘M | Mini Player’ı aç |

## Geliştirme

<details>
<summary>Derleme, test ve sürüm hazırlama adımlarını göster</summary>

macOS 14 veya üzeri bir Mac’te Swift 5.9 ya da üstünü içeren Xcode Command Line Tools gerekir.

```sh
git clone https://github.com/mephistoggz/void-music.git
cd void-music
swift build
swift test --no-parallel --disable-xctest -Xswiftc -gnone
./Scripts/release.sh
open dist/Void.app
```

Paketleme betiği Intel ve Apple Silicon için tek uygulama üretir ve `dist/Void.dmg` dosyasını oluşturur. Dil değiştirmeyi paketlenmiş uygulamada deneyebilirsin. Arşiv, oynatma, hesap eşitleme ve arayüz kodları [Swift kaynaklarında](Sources/VoidPlayer) yer alır.

</details>

## Lisans ve katkılar

[MIT](LICENSE) · Mephistoggz tarafından geliştirilen bağımsız proje. Tanıtım videosunda SdiviHall’un “Megasong” adlı eseri kullanıldı (CC0). [OpenGameArt](https://opengameart.org/content/megasong)
