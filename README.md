# SBF Plan

Erzincan Binali Yıldırım Üniversitesi Spor Bilimleri Fakültesi için geliştirilen Windows uygulaması. Spor Yöneticiliği, Antrenörlük Eğitimi ve Beden Eğitimi ve Spor bölümlerinin haftalık dersleri ile tarihli sınavlarını planlar.

Uygulamanın planlama, doğrulama ve veri saklama işlemleri Rust ile yazılmıştır. Tarayıcı arayüzü çalıştırılabilir dosyaya gömülüdür. Yerel sunucu yalnızca aynı bilgisayarda dinler. Ders ve sınav planlama çevrimdışı çalışır.

## Kullanım

[Windows için son sürümü indir](https://github.com/ebucolani24-hub/sbf-plan/releases/latest) · [Derleme ve test sonuçları](https://github.com/ebucolani24-hub/sbf-plan/actions)

Bu özel depoya erişimi olan GitHub hesabıyla oturum açın. Sürüm sayfasında **Windows-x64.zip** ile biten paketi seçin.

Windows paketini bir klasöre çıkarıp `SBF-Plan.exe` dosyasını çalıştırın. İlk açılıştaki 17 ders, görevli isimleri ve sınav tarihleri örnektir. [Kullanım kılavuzu](Kullanim.txt) ve [ders şablonu](templates/Ders-Sablonu.csv) pakete dâhildir.

1. **Örnek veriler** düğmesinden yeni çalışma açın. Salon kapasitelerini teyit edin.
2. Dersleri elle veya UTF-8 CSV ile tanımlayın. Haftalık ders bloklarının ve sınavların süreleri dakikadır.
3. **Takvim ve kurallar** bölümünde günleri, saatleri, sınav tarihlerini, tatilleri ve kişi veya salon kısıtlarını belirleyin.
4. Kesinleşmiş oturumları elle yerleştirip sabitleyin. Her programda **Otomatik planla** ile öneriyi inceleyin. Sonucu onayladıktan sonra yerleşmeyen kayıtları kontrol edin.
5. Bölüm, sınıf, kişi veya salona göre filtrelenmiş CSV çıktısı alın veya tarayıcıdan PDF yazdırın. Her sınav dönemi için ayrı JSON yedeği saklayın.

### Başlangıç salonları

| Salon | Ders | Sınav |
| --- | ---: | ---: |
| E2-Z02 | 84 | 42 |
| E2-Z03 | 56 | 28 |
| E2-Z04 | 48 | 24 |
| E2-Z05 | 56 | 28 |
| E2-Z06 | 48 | 24 |
| E2-Z08 | 48 | 24 |

### Planlama modeli

- Bir satır en fazla bir ders bloğu ve bir sınav üretir. Bir süre 0 girilirse o türde oturum oluşturulmaz. Aynı dersin bağımsız bloklarını ayrı satırlara girin.
- Aynı salon, personel veya bölüm–sınıf–şube grubu, süreler ve gerekli aralıklar çakışıyorsa ikinci kez atanamaz. Boş şube bütün sınıfı kapsar. Sınavdaki görevliler dersin öğretim elemanları ile girilen gözetmenlerin birleşimidir. Yaygın akademik unvanlar ve harf büyüklüğü kişi eşleştirmesinde ayıklanır. Adları tutarlı girin ve aynı adlı farklı kişileri ayırt edin.
- Ders tek salona yerleşir. Sınav birden fazla salona bölünebilir. Salon seçimi önce en az salon sayısını, sonra boş kapasiteyi azaltmayı hedefler. Öğrenci bazında yer dağıtımı ve salon başına gözetmen ataması yapılmaz.
- Sınav tarihleri iki uç dâhil değerlendirilir. Her grubun günlük sınav sayısı sınırlıdır. Varsayılan olarak derslere sınav haftasında ara verilir. Dönem ayarından dersler devam ediyor seçilirse aynı hafta günündeki ders ve sınavlar birbirini de engeller.
- Arama, sabit yerleşimleri tutarak kısıtlı dersleri önce dener. En çok 12 sıralama ve yaklaşık üç saniyelik arama bütçesi kullanır. Tam veya en iyi çözüm garantisi yoktur. Öneri mevcut plandan daha az oturum yerleştirirse mevcut plan korunur. Kayıttan önce tüm oturumlar aynı kurallarla tekrar denetlenir.
- Bir çalışma tek bir haftalık ders programı ve bir tarihli sınav programı içerir. 500 ders, 50 salon, 500 kısıt, program başına 40 farklı başlangıç saati ve 93 güne kadar sınav aralığı desteklenir. Birden fazla gruba kayıtlı öğrenciler, ÇAP ve alttan alınan dersler bireysel olarak eşleştirilmez. Resmî tatiller elle girilir.

## Veri ve yedekleme

Windows kayıt yeri `%LOCALAPPDATA%\SbfPlan` klasörüdür. `program.json` güncel kayıt, `onceki.json` bir önceki kayıt ve `oturum.lockfile` aynı anda ikinci yazıcıyı engelleyen dosyadır. Şema sürümü 1'dir. Yedeklerin geçmiş sürümlerle uyumu yeni sürümlerde doğrulanmalıdır. Geçersiz kayıt diskte değiştirilmez. Gerekirse uygulamayı kapatın, mevcut kayıtları yedekleyin ve doğrulanmış bir yedeğin kopyasını `program.json` adıyla yerleştirin.

Kayıtlar düz metindir. Gerçek öğrenci ve personel verilerini, çalışma dosyalarını veya ekran görüntülerini Git'e eklemeyin. Örnek kayıtların hiçbirinde kurumdan alınmış canlı ders listesi kullanılmaz. Uygulama yalnızca kullanıcı sürüm kontrolünü seçtiğinde GitHub'a istek yapar. Yerel oturum adresini paylaşmayın.

## Derleme ve test

Windows x64, kararlı Rust 1.90 veya üzeri ve uyumlu bir Windows bağlayıcısı gerekir. GitHub derlemeleri Windows MSVC kullanır. Yerel Windows GNU hedefi de kullanılabilir. Test ve paketleme araçları için Node.js 22+ ve Python 3.10+ yeterlidir. Uygulamayı kullanacak bilgisayarlarda bu araçlar gerekmez.

```powershell
cargo fmt --all -- --check
cargo test --locked
cargo build --locked --release
node --test tests/ui.test.cjs tests/server.test.cjs
python scripts/package.py
```

Özel bir Cargo hedef klasörü kullanıyorsanız test öncesinde `SBF_BINARY` ortam değişkenini üretilen exe dosyasının yoluna ayarlayın. Paket ve SHA-256 özeti `dist` altında oluşur.

Gerçek verilerden ayrı bir geliştirme oturumu aşağıdaki komutla açılır.

```powershell
cargo run --locked -- --data-dir .local --no-open
```

Konsoldaki yerel bağlantıyı açın. Kaynak dosyaları değiştirdikten sonra **Veri ve sürüm** bölümünden uygulamayı kapatıp yeniden derleyin. Arayüz için ayrıca bir paket yöneticisi gerekmez.

## GitHub üzerinden sürüm dağıtımı

Proje [ebucolani24-hub/sbf-plan](https://github.com/ebucolani24-hub/sbf-plan) özel deposunda tutulur. Sürüm paketlerine yalnızca depo erişimi bulunan hesaplar ulaşabilir.

1. Depoyu klonlayın ve değişikliklerinizi önce bir geliştirme dalında doğrulayın.
2. `Cargo.toml` paket sürümü, `Cargo.lock` ve değişiklik kayıtlarını güncel tutun. Ana dalda otomatik testlerin ve Windows paketlemesinin başarılı olduğunu doğrulayın.
3. Sürüm hazır olduğunda paket sürümüyle aynı etiketi gönderin. İlk sürüm için komutlar aşağıdadır.

```powershell
git push -u origin main
git tag -a v0.1.0 -m "SBF Plan 0.1.0"
git push origin v0.1.0
```

[Windows iş akışı](.github/workflows/windows.yml) birleştirme isteklerinde ve ana dalda derleme ile testleri çalıştırır. Yalnızca eşleşen bir sürüm etiketi gönderildiğinde GitHub Releases üzerinde ZIP ve SHA-256 dosyası yayımlar. GitHub Actions'ın yayın adımına depo içeriği yazma izni gerekir. Üretilmiş bir etiketi tekrar kullanmak yerine her dağıtımda sürümü artırın.

GitHub Actions derlemesinde `SBF_REPOSITORY` otomatik olarak `kullanıcı/depo` değerini alır. İlk yerel pakette kullanıcı bu alanı **Veri ve sürüm → Güncellemeleri denetle** üzerinden girebilir. Kararlı sürümler numara ile karşılaştırılır. Özel depolarda kullanıcı, yetkili tarayıcı oturumunda sürüm sayfasına gider. Uygulama belirteç istemez. İndirme ve kurulum kullanıcının denetimindedir. Windows paketleri bu sürümde kod imzalı değildir.

### Kaynak düzeni

| Dizin veya dosya | İçerik |
| --- | --- |
| `src/model.rs` | Veri şeması ve alan denetimleri |
| `src/planner.rs` | Yerleşim, çakışma, kapasite ve öneri motoru |
| `src/storage.rs` | Kayıt sürümü, dosya kilidi ve yedekleme |
| `src/main.rs`, `src/platform.rs` | Yerel sunucu, tarayıcı başlatma ve Windows desteği |
| `src/sample.rs` | Düzenlenebilir ilk ayarlar ve örnek çalışma |
| `ui/` | Gömülü Türkçe arayüz ve dosya işlemleri |
| `tests/` | Planlama, arayüz yardımcıları ve çalıştırılabilir dosya testleri |
| `scripts/package.py` | Windows paketi, bağımlılık lisansları ve SHA-256 |
