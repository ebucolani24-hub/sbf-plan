# EBYU Ders Programı ve Sınav Tarih

Erzincan Binali Yıldırım Üniversitesi Spor Bilimleri Fakültesi için Windows masaüstü uygulaması. Spor Yöneticiliği, Antrenörlük Eğitimi ve Beden Eğitimi ve Spor bölümlerinin haftalık dersleri ile tarihli sınavlarını aynı salon ve personel takviminde planlar.

[Windows sürümünü indir](https://github.com/ebucolani24-hub/sbf-plan/releases/latest) · [Kullanım kılavuzu](Kullanim.txt) · [Ders kaynakları](data/README.md) · [Değişiklikler](CHANGELOG.md) · [Test ve derleme sonuçları](https://github.com/ebucolani24-hub/sbf-plan/actions)

## İlk açılış

Windows 10 veya 11 x64 üzerinde son sürümdeki **Windows-x64.zip** paketini yazılabilir bir klasöre çıkarın. **SBF-Plan.exe** dosyasını açın. GitHub hesabı gerekmez. Windows penceresi Microsoft Edge WebView2 Runtime ve .NET Framework 4.8 kullanır. [Microsoft WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) yüklü olmalıdır.

0.1.0 sürümünden geçişte önce eski uygulamadan JSON yedeği alın. **Veri ve sürüm → Uygulamayı kapat** seçeneğiyle eski uygulamayı kapatıp yeni paketi açın. Aynı Windows hesabındaki önceki dosya korunur ve yeni veri biçimiyle okunur.

## Planlama

1. **Programlar ve sınıflar** bölümünde isim, eğitim yılı, yarıyıl ve sınıf tanımlayın. Aynı salonları kullanan bölümleri birlikte denetlemek için aynı programa ekleyin. Ayrı programlar bağımsız planlardır.
2. **Ders bilgi paketi** üzerinden bölüm, yarıyıl ve sınıfı seçin. Zorunlu dersleri topluca, açılan seçmelileri ayrı ayrı ekleyin. Dersleri elle veya [CSV şablonuyla](templates/Ders-Sablonu.csv) da girebilirsiniz.
3. **Dersler** bölümünde öğretim elemanını, mevcudu, ders ve sınav sürelerini tamamlayın. Bağlantılı dersler için aynı gün veya farklı gün koşulu koyabilir, günleri kapatabilirsiniz. **Varsayılan ders programı** kayıtları bölüm ve yarıyıla göre tekrar kullanılabilir.
4. **Salonlar** ve **Takvim ve kurallar** bölümlerindeki kapasiteleri, saatleri, sınav tarihlerini, tatilleri ve görevli kısıtlarını kontrol edin. Dersler sınav günlerinde de sürüyorsa dönem ayarındaki seçeneği işaretleyin.
5. Önce elle yerleştirdiğiniz oturumları sabitleyin. **Otomatik planla** ile öneriyi inceleyin ve onaylayın. Yerleşmeyen dersleri ayrıca kontrol edin. CSV veya yazdırma menüsüyle çıktı alın.

Her ders tek salona, sınav gerekirse birden fazla salona yerleşir. Kural denetimi bölüm, sınıf, şube, görevli, salon, kapasite, ara süresi ve günlük sınav sınırını kapsar. Şubesi boş bir ders aynı sınıftaki tüm şubeleri kapsar. Öğrencilerin bireysel ders kayıtları izlenmez. Öneri motoru sınırlı sürede farklı sıralamaları dener. Bir dersin yerleşmemesi mümkün olan tüm çözümlerin tükendiği anlamına gelmez.

| Başlangıç salonu | Ders kapasitesi | Sınav kapasitesi |
| --- | ---: | ---: |
| E2-Z02 | 84 | 42 |
| E2-Z03 ve E2-Z05 | 56 | 28 |
| E2-Z04, E2-Z06 ve E2-Z08 | 48 | 24 |

## Yerel kayıtlar ve güncellemeler

Planlama, kural denetimi ve kayıt işlemleri Rust ile gerçekleştirilir. Windows penceresinin ve HTML arayüzünün dosyaları aynı çalıştırılabilir dosyaya gömülüdür. Rust hizmeti yalnızca bu bilgisayarda rastgele bir yerel bağlantı noktasını dinler ve her oturum için ayrı bir anahtar oluşturur. Pencere kapanınca hizmet sonlanır.

Kayıt klasörü `%LOCALAPPDATA%\SbfPlan` içindedir. `program.json` tüm programları, `onceki.json` bir önceki kaydı tutar. JSON yedeğini geri yükleme işlemi tüm programları etkiler. Kişisel verileri veya yedekleri herkese açık GitHub deposuna yüklemeyin.

**Güncelleme kontrolü** açılışta, uygulama açıkken dört saatte bir ve istek üzerine [kararlı sürümü](https://github.com/ebucolani24-hub/sbf-plan/releases/latest) denetler. Uygulama verileri aktarılmaz. Kullanıcı onayı sonrasında Windows paketi indirilir ve GitHub sürüm bilgisindeki SHA-256 özetiyle karşılaştırılır. Doğrulanmış paket içinden yalnızca uygulama dosyası alınır. Önceki kayıtların yedeği ve eski çalıştırılabilir dosyanın .bak kopyası saklanır. Güncellenen program başlatılamazsa eski dosyaya dönülmeye çalışılır. Windows paketleri kod imzalı değildir.

## Geliştirme

Windows x64, Rust stable (en az 1.90), Python 3.10+, Node.js 20+, .NET Framework 4.8 ve WebView2 Runtime gerekir. İlk derleme Microsoft WebView2 SDK paketini NuGet üzerinden indirir ve sabit SHA-256 özetini doğrular. Çevrimdışı derleme için WEBVIEW2_NUPKG değişkeni önceden indirilen SDK dosyasına ayarlanabilir. SBF_PYTHON Python yürütülebilir dosyasını seçer.

```powershell
cargo fmt --all -- --check
cargo test --locked
cargo build --release --locked
node --test tests/ui.test.cjs tests/server.test.cjs
python scripts/test-update.py
python scripts/package.py
```

`cargo run --locked -- --data-dir .local` ayrı test verileriyle çalışır. Bu kipte gerçek kurulum kapalıdır. `--no-open` yalnızca yerel hizmet testlerinde kullanılır. Özel derleme klasörlerinde SBF_BINARY değerini test edilecek dosyaya yönlendirin.

## Yeni sürüm yayımlama

1. Cargo.toml içindeki sürüm numarasını artırın, Cargo.lock dosyasını güncelleyin ve CHANGELOG.md başına yeni sürüm notlarını ekleyin.
2. Değişiklikleri ana dala gönderin ve Windows testlerinin geçtiğini doğrulayın.
3. Aynı sürümü yeni bir etiketle gönderin. Örneğin bir sonraki düzeltme sürümünde aşağıdaki komutlar kullanılabilir.

```powershell
git tag -a v0.2.1 -m "EBYU 0.2.1"
git push origin v0.2.1
```

[Windows iş akışı](.github/workflows/windows.yml) testleri yürütür, ZIP ve SHA-256 dosyalarını üretir. Etiket ve paket sürümü eşleştiğinde GitHub Releases üzerinde yayımlar. Son aşamada masaüstü güncelleyicisinin kendi kodu yayımlanan paketi tekrar indirir ve doğrular. Üretilmiş etiketleri yeni dağıtımlar için tekrar kullanmayın.
