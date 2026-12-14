# Void Music 1.7.0

Windows x64 ile macOS Intel ve Apple Silicon için ortak Electron ve React uygulaması. [Mobil Void](https://github.com/mephistoggz/void-mobile) ile aynı hesap modelini izler. Masaüstü düzeninde [Shakuro'nun çalışması](https://dribbble.com/shots/22791298-Music-Streaming-Website) referans alındı.

## Kurulum ve ilk açılış

- Mac'te DMG içindeki Void Music uygulamasını Uygulamalar klasörüne sürükle. Windows'ta Setup.exe dosyasını çalıştır. Mac sürümü geçici imzalıdır ve Apple noter onayı yoktur. Windows kurulumunun yayıncı sertifikası yoktur.
- YouTube Music girişi sağ üsttedir. Google oturumu Void içindeki yalıtılmış alanda açılır. Void için ayrı bir Google OAuth projesi kurman gerekmez. Sağ üstteki profil resminden profili görüntüleyebilir, eşitleyebilir, kanal seçebilir veya çıkış yapabilirsin. Kanal seç, bağlı Google hesabındaki YouTube kanallarını açar. Seçimden sonra gerekirse Seçilen kanalla devam et düğmesine bas. Başka bir Google hesabı için önce oturumu kapat. Giriş sayfası yanıt vermiyorsa Oturumu kontrol et düğmesine bas.
- Üst alanda yazmaya başladığında arama çalışır. Şarkılar, Sanatçılar veya Çalma listeleri'ni seç. Bir sonuç açtığında arşiv ve oynatıcı aynı pencerede kalır. Kısayollar için Ctrl veya Mac'te ⌘ ile F aramayı, N yeni listeyi, Shift + M mini oynatıcıyı açar. Boşluk çalar veya duraklatır.
- Hesap işlemlerinde YouTube Music'in web istemcisi kullanılır. Hizmetin arayüzü veya hesap izinleri değişirse bazı işlemler geçici olarak çalışmayabilir. Void ayrı bir YouTube Music penceresi açmaz. Reklam adreslerini filtreler, algıladığı oynatıcı reklamlarını sessize alıp atlamayı dener.

## Çalma listesi kapakları

Listeye sağ tıkla, **Kapağı değiştir** seçeneğini aç ve PNG, JPEG veya WebP fotoğrafını kırp. Kapak yalnızca bu cihazda görünür. Liste adı ve içeriği YouTube Music hesabına kaydedilir.

## Oynatma ve arşiv

- Ayarlar → Ekolayzer düğmesinden ses ayarlarına ulaşabilirsin. Sıfırla ile tüm bantlar sıfırlanır ve ses filtrelerden geçmez. Çevrimiçi ve çevrimdışı oynatıcılar aynı frekansları kullanır.
- Uygulamayı tekrar açtığında en son şarkı duraklatılmış olarak gelir. Çal ile kayıtlı konumdan devam edebilirsin. Son şarkı, sırası ve konumu bu cihazda saklanır. Google hesabından çıkışta etkin kanalın çevrimiçi oynatma konumu temizlenir.
- Listeleri sürükleyerek taşıyabilirsin. Sağ tık menüsünden sırayı değiştirebilir, bir kapağı kırpabilir, cihazdaki şarkıları süzebilir ve kaldırma seçeneklerine ulaşabilirsin. Sıra, aynı cihazdaki kenar çubuğunda, Listelerim ve Arşiv’de ortak kullanılır. Dinleme sırasına göre dizilen öneriler ve geçmiş kendi sıralarını korur.
- Arşiv'de metinle ara, kapak veya satır görünümüne geç. Keşfet'te ruh haline göre liste, yeni albüm ve bölge seçimi var. Görseller katalogdan gelir. Öne çıkan kartının düzeni korunur.

## Arşiv ve hesap

- Listelerim, Sanatçılar, Albümler ve Şarkılar hesaptan okunur. Oturum açıldığında, belirli aralıklarla ve pencereye dönüldüğünde eşitlenir. Dışarıdan yapılan bir değişikliği hemen almak için profil menüsünden Eşitle'yi seç. Listeye geri dönüldüğünde kısa süreli bellek önbelleği kullanılır.
- Yeni liste, YouTube Music'te gizli bir liste oluşturur. Bilgisayardan müzik ekleme ve bağımsız yerel listeler kaldırıldı. Önceki sürümün kullanıcı dosyaları silinmez.
- Şarkının yanındaki artı listeye ekler. Sahibi olduğun listede şarkıları sürükleyip sıralayabilir, çıkarabilir ve listeyi düzenleyebilirsin. Listeyi sil komutu onaydan sonra YouTube Music'teki özgün listeyi kalıcı olarak siler. Başka birinin listesini arşivden kaldırmak sadece hesabındaki kaydı kaldırır. Sahiplik doğrulanamazsa silme seçeneği gösterilmez.
- Spotify'dan aktar ile herkese açık bir listenin bağlantısını yapıştırabilir veya CSV seçebilirsin. Bağlantı önizlemesi en fazla 100 parçadır. Özel listeler için isteğe bağlı Spotify geliştirici istemci kimliği ve http://127.0.0.1:43821/callback gerekir. Şarkıları eşleştir, sonuçları incele ve aktar. İşlem doğrudan YouTube Music'te liste oluşturur. Hatalı eşleşmeleri düzeltebilir veya atlayabilirsin.
- İndirme simgesi parçayı veya listeyi uygulamanın özel dizinine kaydeder. Hesap aboneliği kontrol edilmez. Yalnızca indirme hakkın olan içerikleri indir. Herkese açık ses biçimi olmayan, bölgesel olarak kısıtlanan veya korumalı içerikler indirilemeyebilir. İndirilenler'den internetsiz çalabilir veya cihazdaki kopyayı kaldırabilirsin. İndirmeler cihazda kalır, hesap değişince silinmez. Bir liste indirmesi o andaki içeriği saklar. Liste değiştiğinde yeniden indir. Çevrimdışı dinlemeler cihazın istatistiklerine katılır, YouTube geçmişine sonradan yüklenmez.

- Arşiv → İndirilenler bölümünde son işlemin durumunu görebilirsin. Sırada, İndiriliyor, İndirildi ve İndirilemedi filtreleri ilgili şarkıları listeler. Durdur, sırada bekleyenleri durdurur. Sağ tık menüsündeki İndirilenler satırı yalnız cihazda bulunan kopyaları gösterir.

## Kişiselleştirme

- Senin için, dinleme geçmişini, beğenileri ve listelerden alınan örnekleri değerlendirir. Favori sanatçılar için beğenme şartı yoktur. Yeni çıkanlar, eşleşme varsa hesapta dinlenen sanatçılara göre sıralanır. Henüz yeterli veri yoksa genel katalog görünür.
- Dinleme özeti, bu cihazda ölçülen sürelerden hazırlanır. Dönem seçip Özetini izle'ye bas. İlk dinlediğin şarkı, süre, sanatçı kartları, en çok dinlediğin şarkılar, saat grafiği ve paylaşım kartı bulunur. Tek bir doğru yanıt varsa şarkı ve saat soruları çıkar. Ok tuşları ile gez, boşlukla duraklat. Otomatik ilerlemeyi durdurabilir, ileri veya geri gidebilirsin.
- Ayarlar altında Adaptif ve Normal temalar, ekolayzer ve uyku zamanlayıcısı vardır. Akıllı geçiş açıksa sıradaki parça hazır olduğunda iki parça kademeli olarak karışır. Ağ gecikirse normal geçiş yapılır. İndirilenlerde ses dengeleme ve tempo analizi de kullanılabilir.
- Söz araması varsayılan olarak açıktır ve şarkı ile sanatçı adını LRCLIB'e gönderir. Ayarlar'dan kapatabilirsin. Sağdaki sözleri büyütmek için tıkla. Zamanlı satıra basmak ilgili konuma gider. Hedef dil seçince Void kaynak dili algılar. Gerekirse elle değiştir. Eksik paketler için indirme boyutu gösterilir. Onaylarsan Mozilla dil paketleri indirilir ve SHA-256 özeti doğrulanır. Çeviri Bergamot ile cihazda çalışır. İngilizce içermeyen dil çiftlerinde İngilizce ara dil olarak kullanılır. Çeviri için servis kotası yoktur. Şarkı sözlerine ilk kez ulaşmak ve eksik dil paketlerini edinmek için internet gerekir. Sözler ve zaman bilgisi her kayıtta bulunmayabilir. Çeviri otomatik olduğundan deyimlerde ve mecazlarda yanılabilir.

## Geliştirme

Node 24, pnpm 11.25 ve package.json içindeki sabitlenmiş Electron sürümünü kullan. tools altındaki yt-dlp yardımcıları ilgili sistemin paketine eklenir. Kaynak ve sürüm bağlantıları NOTICE dosyasındadır. Sürüm 2026.12.12 için indirilen dosyaların SHA-256 değerleri aşağıdadır.

- yt-dlp.exe  4ecf269cf8d492df9a1e5c8b52658a2b531bb18cb7739045229707fa3d8c76b6
- yt-dlp_macos  1f5896e8d8f6a29c97ce1b9831923284cbe852d086a52b9d7286065e5bbed619

~~~sh
pnpm install --frozen-lockfile
pnpm tools
pnpm build
pnpm test
node tests/cloud-smoke.mjs
node tests/login.mjs
node tests/design.mjs
node tests/local-translation.mjs
node_modules/.bin/electron tests/equalizer.cjs
node tests/personalization.mjs
pnpm start
pnpm pack:mac
pnpm pack:win
~~~

Canlı testler geçici bir profil ve internet kullanır. tests/music-live.mjs tek pencereyi ve Google giriş alanını, tests/browse-live.mjs albüm açılışını, tests/smoke.mjs aramayı ve çeviriyi, tests/offline.mjs örnek indirmeyi ve ağ kapalıyken oynatmayı sınar. Hesap yazma testleri yapay verilerle çalışır.
