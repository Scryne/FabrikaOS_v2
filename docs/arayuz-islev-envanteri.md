# Arayüz işlev envanteri

Bu belge arayüzü yeniden yazacak kişi içindir: burada adı geçen her işlev yeni arayüzde de bulunmalıdır.
Görünüm (renk, yerleşim, yazı tipi) kapsam dışıdır; onun kaynağı `DESIGN.md`'dir. Her ekranın altında
dosya yolu ve bağlı API uçları yazar. API yolları `/api/v1` ön ekini içermez.

**Nasıl üretildi:** ortak davranış bölümü elle yazıldı; roller, menü, bildirimler ve ekran bölümleri
2027-01-01'de kaynak koddan (TypeScript sözdizimi ağacı, izin kataloğu) çıkarıldı. Blok alıntılar dosyanın
kendi açıklamasıdır; içlerindeki görünüm tarifleri bağlayıcı değildir. Çelişkide kod geçerlidir.

**İşaretler:** ↕ sunucuda sıralanan sütun · ⧩ sütun içi süzgeç · `[kapalı: …]` düğmenin kapalı olma koşulu ·
`(A · B · C)` duruma göre seçilen metinler · `{ad}` çalışma anında dolan değer.

## Üç ayrı yüzey

| Yüzey | Kabuk | Oturum | Not |
|---|---|---|---|
| Fabrika uygulaması | Yan menü + üst bar | `/giris`, `X-Tenant` başlığı | Rotaların çoğu |
| Platform yönetimi (`/platform…`) | Ayrı kabuk | `/platform/giris`, **ayrı** jeton ve depo anahtarı | Fabrika oturumuyla karışmaz |
| Kabuksuz ekranlar | Yok | `/kiosk`, `/dis` fabrika oturumu ister; `/`, `/giris`, `/sso/donus` istemez | Kiosk salt okunurdur: hiçbir düğme yoktur |

Geliştirme derlemesinde (`import.meta.env.DEV`) `/onizleme` ve `/onizleme/primitifler` de vardır: sunucu
olmadan sahte oturumla pano ve bileşen vitrini. Üretim derlemesine girmez.

## Oturum ve erişim

- **Tenant** alt alan adından (`alfa.localhost`, `alfa.fabrikaos.com`), yoksa giriş ekranındaki "Firma kodu"
  alanından çözülür ve saklanır (`fabrikaos.tenant`). `www` ve `app` tenant sayılmaz.
- **Giriş:** e-posta + parola → gerekirse 2FA kodu (TOTP ya da kurtarma kodu) → gerekirse zorunlu 2FA kurulumu
  (QR, sır, kurtarma kodları bir kez gösterilir). SSO düğmesi yalnız tenant'ta açıksa görünür; firma kodu
  yazılırken 400 ms bekleyip sorulur. SSO da 2FA adımına düşebilir.
- **Hedefe dönüş:** oturumsuz açılan bağlantı girişten sonra açılır (SSO dahil, aynı sekmede).
- **Jetonlar:** access bellekte, refresh `localStorage`'da. 401'de bir kez sessiz yenileme yapılır; sekmeler
  arasında sıraya girer. Yenileme reddedilirse "Oturumunuz sona erdi" mesajıyla `/giris`.
- **Kullanıcı değişince** bütün sorgu önbelleği silinir.
- **Sunucuya ulaşılamadı ekranı:** saklı oturum varken açılışta sunucu yanıt vermezse girişe atılmaz, "Tekrar
  dene" gösterilir.
- **Kapılar:** rota izni yoksa yetkisiz sayfası; modül kapalıysa modülü tanıtan "modül kapalı" sayfası. İzin
  verilmeyen menü öğesi, düğme ve panel hiç çizilmez. `/webhooklar` için `entegrasyon` modülü **ya da**
  `webhook-onizleme` özelliği yeter.
- Yalnız `dis:erisim` izni olan kullanıcı `/pano`'dan `/dis`'e yönlenir.
- **Davet:** yönetici kullanıcıyı parolasız oluşturur; tek kullanımlık parola bağlantısı ekranda gösterilir ve
  SMTP tanımlıysa e-postayla da gider. Kişi parolasını `/parola-belirle` ekranında kendisi belirler.
- **Parola sıfırlama:** `/parola-unuttum` SMTP ve `ARAYUZ_ADRESI` tanımlıysa bağlantı gönderir, değilse yöneticiye
  yönlendirir. Yönetici kullanıcı ekranından yeni bağlantı üretebilir.

## Kabuk

- **Üst bar:** komut paleti düğmesi, tarih · saat, canlı bağlantı göstergesi ("Canlı" / "Bağlanıyor…"),
  dil seçici, tema düğmesi (açık/koyu, seçim hatırlanır), bildirim zili.
- **Yan menü:** izne ve modüle göre süzülür; seçili öğe görünür alana kaydırılır; `/karakteristikler/…`
  Kontrol planları, `/vardiyalar` Vardiya & duruş öğesini seçili gösterir. Altta kullanıcı menüsü (ad, ilk rol, Çıkış). Dar ekranda çekmecedir.
- **Sekme başlığı** etkin ekranın adını taşır ("Makineler · FabrikaOS").
- **Bildirim zili:** okunmamış sayısı, son bildirimler, "tümünü okundu say", tercihlere git. Satıra tıklamak
  okundu işaretler ve ilgili kayda gider (`?kayit=<id>` ile çekmece açılır). 60 sn'de bir ve canlı olayla tazelenir.
- **Veri durum şeridi:** ekrandaki sorgulardan biri okunamadıysa üstte uyarı ve "Tekrar dene" (oturum sona
  erdiyse yalnız uyarı). Fabrika kabuğunda ve platformda vardır; kiosk aynı bilgiyi rozetinde yazar.

## Klavye

| Tuş | Yer | İş |
|---|---|---|
| `Ctrl+K` / `⌘K` | Her yer, form alanı dahil | Komut paletini açar |
| `↑` `↓` `Enter` `Esc` | Komut paleti | Gez, git, kapat. İki harften sonra kayıtlarda da arar (`GET /ara`) |
| `Sekme`, `Enter` | Tıklanabilir tablo satırı | Ayrıntıyı açar; satır içi düğmede basılan Enter satırı açmaz |
| `Enter`, `Boşluk` | Kart (kanban), ikiz düzenleyicide makine ekle/kaldır | Tıklamayla aynı |

## Dil ve biçim

Türkçe ve İngilizce (`frontend/src/i18n/tr.json`, `en.json`; anahtar kümeleri aynıdır). Seçim
`localStorage`'da kalır, varsayılan Türkçe; tablo, takvim ve boş durum metinleri de dile uyar. Sayı, tarih ve para
biçimi de dile uyar; tarih seçicilerde giriş biçimi gün.ay.yıldır. Günler fabrikanın saat dilimine göredir (`IS_SAAT_DILIMI`,
varsayılan Europe/Istanbul).

## Her ekranda geçerli durumlar

| Durum | Davranış |
|---|---|
| Yükleniyor | Tabloda dönen gösterge, KPI ve detayda iskelet; rota parçası yüklenirken sayfa göstergesi |
| Boş | Ekrana özel açıklama; varsa ilk kaydı oluşturma düğmesi |
| **Okunamadı** | Boş ya da 0 gösterilmez: tablo "Veri okunamadı", KPI "—", çekmecede hata ve "Tekrar dene" |
| Kısmi | Okunan paneller çalışır, okunamayan panel kendi yerinde söyler, şerit üstte uyarır |
| Çevrimdışı | Form açık ve dolu kalır, "Sunucuya ulaşılamadı" mesajı çıkar. Çevrimdışı kuyruk **yoktur** |
| Tekrar gönderim | Stok hareketi, transfer, üretim girişi ve ödeme `Idempotency-Key` ile gider; aynı içerik başarıya kadar aynı anahtarı taşır, ikinci kayıt açılmaz |
| Yazma hatası | Sunucunun Türkçe mesajı bildirim olarak çıkar, form kapanmaz |

- **Sunucu tabloları:** arama (gecikmeli), sıralama, süzgeç, sayfa boyu 10/20/50/100, toplam kayıt sayısı.
  Süzgeç değişince ilk sayfaya döner.
- **Dışa aktar menüsü** (olan tablolarda): ekrandaki süzgeçle **bütün** kayıtlar, CSV ya da Excel; yarıda
  kalırsa eksik dosya vermez, hata gösterir.
- **Derin bağlantı:** çekmeceli listeler `?kayit=<id>` ile açılır; aynı ekranda parametre değişince de izler.
- **Seçim listeleri ve panolar** bütün kayıtları okur (100'erlik sayfalarla).

## Canlı güncelleme

`WS /api/v1/ws/olaylar` yalnız sinyal taşır, ilgili sorgular yeniden okunur
(`frontend/src/modules/ortak/olayIsle.ts`): üretim, makine durumu, ikiz yerleşimi, iş emri, stok, satınalma,
kalite, SPC ihlali, kalibrasyon, enerji, İSG, izin, firma, sözleşme, talep, belge, duyuru, model eğitimi,
anomali, rapor hazır, bildirim, SLA aşımı. Kopunca artan aralıkla yeniden bağlanır ve bütün veriyi tazeler.
Ayrıca yoklama: bildirim, onay kutusu, üretim planı 60 sn; platform sağlığı ve kiosk 30 sn; süren rapor, ihraç ve
model eğitimi bitene kadar.

## Ortam değişkeniyle açılan kollar

| Değişken | Etkisi |
|---|---|
| `VITE_API_URL` | API adresi; boş = aynı alan adı (üretim imajı). WS adresi de buradan türer |
| `import.meta.env.DEV` | `/onizleme` rotaları |
| `SMTP_HOST` … | E-posta bildirimi; boşsa kanal kapalı, tercih ekranı yine çalışır |
| `ARAYUZ_ADRESI` | Parola bağlantısı e-postasındaki adres; boşsa "parolamı unuttum" e-postası gitmez |
| `WEBHOOK_OZEL_AG` | Özel ağdaki webhook alıcılarına izin |
| `IS_SAAT_DILIMI` | Gün, vardiya ve rapor sınırları |
| `RATE_LIMIT_ISTEK`, `RATE_LIMIT_PENCERE_SN` | 429 yanıtı; arayüz sunucu mesajını gösterir |
| `ACCESS_TOKEN_DAKIKA`, `REFRESH_TOKEN_GUN` | Oturum süresi |
| Tenant güvenlik ayarı (platformdan) | Parola kuralı, zorunlu 2FA, IP izin listesi, SSO |


## Roller ve izinler

Roller tenant içinde düzenlenebilir; aşağıdakiler tohumlanan varsayılanlardır. Arayüz rol adına değil **izin koduna** bakar.

| Rol | İzinler |
|---|---|
| `admin` | hepsi (rol yönetimi, kullanıcı silme dahil) |
| `izleyici` | `abonelik:oku`, `ai:oku`, `analitik:oku`, `bakim:oku`, `crm:oku`, `duyuru:oku`, `dys:oku`, `enerji:oku`, `entegrasyon:oku`, `esg:oku`, `finans:oku`, `ik:oku`, `isemri:oku`, `isg:oku`, `kalite:oku`, `kullanici:oku`, `planlama:oku`, `rapor:oku`, `rol:oku`, `saha:oku`, `satinalma:oku`, `satis:oku`, `sozlesme:oku`, `stok:oku`, `talep:oku`, `uretim:oku` |
| `saha-cihaz` | `edge` |
| `depo` | `satinalma:oku`, `satinalma:yaz`, `stok:oku`, `stok:yaz` |
| `satinalma-onaylayan` | `satinalma:oku`, `satinalma:onay` |
| `kalite` | `kalite:oku`, `kalite:yaz` |
| `enerji` | `enerji:oku`, `enerji:yaz` |
| `isg` | `isg:oku`, `isg:yaz` |
| `ik` | `ik:oku`, `ik:yaz` |
| `ik-onaylayan` | `ik:oku`, `ik:onay` |
| `crm` | `crm:oku`, `crm:yaz`, `sozlesme:oku`, `sozlesme:yaz`, `talep:oku`, `talep:yaz` |
| `dokuman` | `dys:oku`, `dys:yaz` |
| `duyuru` | `duyuru:oku`, `duyuru:yaz` |
| `ai` | `ai:egit`, `ai:oku` |
| `analist` | `analitik:oku`, `rapor:oku`, `rapor:yaz` |
| `kiosk` | `uretim:oku` |
| `entegrasyon` | `entegrasyon:oku`, `entegrasyon:yaz` |
| `dis-panel` | `dis:erisim` |
| `uyum` | `denetim:oku`, `kvkk:yonet` |
| `finans` | `crm:oku`, `finans:oku`, `finans:yaz` |
| `finans-onaylayan` | `crm:oku`, `finans:oku`, `finans:onay`, `finans:yaz` |
| `planlamaci` | `isemri:oku`, `planlama:oku`, `planlama:yaz`, `uretim:oku` |
| `satis` | `crm:oku`, `satis:oku`, `satis:yaz`, `stok:oku`, `uretim:oku` |
| `esg` | `enerji:oku`, `esg:oku`, `esg:yaz`, `rapor:oku`, `rapor:yaz`, `uretim:oku` |
| `satis-onaylayan` | `crm:oku`, `satis:oku`, `satis:onay`, `satis:yaz`, `stok:oku`, `uretim:oku` |

## Planlar ve modüller

Platform yöneticisi modül ve özellikleri tenant bazında plandan bağımsız açıp kapatabilir.

| Plan | Koltuk | Modüller | Özellik bayrakları |
|---|---|---|---|
| Deneme (`deneme`) | 5 | hepsi | mobil-api, webhook-onizleme |
| Temel (`temel`) | 10 | bakim, isemri, stok, uretim | — |
| Profesyonel (`profesyonel`) | 50 | bakim, crm, duyuru, dys, enerji, ik, isemri, isg, kalite, saha, sozlesme, stok, talep, uretim | — |
| Kurumsal (`kurumsal`) | sınırsız | hepsi | mobil-api, webhook-onizleme |

## Yan menü (sırasıyla)

| Bölüm | Öğe | Rota | İzin | Modül |
|---|---|---|---|---|
| Genel | Pano | `/pano` | — | — |
| Genel | Onaylarım | `/onaylarim` | — | — |
| Üretim | Makineler | `/makineler` | uretim:oku | uretim |
| Üretim | Üretim verileri | `/uretim-verileri` | uretim:oku | uretim |
| Üretim | İş emirleri | `/is-emirleri` | isemri:oku | isemri |
| Üretim | Üretim planı | `/uretim-plani` | planlama:oku | planlama |
| Üretim | Ürünler & Reçete | `/urunler` | uretim:oku | uretim |
| Üretim | Vardiya & Duruş | `/durus-kayitlari` | uretim:oku | uretim |
| Üretim | İzlenebilirlik | `/izlenebilirlik` | uretim:oku | uretim |
| Üretim | Dijital ikiz | `/ikiz` | uretim:oku | uretim |
| Üretim | Saha cihazları | `/saha/cihazlar` | saha:oku | saha |
| Üretim | Bakım | `/bakim-planlari` | bakim:oku | bakim |
| Stok & Satınalma | Malzemeler | `/malzemeler` | stok:oku | stok |
| Stok & Satınalma | Kritik stok | `/stok/kritik` | stok:oku | stok |
| Stok & Satınalma | Depolar | `/depolar` | stok:oku | stok |
| Stok & Satınalma | Sayımlar | `/sayimlar` | stok:oku | stok |
| Stok & Satınalma | Satınalma talepleri | `/satinalma-talepleri` | satinalma:oku | stok |
| Stok & Satınalma | Satınalma siparişleri | `/satinalma-siparisleri` | satinalma:oku | stok |
| Kalite & Enerji | Kalite kontrol | `/kalite-kontrolleri` | kalite:oku | kalite |
| Kalite & Enerji | Kontrol planları | `/kontrol-planlari` | kalite:oku | kalite |
| Kalite & Enerji | Ölçüm cihazları | `/olcum-cihazlari` | kalite:oku | kalite |
| Kalite & Enerji | Uygunsuzluklar | `/uygunsuzluklar` | kalite:oku | kalite |
| Kalite & Enerji | Enerji | `/enerji-tuketimleri` | enerji:oku | enerji |
| Kalite & Enerji | Sürdürülebilirlik (ESG) | `/esg` | esg:oku | esg |
| İSG & İK | İş kazaları | `/is-kazalari` | isg:oku | isg |
| İSG & İK | Risk değerlendirme | `/risk-degerlendirmeleri` | isg:oku | isg |
| İSG & İK | Eğitim & KKD | `/isg/egitimler` | isg:oku | isg |
| İSG & İK | Tatbikatlar | `/isg/tatbikatlar` | isg:oku | isg |
| İSG & İK | Personel | `/personeller` | ik:oku | ik |
| İSG & İK | Org şeması | `/ik/org-semasi` | ik:oku | ik |
| İSG & İK | İzin talepleri | `/izin-talepleri` | ik:oku | ik |
| Ticari | Ticari pano | `/ticari` | crm:oku | crm |
| Ticari | Firmalar | `/firmalar` | crm:oku | crm |
| Ticari | Sözleşmeler | `/sozlesmeler` | sozlesme:oku | sozlesme |
| Ticari | Talepler | `/talepler` | talep:oku | talep |
| Ticari | Satış siparişleri | `/satis-siparisleri` | satis:oku | satis |
| Doküman & Duyuru | Belgeler | `/belgeler` | dys:oku | dys |
| Doküman & Duyuru | Duyurular | `/duyurular` | duyuru:oku | duyuru |
| Zekâ | AI Tahminleri | `/tahminler` | ai:oku | ai |
| Zekâ | Analitik | `/analitik` | analitik:oku | analitik |
| Finans | Finans özeti | `/finans` | finans:oku | finans |
| Finans | Faturalar | `/faturalar` | finans:oku | finans |
| Finans | Cari hesaplar | `/cari-hesaplar` | finans:oku | finans |
| Finans | Tahsilat & ödeme | `/odemeler` | finans:oku | finans |
| Zekâ | Raporlar | `/raporlar` | rapor:oku | rapor |
| Yönetim | Kullanıcılar | `/kullanicilar` | kullanici:oku | — |
| Yönetim | Abonelik & Modüller | `/abonelik` | abonelik:oku | — |
| Yönetim | Bildirim tercihleri | `/bildirim-tercihleri` | — | — |
| Yönetim | Güvenlik | `/guvenlik` | — | — |
| Yönetim | Denetim Kayıtları | `/denetim-kayitlari` | denetim:oku | — |
| Yönetim | KVKK | `/kvkk` | kvkk:yonet | — |
| Yönetim | Veri içe aktarma | `/ice-aktarma` | herhangi biri: crm:yaz, uretim:yaz, stok:yaz, ik:yaz | herhangi biri: crm, uretim, stok, ik |
| Yönetim | Webhooklar & API | `/webhooklar` | entegrasyon:oku | entegrasyon |

## Bildirim türleri

Her tür için uygulama içi, e-posta ve olay bazında tercih `/bildirim-tercihleri` ekranından verilir. E-posta kanalı yalnız `SMTP_HOST` doluysa çalışır.

| Olay | Başlık | Önem | Kime |
|---|---|---|---|
| `stok.kritik` | Stok kritik eşiğin altında: … | uyari | `stok:oku` izni olanlar |
| `sozlesme.yaklasiyor` | Sözleşme bitişi yaklaşıyor: … | uyari | `crm:oku` izni olanlar |
| `anomali.tespit` | AI anomali tespiti: yeni bulgu | kritik | `ai:oku` izni olanlar |
| `rapor.hazir` | Raporunuz hazır: … | bilgi | kaydı oluşturan |
| `ariza.olustu` | Arıza kaydı oluştu: … | kritik | `uretim:oku` izni olanlar |
| `oee.dustu` | OEE hedefin altında: … | uyari | `uretim:oku` izni olanlar |
| `sla.asildi` | SLA hedef tarihi aşıldı: … | uyari | kaydın sorumlusu, iş emri için `isemri:oku`, talep için `talep:oku` izni olanlar |
| `duyuru.yeni` | (duyuru başlığı) | bilgi | herkes (duyurunun hedef kitlesi) |
| `kalite.spc_ihlal` | SPC kural ihlali: … | uyari | `kalite:oku` izni olanlar |
| `kalibrasyon.yaklasiyor` | Kalibrasyon yaklaşıyor: … | uyari | `kalite:oku` izni olanlar, kaydın sorumlusu |
| `fatura.kesildi` | Fatura kesildi: … | bilgi | `finans:oku` izni olanlar |
| `odeme.alindi` | Tahsilat alındı: … | bilgi | `finans:oku` izni olanlar |
| `satis.siparis_onaylandi` | Sipariş onaylandı: … | bilgi | `satis:oku` izni olanlar |
| `mrp.tetiklendi` | MRP tetiği: … | bilgi | `satinalma:onay` izni olanlar |

## Rota dizini

| Rota | Bileşen | İzin | Modül | Kaynak |
|---|---|---|---|---|
| `/` | TanitimSayfasi | — | — | `frontend/src/modules/tanitim/TanitimSayfasi.tsx` |
| `/giris` | GirisSayfasi | — | — | `frontend/src/modules/kimlik/GirisSayfasi.tsx` |
| `/sso/donus` | SsoDonusSayfasi | — | — | `frontend/src/modules/kimlik/SsoDonusSayfasi.tsx` |
| `/platform/giris` | PlatformGiris | — | — | `frontend/src/platform/PlatformGiris.tsx` |
| `/platform` | TenantListesi | — | — | `frontend/src/platform/TenantListesi.tsx` |
| `/platform/tenantlar/:id` | TenantDetay | — | — | `frontend/src/platform/TenantDetay.tsx` |
| `/platform/yeni` | ProvizyonSihirbazi | — | — | `frontend/src/platform/ProvizyonSihirbazi.tsx` |
| `/platform/abonelikler` | PlatformAbonelikListesi | — | — | `frontend/src/platform/AbonelikListesi.tsx` |
| `/platform/saglik` | SaglikPano | — | — | `frontend/src/platform/SaglikPano.tsx` |
| `/kiosk` | KioskSayfasi | `uretim:oku` | `uretim` | `frontend/src/modules/kiosk/KioskSayfasi.tsx` |
| `/dis` | DisPortalSayfasi | `dis:erisim` | `dis-portal` | `frontend/src/modules/dis/DisPortalSayfasi.tsx` |
| `/pano` | PanoRota | — | — | `frontend/src/modules/pano/PanoSayfasi.tsx` |
| `/onaylarim` | Onaylarim | — | — | `frontend/src/modules/deneyim/Onaylarim.tsx` |
| `/bildirim-tercihleri` | BildirimTercihleri | — | — | `frontend/src/modules/bildirim/BildirimTercihleri.tsx` |
| `/guvenlik` | GuvenlikSayfasi | — | — | `frontend/src/modules/kimlik/GuvenlikSayfasi.tsx` |
| `/ice-aktarma` | IceAktarma | — | — | `frontend/src/modules/aktarim/IceAktarma.tsx` |
| `/denetim-kayitlari` | DenetimKayitlari | `denetim:oku` | — | `frontend/src/modules/uyum/DenetimKayitlari.tsx` |
| `/kvkk` | KvkkSayfasi | `kvkk:yonet` | — | `frontend/src/modules/uyum/KvkkSayfasi.tsx` |
| `/makineler` | MakineListesi | `uretim:oku` | `uretim` | `frontend/src/modules/uretim/MakineListesi.tsx` |
| `/makineler/:id` | MakineDetay | `uretim:oku` | `uretim` | `frontend/src/modules/uretim/MakineDetay.tsx` |
| `/uretim-verileri` | UretimVerileri | `uretim:oku` | `uretim` | `frontend/src/modules/uretim/UretimVerileri.tsx` |
| `/is-emirleri` | IsEmriEkrani | `isemri:oku` | `isemri` | `frontend/src/modules/isemri/IsEmriEkrani.tsx` |
| `/satis-siparisleri` | SatisSiparisListesi | `satis:oku` | `satis` | `frontend/src/modules/satis/SiparisListesi.tsx` |
| `/uretim-plani` | UretimPlani | `planlama:oku` | `planlama` | `frontend/src/modules/planlama/UretimPlani.tsx` |
| `/durus-kayitlari` | DurusEkrani | `uretim:oku` | `uretim` | `frontend/src/modules/durus/DurusEkrani.tsx` |
| `/vardiyalar` | DurusEkrani | `uretim:oku` | `uretim` | `frontend/src/modules/durus/DurusEkrani.tsx` |
| `/urunler` | UrunListesi | `uretim:oku` | `uretim` | `frontend/src/modules/urun/UrunListesi.tsx` |
| `/izlenebilirlik` | IzlenebilirlikSayfasi | `uretim:oku` | `uretim` | `frontend/src/modules/uretim/IzlenebilirlikSayfasi.tsx` |
| `/ikiz` | IkizSayfasi | `uretim:oku` | `uretim` | `frontend/src/modules/ikiz/IkizSayfasi.tsx` |
| `/saha/cihazlar` | CihazListesi | `saha:oku` | `saha` | `frontend/src/modules/saha/CihazListesi.tsx` |
| `/malzemeler` | MalzemeListesi | `stok:oku` | `stok` | `frontend/src/modules/stok/MalzemeListesi.tsx` |
| `/malzemeler/:id` | MalzemeDetay | `stok:oku` | `stok` | `frontend/src/modules/stok/MalzemeDetay.tsx` |
| `/stok/kritik` | KritikStok | `stok:oku` | `stok` | `frontend/src/modules/stok/KritikStok.tsx` |
| `/depolar` | DepoBakiye | `stok:oku` | `stok` | `frontend/src/modules/stok/DepoBakiye.tsx` |
| `/sayimlar` | SayimListesi | `stok:oku` | `stok` | `frontend/src/modules/stok/SayimListesi.tsx` |
| `/sayimlar/:id` | SayimDetay | `stok:oku` | `stok` | `frontend/src/modules/stok/SayimDetay.tsx` |
| `/satinalma-talepleri` | SatinalmaTalepListesi | `satinalma:oku` | `stok` | `frontend/src/modules/stok/SatinalmaTalepListesi.tsx` |
| `/finans` | FinansPano | `finans:oku` | `finans` | `frontend/src/modules/finans/FinansPano.tsx` |
| `/faturalar` | FaturaListesi | `finans:oku` | `finans` | `frontend/src/modules/finans/FaturaListesi.tsx` |
| `/cari-hesaplar` | CariHesaplar | `finans:oku` | `finans` | `frontend/src/modules/finans/CariHesaplar.tsx` |
| `/odemeler` | Odemeler | `finans:oku` | `finans` | `frontend/src/modules/finans/Odemeler.tsx` |
| `/satinalma-siparisleri` | SiparisListesi | `satinalma:oku` | `stok` | `frontend/src/modules/stok/SiparisListesi.tsx` |
| `/satinalma-siparisleri/:id` | SiparisDetay | `satinalma:oku` | `stok` | `frontend/src/modules/stok/SiparisDetay.tsx` |
| `/kalite-kontrolleri` | KaliteKontrolListesi | `kalite:oku` | `kalite` | `frontend/src/modules/kalite/KaliteKontrolListesi.tsx` |
| `/uygunsuzluklar` | UygunsuzlukListesi | `kalite:oku` | `kalite` | `frontend/src/modules/kalite/UygunsuzlukListesi.tsx` |
| `/enerji-tuketimleri` | EnerjiTuketimListesi | `enerji:oku` | `enerji` | `frontend/src/modules/enerji/EnerjiTuketimListesi.tsx` |
| `/esg` | EsgPano | `esg:oku` | `esg` | `frontend/src/modules/esg/EsgPano.tsx` |
| `/is-kazalari` | KazaListesi | `isg:oku` | `isg` | `frontend/src/modules/isg/KazaListesi.tsx` |
| `/risk-degerlendirmeleri` | RiskListesi | `isg:oku` | `isg` | `frontend/src/modules/isg/RiskListesi.tsx` |
| `/isg/egitimler` | IsgEgitimleri | `isg:oku` | `isg` | `frontend/src/modules/isg/IsgEgitimleri.tsx` |
| `/isg/tatbikatlar` | Tatbikatlar | `isg:oku` | `isg` | `frontend/src/modules/isg/Tatbikatlar.tsx` |
| `/ik/org-semasi` | OrgSemasi | `ik:oku` | `ik` | `frontend/src/modules/ik/OrgSemasi.tsx` |
| `/personeller` | PersonelListesi | `ik:oku` | `ik` | `frontend/src/modules/ik/PersonelListesi.tsx` |
| `/personeller/:id` | PersonelDetay | `ik:oku` | `ik` | `frontend/src/modules/ik/PersonelDetay.tsx` |
| `/izin-talepleri` | IzinListesi | `ik:oku` | `ik` | `frontend/src/modules/ik/IzinListesi.tsx` |
| `/ticari` | TicariPano | `crm:oku` | `crm` | `frontend/src/modules/ticari/TicariPano.tsx` |
| `/firmalar` | FirmaListesi | `crm:oku` | `crm` | `frontend/src/modules/crm/FirmaListesi.tsx` |
| `/sozlesmeler` | SozlesmeListesi | `sozlesme:oku` | `sozlesme` | `frontend/src/modules/sozlesme/SozlesmeListesi.tsx` |
| `/talepler` | TalepListesi | `talep:oku` | `talep` | `frontend/src/modules/talep/TalepListesi.tsx` |
| `/belgeler` | BelgeListesi | `dys:oku` | `dys` | `frontend/src/modules/dys/BelgeListesi.tsx` |
| `/duyurular` | DuyuruListesi | `duyuru:oku` | `duyuru` | `frontend/src/modules/duyuru/DuyuruListesi.tsx` |
| `/bakim-planlari` | BakimPlanListesi | `bakim:oku` | `bakim` | `frontend/src/modules/bakim/BakimPlanListesi.tsx` |
| `/tahminler` | TahminPanosu | `ai:oku` | `ai` | `frontend/src/modules/ai/TahminPanosu.tsx` |
| `/analitik` | AnalitikPano | `analitik:oku` | `analitik` | `frontend/src/modules/analitik/AnalitikPano.tsx` |
| `/raporlar` | RaporListesi | `rapor:oku` | `rapor` | `frontend/src/modules/rapor/RaporListesi.tsx` |
| `/kullanicilar` | KullaniciListesi | `kullanici:oku` | — | `frontend/src/modules/kimlik/KullaniciListesi.tsx` |
| `/abonelik` | AbonelikSayfasi | `abonelik:oku` | — | `frontend/src/modules/abonelik/AbonelikSayfasi.tsx` |
| `/webhooklar` | WebhookSayfasi | `entegrasyon:oku` | — | `frontend/src/modules/entegrasyon/WebhookSayfasi.tsx` |
| `/onizleme` | OnizlemePano | — | — | `frontend/src/modules/pano/OnizlemePano.tsx` |
| `/onizleme/primitifler` | PrimitifVitrini | — | — | `frontend/src/modules/onizleme/PrimitifVitrini.tsx` |
| `*` | SayfaBulunamadi | — | — | `frontend/src/components/SayfaBulunamadi.tsx` |
| `/kontrol-planlari` | KontrolPlanlari | `kalite:oku` | `kalite` | `frontend/src/modules/kalite/KontrolPlanlari.tsx` |
| `/kontrol-planlari/:id` | KontrolPlaniDetay | `kalite:oku` | `kalite` | `frontend/src/modules/kalite/KontrolPlaniDetay.tsx` |
| `/karakteristikler/:id/spc` | SpcKarti | `kalite:oku` | `kalite` | `frontend/src/modules/kalite/SpcKarti.tsx` |
| `/olcum-cihazlari` | OlcumCihazlari | `kalite:oku` | `kalite` | `frontend/src/modules/kalite/OlcumCihazlari.tsx` |
| `/olcum-cihazlari/:id` | OlcumCihaziDetay | `kalite:oku` | `kalite` | `frontend/src/modules/kalite/OlcumCihaziDetay.tsx` |

# Ekranlar

## `/` — TanitimSayfasi

İzin: — · Modül: — · Bileşen: `TanitimSayfasi`

### `frontend/src/modules/tanitim/TanitimSayfasi.tsx`

> Kurumsal tanıtım (landing) — public `/tanitim` rotası. Ürünün gerçek hikâyesini (sahadan kontrol odasına, on yedi modül, çok-kiracılı platform) koyu kontrol-odası estetiğiyle anlatır. Bölümler: nav → hero (canlı enstrüman) → yetenek şeridi → modül vitrini → veri akışı → persona → platform → kapanış CTA → footer. Marka kimliği (hat renkleri, Marka/logo, akan hat) korunur.

- **Düğme ve bağlantı:** FabrikaOS [→ /] · Modüller [→ #moduller] · Nasıl çalışır [→ #nasil] · Platform [→ #platform] · Kontrol odasına gir [→ girisHedef] · Modülleri keşfet [→ #moduller] · Giriş yap [→ girisHedef]

#### `frontend/src/modules/tanitim/HeroEnstruman.tsx`

> Hero canlı enstrümanı (landing imzası) — nazikçe güncellenen OEE göstergesi + akan üretim hattı şeması + KPI kutucukları + durum LED'leri. Ürünün gerçek görsel dilini (kontrol odası) yansıtır; sahte ekran görüntüsü değil, soyut bir enstrüman panelidir (dekoratif, aria-hidden). Hareket ``prefers-reduced-motion``'a saygılıdır (statik değere düşer).

- **Durum ve görsel öğe:** EGrafik

## `/giris` — GirisSayfasi

İzin: — · Modül: — · Bileşen: `GirisSayfasi`

### `frontend/src/modules/kimlik/GirisSayfasi.tsx`

> Giriş ekranı — split: solda marka kimliği (kontrol odası: animasyonlu üretim hattı şeması), sağda form. Subdomain yoksa "Firma kodu" alanı gösterilir (tenant fallback). Başarıda panoya gider.

- **Süzgeç ve denetim:** Input: Doğrulama kodu
- **Düğme ve bağlantı:** FabrikaOS [→ /] · Giriş yap [submit] · Kurumsal hesapla giriş (SSO) · Doğrula [kapalı: `kod.trim().length < 6`] · Geri

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `firmaKodu` | Firma kodu | Input (placeholder=alfa) | zorunlu | Örn. alfa |
| `eposta` | E-posta | Input | zorunlu |  |
| `parola` | Parola | Input.Password | zorunlu |  |

- **Durum ve görsel öğe:** Alert · Alert: İki aşamalı doğrulama zorunlu — Firmanız iki aşamalı doğrulamayı zorunlu kılmış. Devam etmek için kurulumu tamamlayın.
- **API:**
  - `girisYap` → `POST /kimlik/token`, `GET /kimlik/ben`
  - `ikiAsamaDogrula` → `POST /kimlik/2fa-dogrula`, `GET /kimlik/ben`
  - `ssoAcikMi` → `GET /kimlik/sso/durum`
  - `ssoBaslat` → `POST /kimlik/sso/baslat`

Ortak parçalar (sonraki bölümde): `IkiAsamaKurulum`

## `/sso/donus` — SsoDonusSayfasi

İzin: — · Modül: — · Bileşen: `SsoDonusSayfasi`

### `frontend/src/modules/kimlik/SsoDonusSayfasi.tsx`

> SSO dönüş (callback) ekranı — IdP kullanıcıyı ``?code=..&state=..`` ile buraya yollar. Bu rota IdP'de kayıtlı ``redirect_uri`` ile birebir aynı olmalıdır (tenant ayarındaki ``donus_url``). Kod tek kullanımlıktır: React StrictMode'un çift effect'i ikinci kez ``tamamla`` çağırırsa IdP ``invalid_grant`` döner → ref ile tek atış garanti edilir.

- **Adres parametresi:** `code` · `state` · `error` · `error_description`
- **Düğme ve bağlantı:** Giriş ekranına dön
- **Durum ve görsel öğe:** Alert: SSO girişi tamamlanamadı · Spin
- **Gider:** `/giris`
- **API:**
  - `ssoTamamla` → `POST /kimlik/sso/tamamla`, `GET /kimlik/ben`

## `/platform/giris` — PlatformGiris

İzin: — · Modül: — · Bileşen: `PlatformGiris`

### `frontend/src/platform/PlatformGiris.tsx`

> Platform giriş ekranı — tek kart, PLATFORM düzlem çipi. Tenant giriş ekranından bilinçli olarak farklıdır (yanlış düzlemde oturum açma riskine karşı).

- **Düğme ve bağlantı:** Giriş yap [submit]

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `eposta` | E-posta | Input | zorunlu |  |
| `parola` | Parola | Input.Password | zorunlu |  |

- **Durum ve görsel öğe:** Alert
- **Gider:** `/platform`
- **API:**
  - `platformGirisYap` → `POST /platform/kimlik/token`, `GET /platform/kimlik/ben`

## `/platform` — TenantListesi

İzin: — · Modül: — · Bileşen: `TenantListesi`

### `frontend/src/platform/TenantListesi.tsx`

> Tenant listesi — platform ana ekranı: durum/plan/koltuk kullanımı sütunları + slug/ad araması. Satır tıklaması detaya götürür.

- **Sütunlar:** Slug (`slug`) · Ad (`ad`) · Plan (`plan_kodu`) · Durum (`aktif`) · Koltuk (`koltuk`) · Oluşturma (`olusturma_tarihi`)
- **Süzgeç ve denetim:** Input: Slug veya ada göre ara
- **Gider:** `/platform/tenantlar/{id}`
- **API:**
  - `useTenantlar` → `GET /platform/tenantlar?{p}`

## `/platform/tenantlar/:id` — TenantDetay

İzin: — · Modül: — · Bileşen: `TenantDetay`

### `frontend/src/platform/TenantDetay.tsx`

> Tenant detayı — künye + plan değiştirme + koltuk kullanımı + entitlement matrisi (modül/özellik switch'leri: değişiklik ANINDA etkili) + KVKK ihraçları + tehlikeli bölge (askıya alma / silme: slug-yazarak-onay modalı).

- **Panel ve bölüm:** Plan · Koltuk · Modül hakları · Özellik bayrakları · KVKK ihracı · Tehlikeli bölge
- **Süzgeç ve denetim:** Select: Plan · Switch
- **Sekme ve seçenek:** {p.ad} ({p.kod})
- **Düğme ve bağlantı:** Plana dön · İhraç başlat · İndir · Askıya al [tehlikeli] · Aktifleştir · Tenant'ı sil [tehlikeli]
- **Bildirim:** error: İşlem başarısız
- **Durum ve görsel öğe:** Skeleton
- **Gider:** `/platform`
- **API:**
  - `platformIstekIndir` → `POST /platform/kimlik/yenile`
  - `useIhracBaslat` → `POST /platform/tenantlar/{tenantId}/ihrac`
  - `useIhraclar` → `GET /platform/ihraclar?tenant_id={tenantId}&adet=10`
  - `useModulHakkiAyarla` → `PUT /platform/tenantlar/{id}/modul-haklari/{modulKodu}`
  - `useOzellikBayragiAyarla` → `PUT /platform/tenantlar/{id}/ozellik-bayraklari/{kod}`
  - `usePlanlar` → `GET /platform/planlar`
  - `useTenantAktiflik` → `POST /platform/tenantlar/{id}/`
  - `useTenantDetay` → `GET /platform/tenantlar/{id}`
  - `useTenantGuncelle` → `PATCH /platform/tenantlar/{id}`
  - `useTenantSil` → `DELETE /platform/tenantlar/{id}`
  - `(doğrudan)` → `GET /platform/ihraclar/{id}/indir`

#### `frontend/src/platform/GuvenlikAyarPaneli.tsx`

> Tenant güvenlik ayarları paneli (platform düzlemi; S23 / ADR-0022). Dört bölüm tek formda: parola politikası · zorunlu 2FA · IP izin listesi · kurumsal SSO. Ayarların tamamı ``public.tenant.guvenlik_ayarlari`` JSONB'sine tek PUT ile yazılır. **Sır davranışı:** OIDC istemci sırrı sunucudan maskeli (``••••••••``) gelir. Kullanıcı alana dokunmazsa maske aynen geri gider ve sunucu mevcut sırrı korur; yeni bir değer yazılırsa o kullanılır. Böylece her düzenlemede sırrın yeniden girilmesi gerekmez.

- **Panel ve bölüm:** Güvenlik ayarları
- **Süzgeç ve denetim:** Checkbox: Parola politikası uygula · Checkbox: Büyük ve küçük harf zorunlu · Checkbox: Rakam zorunlu · Checkbox: Özel karakter zorunlu · Switch
- **Düğme ve bağlantı:** Kaydet [submit] · Varsayılana dön [tehlikeli]

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `parola_acik` | — | Checkbox |  |  |
| `min_uzunluk` | En az karakter | InputNumber (min=6, max=128) |  |  |
| `buyuk_kucuk` | — | Checkbox |  |  |
| `rakam` | — | Checkbox |  |  |
| `ozel_karakter` | — | Checkbox |  |  |
| `iki_asama_zorunlu` | İki aşamalı doğrulama zorunlu | Switch |  | Açıkken 2FA kurmamış kullanıcılar girişte kuruluma yönlendirilir. |
| `ip_izin_listesi` | IP izin listesi | Select (mode=tags, placeholder=10.0.0.0/8) |  | CIDR (10.0.0.0/8) veya tek IP. Boş bırakılırsa kısıt uygulanmaz. |
| `sso_aktif` | Kurumsal SSO (OIDC) | Switch |  |  |
| `issuer` | Issuer (discovery adresi) | Input (placeholder=https://login.microsoftonline.com/<tenant-id>/v2.0) | zorunlu | Sağlayıcının /.well-known/openid-configuration adresinin kök kısmı. |
| `istemci_id` | İstemci kimliği (client_id) | Input | zorunlu |  |
| `istemci_sirri` | İstemci sırrı (client_secret) | Input.Password |  | Kayıtlı sır maskeli gösterilir; değiştirmeyecekseniz dokunmayın. |
| `donus_url` | Dönüş adresi (redirect_uri) | Input (placeholder=https://firma.fabrikaos.com/sso/donus) | zorunlu | IdP'de kayıtlı adresle birebir aynı olmalı; uygulamada /sso/donus rotasıdır. |
| `izinli_alan_adlari` | İzinli e-posta alan adları | Select (mode=tags, placeholder=firma.com) |  |  |
| `jit_provizyon` | Otomatik kullanıcı oluşturma (JIT) | Switch |  | Kapalıysa yalnız sistemde tanımlı kullanıcılar SSO ile girebilir. |
| `varsayilan_roller` | Yeni kullanıcı varsayılan rolleri | Select (mode=tags, placeholder=izleyici) |  |  |
| `claim_eposta` | E-posta claim'i | Input (placeholder=email) |  | Sağlayıcıya göre değişir: email, preferred_username, upn… |
| `claim_gruplar` | Grup claim'i | Input (placeholder=groups) |  |  |
| `debug_claim_log` | Claim ayıklama logu | Switch |  | Açıkken gelen ham ID token claim'leri sunucu loguna yazılır (ilk kurulum teşhisi). |

- **Bildirim:** success: Güvenlik ayarları kaydedildi · error: İşlem başarısız · success: Güvenlik ayarları varsayılana döndürüldü
- **API:**
  - `useGuvenlikAyarla` → `PUT /platform/tenantlar/{id}/guvenlik-ayarlari`

#### `frontend/src/platform/TehlikeOnayModal.tsx`

> Tehlikeli aksiyon onay modalı — GitHub deseni: kullanıcı tenant slug'ını birebir yazmadan onay butonu etkinleşmez (silme/askıya alma gibi geri dönüşü zor işlemler).

- **Süzgeç ve denetim:** Input: (etiketsiz)
- **Pencere ve onay:** pencere: `baslik`
- **Durum ve görsel öğe:** Alert

## `/platform/yeni` — ProvizyonSihirbazi

İzin: — · Modül: — · Bileşen: `ProvizyonSihirbazi`

### `frontend/src/platform/ProvizyonSihirbazi.tsx`

> Provizyon sihirbazı — Steps: kimlik (slug+ad) → plan → yönetici → özet. Provizyon senkron API'ye gider; başarıda tenant detayına yönlendirir ("dakikalar içinde canlı" kabulü: yeni admin hemen giriş yapabilir).

- **Panel ve bölüm:** Yeni tenant provizyonu
- **Sekme ve seçenek:** Slug · Ad · Plan · Yönetici e-postası
- **Düğme ve bağlantı:** Geri [kapalı: `adim === 0 \|\| provizyon.isPending`] · İleri · Provizyonla

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `slug` | Slug | Input (placeholder=fabrika-a) | zorunlu, pattern /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/ | Slug şema adına dönüşür (tenant_<slug>) ve değiştirilemez. |
| `ad` | Ad | Input (placeholder=Fabrika A.Ş.) | zorunlu |  |
| `plan_kodu` | Plan | Radio.Group | zorunlu |  |
| `admin_eposta` | Yönetici e-postası | Input (placeholder=admin@fabrika-a.test) | zorunlu |  |
| `admin_parola` | Yönetici parolası | Input.Password | zorunlu, min 8 |  |

- **Bildirim:** success: Tenant provizyonlandı — yönetici hemen giriş yapabilir · error: İşlem başarısız
- **Gider:** `/platform/tenantlar/{id}`
- **API:**
  - `useTenantProvizyon` → `POST /platform/tenantlar`
  - `usePlanlar` → `GET /platform/planlar`

## `/platform/abonelikler` — PlatformAbonelikListesi

İzin: — · Modül: — · Bileşen: `PlatformAbonelikListesi`

### `frontend/src/platform/AbonelikListesi.tsx`

> Abonelik listesi — tenant × plan × durum birleşik görünümü (salt-okunur; plan değişikliği tenant detayından yapılır).

- **Sütunlar:** Slug (`tenant_slug`) · Ad (`tenant_ad`) · Plan (`plan_kodu`) · Durum (`durum`) · Başlangıç (`baslangic_tarihi`) · Bitiş (`bitis_tarihi`)
- **Gider:** `/platform/tenantlar/{tenant_id}`
- **API:**
  - `usePlatformAbonelikler` → `GET /platform/abonelikler?sayfa={sayfa}&adet={adet}`

## `/platform/saglik` — SaglikPano

İzin: — · Modül: — · Bileşen: `SaglikPano`

### `frontend/src/platform/SaglikPano.tsx`

> Platform sağlık panosu — servis sondaları (LED dili: db/redis/nesne deposu) + tenant sayıları + sürüm/ortam. 30 sn'de bir yoklanır (hooks.usePlatformSaglik).

- **Panel ve bölüm:** Toplam tenant · Aktif · Askıda
- **Durum ve görsel öğe:** Skeleton
- **API:**
  - `usePlatformSaglik` → `GET /platform/saglik`

## `/kiosk` — KioskSayfasi

İzin: `uretim:oku` · Modül: `uretim` · Bileşen: `KioskSayfasi`

### `frontend/src/modules/kiosk/KioskSayfasi.tsx`

> Kiosk — saha büyük ekranı için kabuksuz, salt-okunur üretim panosu. `/ikiz/durum` tek veri kaynağıdır (ADR-0017): dev KPI kartları + makine karoları. Canlılık: WS olayları `['ikiz']` sorgusunu geçersizleştirir; 30 sn yoklama ağ kopmalarını toparlar. İstek hatasında son bilinen veri ekranda kalır, yalnız bağlantı rozeti "Bağlanıyor…"a düşer. Ekranda hiçbir yazma aksiyonu yoktur; salt-okunurluk ayrıca API seviyesinde `kiosk` rolüyle garantidir.

- **Düğme ve bağlantı:** FabrikaOS [→ /]
- **Durum ve görsel öğe:** okunamadı hâli var
- **API:**
  - `useIkizDurum` → `GET /ikiz/durum?saat={saat}`

## `/dis` — DisPortalSayfasi

İzin: `dis:erisim` · Modül: `dis-portal` · Bileşen: `DisPortalSayfasi`

### `frontend/src/modules/dis/DisPortalSayfasi.tsx`

> Dış self-servis portal `/dis` — kabuksuz hafif kabuk (uiplani §11.1): sidebar YOK; üst bar = marka + firma adı (tenant markalama alanı) + çıkış; sekmeler: Taleplerim · Yeni Talep. Durum adları müşteri dilindedir (`dis.durum_*`); talep detayında durum zaman çizelgesi (Steps) gösterilir. Aynı antrasit ailenin sadeleştirilmiş tek-modül kabuğu — iç kabuk (menü, komut paleti, bildirim) bilinçli olarak yoktur; dış kullanıcının tek yüzeyi budur.

- **Sütunlar:** Başlık / Talep no (`kod`) · Başlık (`baslik`) · Tür (`tur`) · Durum (`durum`) · Tarih (`olusturma_tarihi`)
- **Sekme ve seçenek:** (Teklif · Destek · Şikayet · Bilgi · Diğer) · (Düşük · Orta · Yüksek) · Taleplerim · Yeni Talep
- **Düğme ve bağlantı:** Talebi gönder · Çıkış
- **Pencere ve onay:** çekmece: {talep.kod} · {talep.baslik}

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `baslik` | Başlık | Input (maxLength=200, placeholder=ör. Sipariş #42 sevkiyat durumu) | zorunlu |  |
| `aciklama` | Açıklama | Input.TextArea (maxLength=2000) |  |  |
| `tur` | Tür | Select |  |  |
| `oncelik` | Öncelik | Select |  |  |

- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · SunucuTablo
- **Gider:** `/giris`
- **API:**
  - `cikisYap` → `POST /kimlik/cikis`
  - `useDisDurum` → `GET /dis/durum`
  - `useDisTalepler` → `GET /dis/talepler`
  - `useDisTalepOlustur` → `POST /dis/talepler`

## `/pano` — Pano

İzin: — · Modül: — · Bileşen: `PanoRota`

### `frontend/src/modules/pano/PanoSayfasi.tsx`

> Ana pano (`/`) — persona/entitlement-farkındalıklı. Kullanıcının izin + açık modüllerine göre görünür domain panellerini çözer ve ``PanoKompozit``e besler. Depo kullanıcısı yalnız stok panellerini, kalite sorumlusu kalite panelini, yönetici tüm bento'yu görür — "her modül için farklı pano". Panellerin her biri kendi ``/ozet`` verisini çeker (dar personada gereksiz çağrı yok).

- **API:**
  - `useModulAcik` → `GET /moduller`

#### `frontend/src/modules/pano/PanoKompozit.tsx`

> Persona panosu kompozit düzeni (saf sunum) — persona hero başlığı (selam + persona etiketi + canlı durum/modül sayısı) + görünür domain panellerinin **mozaik (masonry) düzeni**. Paneller farklı yüksekliktedir (grafikli olanlar uzun, istatistik olanlar kısa). Tek CSS grid'de yan yana dizmek satır yüksekliğini en uzuna hizalar → kısa kartların yanında/altında boşluk kalır. Bunun yerine paneller, dengeli **dikey sütunlara** paketlenir: her sütun bir flex yığınıdır, kartlar üst üste sıkışır (iç boşluk yok), sütunlar ağırlıkça dengelenir (uzun paneller sütunlara serpiştirilir). Sıra korunur (öncelik) — greedy: her panel o an en hafif sütuna eklenir. Panellerin verisi kendi hook'undan gelir; kompozit yalnız düzeni ve persona kimliğini (hat rengi) kurar.

- **Durum ve görsel öğe:** BosDurum: Panonuz hazırlanıyor — Henüz erişebileceğiniz bir modül yok. Yöneticinizden modül/rol ataması isteyin; panonuz açık modüllere göre otomatik şekillenir.

## `/onaylarim` — Onaylarım

İzin: — · Modül: — · Bileşen: `Onaylarim`

### `frontend/src/modules/deneyim/Onaylarim.tsx`

> Onaylarım (S27-A, ADR-0045): kullanıcının onaylayabileceği bekleyen işler tek listede — satınalma talebi, izin talebi, fazla mesai, sayım farkı. Her satırın onay/red düğmesi modülün kendi ucuna gider; yetki ve görev ayrımı modülde de denetlenir (bu ekran yalnız toplar).

- **KPI:** Bekleyen · (Satınalma · İzin · Fazla mesai · Sayım · Fatura)
- **Sütunlar:** İş (`is`) · Talep eden (`talep_eden`) · Bekliyor (`tarih`) · (başlıksız) (`eylem`)
- **Panel ve bölüm:** Onaylarım
- **Süzgeç ve denetim:** Segmented: Süzgeç
- **Sekme ve seçenek:** Hepsi ({kalemler.length}) · (Satınalma · İzin · Fazla mesai · Sayım · Fatura) ({sayac[x]})
- **Düğme ve bağlantı:** Onayla [kapalı: `eylem.isPending`] · Reddet [kapalı: `eylem.isPending`; tehlikeli]
- **Pencere ve onay:** pencere: Reddet: {red.kod}
- **Durum ve görsel öğe:** okunamadı hâli var · OzetSerit · Alert: Açtığınız {{adet}} kayıt onay bekliyor; görev ayrımı gereği başka bir yetkili onaylamalı. · Empty: Bir şeyler ters gitti / Onay bekleyen işiniz yok.
- **API:**
  - `useOnayKutusu` → `GET /onaylarim`

## `/bildirim-tercihleri` — Bildirim tercihleri

İzin: — · Modül: — · Bileşen: `BildirimTercihleri`

### `frontend/src/modules/bildirim/BildirimTercihleri.tsx`

> Bildirim tercihleri ekranı — olay türü başına uygulama-içi / e-posta anahtarı (S-VB). Kişisel ayardır (izin gerekmez); anahtar değişimi anında kaydedilir (tek satır upsert). Kayıt yoksa varsayılan: uygulama-içi açık, e-posta kapalı — backend ile aynı sözleşme.

- **Sütunlar:** Olay türü (`olay_turu`) · Uygulama içi (`uygulama_ici`) · E-posta (`eposta`)
- **Panel ve bölüm:** Bildirim tercihleri
- **Süzgeç ve denetim:** Switch: {kayit.olay_turu} Uygulama içi · Switch: {kayit.olay_turu} E-posta
- **Durum ve görsel öğe:** Skeleton
- **API:**
  - `useBildirimTercihleri` → `GET /bildirim-tercihleri`
  - `useTercihGuncelle` → `PUT /bildirim-tercihleri`

## `/guvenlik` — Güvenlik

İzin: — · Modül: — · Bileşen: `GuvenlikSayfasi`

### `frontend/src/modules/kimlik/GuvenlikSayfasi.tsx`

> Güvenlik ekranı (S23 / ADR-0022) — kişisel yüzey: izin gerekmez, oturum yeterli. Üç panel (ortada parola değiştirme): 1. **İki aşamalı doğrulama** — kurulum sihirbazı (QR + kurtarma kodları) / kapatma (parola + kod ister; geri alınamaz olduğu için onay modalı). 2. **Oturumlar & cihazlar** — aktif refresh oturumları; uzaktan sonlandırma. Mevcut oturumun hangisi olduğu istemcide bilinmez (jti sızdırılmaz) → "hepsini kapat" yerine satır bazlı sonlandırma sunulur, kullanıcı kendi cihazını IP/tarayıcıdan tanır.

- **Sütunlar:** Cihaz / tarayıcı (`istemci`) · IP adresi (`ip_adresi`) · Son kullanım (`son_kullanim`) · Geçerlilik sonu (`bitis`) · (başlıksız) (`islem`)
- **Panel ve bölüm:** Güvenlik · İki aşamalı doğrulama (2FA) · Parola · Oturumlar ve cihazlar
- **Düğme ve bağlantı:** Sonlandır [tehlikeli] · 2FA kapat [tehlikeli] · 2FA kurulumunu başlat
- **Pencere ve onay:** pencere: 2FA kapat

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `parola` | Parola | Input.Password | zorunlu |  |
| `kod` | Doğrulama kodu | Input (maxLength=12, placeholder=123456) | zorunlu |  |

- **Bildirim:** success: Oturum sonlandırıldı · error: Bir şeyler ters gitti · success: İki aşamalı doğrulama kapatıldı · error: Doğrulama kodu hatalı
- **API:**
  - `ikiAsamaKapat` → `POST /kimlik/2fa-kapat`
  - `oturumlariGetir` → `GET /kimlik/oturumlar`
  - `oturumSonlandir` → `DELETE /kimlik/oturumlar/{id}`

#### `frontend/src/modules/kimlik/ParolaDegistirme.tsx`

> Parola değiştirme formu (Güvenlik ekranı) — mevcut parola + yeni parola iki kez. Sunucu tenant'ın parola politikasını uygular; başarıda bu cihaz açık kalır, diğer oturumlar kapanır.

- **Düğme ve bağlantı:** Parolayı değiştir [submit]

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `eski` | Mevcut parola | Input.Password | zorunlu |  |
| `yeni` | Yeni parola | Input.Password | zorunlu, min 8, max 128 |  |
| `tekrar` | Yeni parola (tekrar) | Input.Password | özel denetim |  |

- **Bildirim:** success: Parola değiştirildi. Diğer cihazlardaki oturumlar kapatıldı. · error: Bir şeyler ters gitti
- **API:**
  - `parolaDegistir` → `POST /kimlik/parola-degistir`

Ortak parçalar (sonraki bölümde): `IkiAsamaKurulum`

## `/ice-aktarma` — Veri içe aktarma

İzin: — · Modül: — · Bileşen: `IceAktarma`

### `frontend/src/modules/aktarim/IceAktarma.tsx`

> Veri içe aktarma (S21, ADR-0042): onboarding için ana veri ve açılış stoğu. Akış: tür seç → (şablonu indir) → dosyayı bırak → önizleme otomatik → hatasızsa uygula. Sıra önemlidir (firma → malzeme → açılış stoğu): soldaki liste bu sırayla numaralıdır. Önizleme değer göstermez (anahtar, işlem, değişen alan adları, hata) — KVKK.

- **KPI:** Satır · Yeni · Güncellenecek · Değişmeyen · Hatalı
- **Sütunlar:** Satır (`satir`) · Kayıt (`anahtar`) · İşlem (`islem`) · Ayrıntı (`ayrinti`) · Kolon (`ad`) · Açıklama (`aciklama`) · Örnek (`ornek`)
- **Panel ve bölüm:** Veri içe aktarma · Yükleme sırası · Önizleme
- **Süzgeç ve denetim:** Upload.Dragger: CSV ya da Excel dosyasını buraya bırakın veya seçin .csv (noktalı virgül ya da virgül) veya .xlsx · en fazla 5 MB, 10.000 satır · Segmented: Süzgeç
- **Sekme ve seçenek:** Tümü · Hatalı · Yeni · Güncellenecek
- **Düğme ve bağlantı:** Şablonu indir · Vazgeç · {{adet}} kaydı uygula [kapalı: `!uygulanabilir`]
- **Bildirim:** error: Dosya okunamadı. · error: Bir şeyler ters gitti · error: Uygulanamadı. Dosyayı yeniden önizleyin.
- **Durum ve görsel öğe:** Alert: {{yeni}} yeni kayıt, {{guncelle}} güncelleme; {{ayni}} kayıt zaten günceldi. — Sıradaki türe geçebilir ya da düzeltilmiş bir dosya yükleyebilirsiniz. İşlem denetim kayıtlarına yazıldı. · OzetSerit · Alert: Zorunlu kolon eksik: {{kolonlar}}. Şablondaki başlıkları kullanın. · Alert: Tanınmayan kolonlar yok sayılacak: {{kolonlar}} · Alert: İçe aktarabileceğiniz bir veri türü yok. Yetki için yöneticinize başvurun.

## `/denetim-kayitlari` — Denetim Kayıtları

İzin: `denetim:oku` · Modül: — · Bileşen: `DenetimKayitlari`

### `frontend/src/modules/uyum/DenetimKayitlari.tsx`

> Denetim kayıtları görüntüleyicisi (S23 / ADR-0022) — kim, ne, ne zaman, nereden. Append-only bir defterdir: ekranda hiçbir düzenleme/silme aksiyonu YOKTUR (bilinçli). Filtreler sunucu tarafında uygulanır (kullanıcı e-postası / kaynak / eylem / tarih aralığı); satır detayı çekmecede ham ``detay`` JSON'ı ile gösterilir.

- **Sütunlar:** Zaman (`olusturma_tarihi`) · Kullanıcı (`kullanici_eposta`) · Eylem (`eylem`) · Kaynak (`kaynak`) · Kayıt (`kaynak_id`) · IP (`ip_adresi`)
- **Panel ve bölüm:** Denetim Kayıtları
- **Gösterilen alan:** Zaman · Kullanıcı · Eylem · Kaynak · Kayıt · IP · İstek kimliği
- **Süzgeç ve denetim:** Select: Kaynak · DatePicker.RangePicker: Başlangıç – Bitiş
- **Pencere ve onay:** çekmece: Denetim kaydı
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · SunucuTablo
- **API:**
  - `useDenetimKayitlari` → `GET /denetim-kayitlari`
  - `useDenetimKaynaklari` → `GET /denetim-kayitlari/kaynaklar`

## `/kvkk` — KVKK

İzin: `kvkk:yonet` · Modül: — · Bileşen: `KvkkSayfasi`

### `frontend/src/modules/uyum/KvkkSayfasi.tsx`

> KVKK self-servis ekranı (S23 / ADR-0022) — üç panel: 1. **Veri ihracı** — kişi bazlı (kullanıcı/personel) async ZIP üretimi (202 → kuyruk → hazır → indir). S14 rapor deseninin aynısı: durum sütunu + hazır olunca indirme. 2. **Anonimleştirme** — geri alınamaz; S17 tehlikeli-aksiyon deseni: kullanıcı "ANONIM" yazmadan buton etkinleşmez. 3. **Rıza kayıtlarım** — kişisel yüzey (oturum yeterli); geri çekme yeni satırdır.

- **Sütunlar:** Kod (`kod`) · Kişi (`kisi`) · Durum (`durum`) · Kayıt (`kayit_sayisi`) · Oluşturma (`olusturma_tarihi`) · (başlıksız) (`islem`) · Tür (`tur`) · Metin sürümü (`metin_surumu`) · Durum (`kabul`) · Zaman (`olusturma_tarihi`)
- **Panel ve bölüm:** KVKK · Kişisel veri ihracı · Anonimleştirme · Rıza kayıtlarım
- **Sekme ve seçenek:** (Kullanıcı · Personel)
- **Düğme ve bağlantı:** İndir [kapalı: `kayit.durum !== 'hazir'`] · İhracı başlat [submit] · Süresi dolanları temizle · Anonimleştir [kapalı: `onayMetni !== ONAY_METNI`; tehlikeli; submit] · Aydınlatma metnini okudum · Açık rıza ver · Rızayı geri çek [tehlikeli]

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `kisi_turu` | Kişi türü | Select |  |  |
| `kisi_id` | Kişi no | InputNumber (min=1) | zorunlu |  |
| `onay` | Onay | Input (placeholder=ONAY_METNI) |  | Onaylamak için ANONIM yazın |

- **Bildirim:** error: Bir şeyler ters gitti · success: İhraç kuyruğa alındı · success: Süresi dolan artefaktlar temizlendi ({sonuc.silinen}) · success: Kişisel veri anonimleştirildi
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · SunucuTablo: İhraç talepleri
- **API:**
  - `ihracIndir` → `GET /kvkk/ihraclar/{id}/indir`
  - `useAnonimlestir` → `POST /kvkk/anonimlestir`
  - `useConsentEkle` → `POST /consent`
  - `useConsentKayitlari` → `GET /consent`
  - `useIhracBaslat` → `POST /kvkk/ihrac`
  - `useIhraclariTemizle` → `POST /kvkk/ihraclar/temizle`
  - `useKvkkIhraclar` → `GET /kvkk/ihraclar`

## `/makineler` — Makineler

İzin: `uretim:oku` · Modül: `uretim` · Bileşen: `MakineListesi`

### `frontend/src/modules/uretim/MakineListesi.tsx`

> Makineler çalışma alanı — KPI şeridi (üretim özeti) + Liste/Analiz görünüm geçişi. Liste: varlık hücresi (ikon + ad + kod) · durum pimi · OEE mini-bar (eşik renkli) · hedef · ⋯ (detay / ikizde göster / durum değiştir). Analiz: durum donut'u + makine bazlı OEE çubukları.

- **Yetkiye bağlı:** `uretim:yaz`
- **KPI:** Toplam makine · Çalışıyor · Arıza / bakım · Ortalama OEE
- **Sütunlar:** Ad (`ad`) ↕ · Durum (`durum`) ↕ · OEE skoru (`oee`) · OEE hedefi (`oee_hedefi`) · (başlıksız) (`aksiyon`)
- **Panel ve bölüm:** Makineler · Durum dağılımı · Makine bazlı OEE
- **Süzgeç ve denetim:** Select: Durum · Görünüm geçişi `['liste', 'analiz']`
- **Sekme ve seçenek:** Durum değiştir · Tümü · (Çalışıyor · Durdu · Bakımda · Arıza · Durum güncellendi · Durum değiştir)
- **Düğme ve bağlantı:** Durum değiştir · Makine ekle
- **Menü ve satır eylemi:** Detay · İkizde göster · (Çalışıyor · Durdu · Bakımda · Arıza · Durum güncellendi · Durum değiştir) [kapalı: `d === m.durum`]
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · OzetSerit · SunucuTablo · EGrafik
- **Gider:** `/makineler/{id}` · `/ikiz`
- **API:**
  - `useMakineDurumGuncelle` → `PATCH /makineler/{id}/durum`
  - `useMakineler` → `GET /makineler`
  - `useOeeOzet` → `GET /oee/ozet` : ''}`
  - `useUretimOzet` → `GET /uretim/ozet`

#### `frontend/src/modules/uretim/MakineFormu.tsx`

> Makine oluşturma formu (modal). OEE hedefi yüzde girilir, API'ye 0–1 oran olarak gider.

- **Pencere ve onay:** pencere: Makine ekle

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `kod` | Kod | Input (placeholder=MAK-A1) | zorunlu, max 50 |  |
| `ad` | Ad | Input (placeholder=Pres Hattı) | zorunlu, max 200 |  |
| `oee_hedefi_yuzde` | OEE hedefi | InputNumber (min=0, max=100, addonAfter=%, placeholder=85) |  |  |

- **API:**
  - `useMakineOlustur` → `POST /makineler`

## `/makineler/:id` — MakineDetay

İzin: `uretim:oku` · Modül: `uretim` · Bileşen: `MakineDetay`

### `frontend/src/modules/uretim/MakineDetay.tsx`

> Makine detayı — zengin makine kontrol paneli. Üretim KPI şeridi (OEE, sağlam oranı, toplam üretim, duruş) + OEE enstrümanı (gauge + bileşen kırılımı + hedef) + üretim trendi (alan grafiği: toplam/sağlam) + vardiya kırılımı (donut) + zenginleştirilmiş üretim kaydı tablosu (sağlam oranı mini-bar + duruş). ``uretim:yaz`` ile durum güncelleme + üretim girişi açılır.

- **Yetkiye bağlı:** `uretim:yaz` · `isemri:yaz` · `bakim:oku`
- **KPI:** OEE skoru · Sağlam oranı · Toplam üretim · Toplam duruş
- **Sütunlar:** Zaman (`zaman`) ↕ · Vardiya (`vardiya`) · Toplam adet (`toplam_adet`) ↕ · Sağlam oranı (`saglam_orani`) · Duruş (`durus_sure_dk`)
- **Panel ve bölüm:** Makine arızada · OEE skoru · Üretim trendi · Vardiya kırılımı · Son üretim · Güvenilirlik (MTBF / MTTR)
- **Gösterilen alan:** Kullanılabilirlik · Performans · Kalite
- **Süzgeç ve denetim:** Select: Durum · Segmented: Aralık
- **Sekme ve seçenek:** (Çalışıyor · Durdu · Bakımda · Arıza · Durum güncellendi · Durum değiştir) · 30 gün · 90 gün · 1 yıl
- **Düğme ve bağlantı:** Geri · Üretim girişi · Arıza iş emri aç [tehlikeli]
- **Durum ve görsel öğe:** okunamadı hâli var · sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · Skeleton · DetayBekliyor · Result: Makine bulunamadı · OzetSerit · EGrafik · SunucuTablo
- **Gider:** `/makineler`
- **API:**
  - `useBakimMetrikleri` → `GET /bakim/metrikler?makine_id={makineId}&gun={gun}`
  - `useMakine` → `GET /makineler/{id}`
  - `useMakineDurumGuncelle` → `PATCH /makineler/{id}/durum`
  - `useMakineOee` → `GET /makineler/{id}/oee`
  - `useMakineUretimSerisi` → `GET /uretim-verileri?makine_id={id}&sayfa=1&adet={adet}&siralama=zaman&yon=desc`
  - `useUretimVerileri` → `GET /uretim-verileri`

Ortak parçalar (sonraki bölümde): `IsEmriFormu`, `UretimGirisFormu`

## `/uretim-verileri` — Üretim verileri

İzin: `uretim:oku` · Modül: `uretim` · Bileşen: `UretimVerileri`

### `frontend/src/modules/uretim/UretimVerileri.tsx`

> Üretim verileri — filo özeti (OEE KPI şeridi) + makine bazlı OEE çubukları + sunucu-taraflı üretim kaydı tablosu (zaman/adet/duruş sıralanabilir, makine filtresi + sağlam oranı mini-bar). Üretim verisi metin içermez; arama kutusu yoktur. ``uretim:yaz`` ile üretim girişi açılır.

- **Yetkiye bağlı:** `uretim:yaz`
- **KPI:** Filo OEE · Çalışan makine · İzlenen makine · Arıza
- **Sütunlar:** Zaman (`zaman`) ↕ · Makine (`makine_id`) · Vardiya (`vardiya`) · Toplam adet (`toplam_adet`) ↕ · Sağlam oranı (`saglam_orani`) · Duruş (`durus_sure_dk`) ↕
- **Panel ve bölüm:** Üretim verileri · Makine bazlı OEE · Son üretim
- **Süzgeç ve denetim:** Select: Makineye göre filtrele · Select: Vardiya
- **Sekme ve seçenek:** {m.kod} · {m.ad}
- **Düğme ve bağlantı:** Üretim girişi
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · OzetSerit · Skeleton · EGrafik · SunucuTablo
- **API:**
  - `useVardiyalar` → `GET /vardiyalar`
  - `useMakineSecenekleri` → `GET /makineler?siralama=kod&yon=asc`
  - `useOeeOzet` → `GET /oee/ozet` : ''}`
  - `useUretimOzet` → `GET /uretim/ozet`
  - `useUretimVerileri` → `GET /uretim-verileri`

Ortak parçalar (sonraki bölümde): `UretimGirisFormu`

## `/is-emirleri` — İş emirleri

İzin: `isemri:oku` · Modül: `isemri` · Bileşen: `IsEmriEkrani`

### `frontend/src/modules/isemri/IsEmriEkrani.tsx`

> İş emirleri çalışma alanı — KPI şeridi + Liste / Pano (kanban) / Analiz görünüm geçişi + oluştur + detay çekmecesi. "İş emri oluştur" yalnız ``isemri:yaz`` izniyle görünür (ekran ``isemri:oku`` ile korunur). KPI/analiz tek çekimden (useIsEmriPano) beslenir.

- **Yetkiye bağlı:** `isemri:yaz`
- **Adres parametresi:** `kayit`
- **KPI:** Açık · Devam eden · Kapandı · Toplam
- **Panel ve bölüm:** İş emirleri · Durum dağılımı · Öncelik dağılımı
- **Süzgeç ve denetim:** Görünüm geçişi (liste / analiz)
- **Düğme ve bağlantı:** İş emri oluştur
- **Durum ve görsel öğe:** OzetSerit · EGrafik
- **API:**
  - `useIsEmriPano` → `GET /is-emirleri?siralama=id&yon=desc`

#### `frontend/src/modules/isemri/IsEmriDetay.tsx`

> İş emri detay çekmecesi — künye (Descriptions) + durum geçiş aksiyonları + yorum/aktivite akışı + AI operatör önerisi (S-VB). ``isemri:yaz`` ile yorum eklenir ve durum ilerletilir; öneri ``ai:oku`` + açık iş emrinde görünür. Makine/atanan adları sözlüklerden çözülür.

- **Yetkiye bağlı:** `isemri:yaz` · `kullanici:oku` · `ai:oku` · `uretim:oku`
- **KPI:** (Açık · Atandı · Devam ediyor · Kapandı · İptal · Durum güncellendi) · İptal
- **Gösterilen alan:** Makine · Öncelik · Atanan · Ürün · Lot numarası · Hedef tarih (SLA) · Oluşturma · Kapanış
- **Düğme ve bağlantı:** Operatör öner · Yorum ekle [kapalı: `!yorum.trim()`]
- **Pencere ve onay:** çekmece: Otomatik bakım / İş emirleri
- **Durum ve görsel öğe:** DetayBekliyor · Empty: Uygun aday bulunamadı · Empty: Henüz yorum yok.
- **API:**
  - `useOperatorOner` → `POST /tahmin/operator-eslesme`
  - `useMakineSecenekleri` → `GET /makineler?siralama=kod&yon=asc`
  - `useUrunSecenekleri` → `GET /urunler?aktif=true`
  - `useIsEmri` → `GET /is-emirleri/{id}`
  - `useKullaniciSecenekleri` → `GET /kullanicilar`
  - `useYorumEkle` → `POST /is-emirleri/{id}/yorum`

#### `frontend/src/modules/isemri/IsEmriKanban.tsx`

> İş emri board görünümü — genelleştirilmiş ``KanbanPano`` + ``VeriKart`` üstünde ince kabuk. Durum sütunları (akış: açık→atandı→devam→kapandı; iptal gösterilmez), kartlar tek çekimden (useIsEmriPano) istemcide gruplanır. Kart aksiyonları durum makinesine uyar; kart tıkla → detay.

- **Yetkiye bağlı:** `kullanici:oku`
- **KPI:** (Açık · Atandı · Devam ediyor · Kapandı · İptal · Durum güncellendi)
- **Durum ve görsel öğe:** okunamadı hâli var · Skeleton · Empty: Bir şeyler ters gitti · KanbanPano
- **API:**
  - `useMakineSecenekleri` → `GET /makineler?siralama=kod&yon=asc`
  - `useIsEmriPano` → `GET /is-emirleri?siralama=id&yon=desc`
  - `useKullaniciSecenekleri` → `GET /kullanicilar`

#### `frontend/src/modules/isemri/IsEmriListesi.tsx`

> İş emri liste görünümü — sunucu-taraflı tablo (sıralama/arama) + durum filtresi.

- **Sütunlar:** Kod (`kod`) ↕ · Başlık (`baslik`) ↕ · Makine (`makine_id`) · Öncelik (`oncelik`) ↕ · Durum (`durum`) ↕ · Oluşturma (`olusturma_tarihi`) ↕
- **Süzgeç ve denetim:** Select: Durum
- **Sekme ve seçenek:** Tümü · (Açık · Atandı · Devam ediyor · Kapandı · İptal · Durum güncellendi)
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · SunucuTablo
- **API:**
  - `useMakineSecenekleri` → `GET /makineler?siralama=kod&yon=asc`
  - `useIsEmirleri` → `GET /is-emirleri`

#### `frontend/src/modules/isemri/DurumGecis.tsx`

> İş emri durum geçiş aksiyonları — yalnız geçerli hedefleri (durum makinesi) sunar. Atama kuralı: ``atandi``ya geçiş atanan kullanıcı gerektirir. ``kullanici:oku`` izni varsa kullanıcı seçtiren modal açılır; yoksa "bana ata" (giriş yapan kullanıcı) ile atanır. Diğer geçişler doğrudan uygulanır. ``isemri:yaz`` yoksa hiçbir aksiyon gösterilmez.

- **Yetkiye bağlı:** `isemri:yaz` · `kullanici:oku`
- **Süzgeç ve denetim:** Select: Kullanıcı seçin
- **Sekme ve seçenek:** {k.ad_soyad \|\| k.eposta}
- **Düğme ve bağlantı:** (Ata · Başlat · Kapat · İptal et)
- **Pencere ve onay:** onay: İş emri iptal edilsin mi? · pencere: İş emrini ata
- **API:**
  - `useDurumGuncelle` → `PATCH /is-emirleri/{id}/durum`
  - `useKullaniciSecenekleri` → `GET /kullanicilar`

Ortak parçalar (sonraki bölümde): `IsEmriFormu`, `rozetler`

## `/satis-siparisleri` — Satış siparişleri

İzin: `satis:oku` · Modül: `satis` · Bileşen: `SatisSiparisListesi`

### `frontend/src/modules/satis/SiparisListesi.tsx`

> Satış siparişleri (S31, ADR-0050) — KPI şeridi + durum/gecikme süzgeçli sunucu tablosu + detay çekmecesi (MRP, onay, tetiklenen iş emri ve talepler) + sipariş formu. ``?kayit=<id>`` derin bağlantısı detayı doğrudan açar.

- **Yetkiye bağlı:** `satis:yaz`
- **Adres parametresi:** `kayit`
- **KPI:** Taslak · onay bekliyor · Onaylandı · üretimde · Sevk edildi · Teslimi geçen
- **Sütunlar:** Sipariş (`kod`) ↕ · Müşteri (`firma_ad`) · Durum (`durum`) ↕ · Teslim (`teslim_tarihi`) ↕ · Tutar (`tutar`)
- **Panel ve bölüm:** Satış siparişleri
- **Süzgeç ve denetim:** Select: Durum · Checkbox: Yalnız teslimi geçenler
- **Sekme ve seçenek:** (Taslak · Onaylandı · Sevk edildi · Kapandı · İptal)
- **Düğme ve bağlantı:** Yeni sipariş
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · OzetSerit · SunucuTablo
- **API:**
  - `useSatisOzet` → `GET /satis/ozet`
  - `useSiparisler` → `GET /satis-siparisleri`

#### `frontend/src/modules/satis/SiparisDetay.tsx`

> Sipariş detayı (Drawer, S31): künye, durum çizelgesi, kalemler, MRP tablosu (brüt → net) ve onayın tetiklediği iş emri / satınalma talebi bağlantıları. Onay düğmesi siparişi açan kişide pasiftir ve nedenini söyler (görev ayrımı; sunucu da 403 döner). Onay üretim hattı ister.

- **Yetkiye bağlı:** `satis:yaz` · `satis:onay`
- **KPI:** (Taslak · Onaylandı · Sevk edildi · Kapandı · İptal) · İptal
- **Sütunlar:** Ürün (`urun`) · Miktar (`miktar`) · Birim fiyat (`birim_fiyat`) · Malzeme (`malzeme`) · Gereken (`brut`) · Kullanılabilir (`kullanilabilir`) · Eksik (`net`)
- **Süzgeç ve denetim:** Select: Makine seçin
- **Sekme ve seçenek:** {mk.kod} · {mk.ad}
- **Düğme ve bağlantı:** Portal talebinden [→ /talepler] · Düzenle · Onayla [kapalı: `kendiSiparisi`] · Sevk edildi · Kapat · Siparişi iptal et [tehlikeli]
- **Pencere ve onay:** çekmece: `s && ( <Space> <span className="sayisal">{s.kod}</span> <Si…` · onay: {{kod}} iptal edilsin mi? — Sipariş iptal edilir. Onayla açılan üretim emirleri ve satınalma talebi kendiliğinden kapanmaz: onları ilgili ekip ayrıca kapatmalı. / Taslak sipariş iptal edilir; geri alınamaz. · pencere: {{kod}} onaylansın mı?
- **Durum ve görsel öğe:** Skeleton · Alert: {{n}} ürünün reçetesi yok — Reçetesiz ürün malzemeye patlatılamaz; sipariş onaylanamaz. Ürünler & Reçete ekranından reçete tanımlayın. · Empty: Bu siparişin malzeme ihtiyacı hesaplanamadı (reçete yok). · Alert: {{n}} malzeme eksik: satınalma talebi açılacak ve satınalma onayına düşecek.
- **API:**
  - `useMakineSecenekleri` → `GET /makineler?siralama=kod&yon=asc`
  - `useMrp` → `GET /satis-siparisleri/{id}/mrp`
  - `useSiparis` → `GET /satis-siparisleri/{id}`
  - `useSiparisDurum` → `POST /satis-siparisleri/{id}/durum`
  - `useSiparisOnayla` → `POST /satis-siparisleri/{id}/onayla`

#### `frontend/src/modules/satis/SiparisFormu.tsx`

> Satış siparişi formu (S31) — yeni sipariş ya da taslak düzeltme. Kalemler ürün × miktar (+ isteğe bağlı birim fiyat); malzeme ihtiyacı formda değil, detaydaki MRP tablosunda görünür. Müşteri listesi ``musteri`` ve ``her_ikisi`` tipindeki firmalardır (sunucu da tedarikçiyi reddeder).

- **Sekme ve seçenek:** {m.kod} · {m.ad} · {u.kod} · {u.ad}
- **Düğme ve bağlantı:** Kalemi sil [kapalı: `alanlar.length === 1`] · Kalem ekle
- **Pencere ve onay:** pencere: {{kod}} siparişini düzenle / Yeni sipariş

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `firma_id` | Müşteri | Select (disabled=!!duzenlenen, placeholder=Müşteri seçin) | zorunlu |  |
| `teslim_tarihi` | Teslim | DatePicker | zorunlu |  |
| `makine_id` | Üretim hattı | Select |  | Onayda açılan üretim emirleri bu makineye düşer. |
| `[alan.name, urun_id]` | — | Select (placeholder=Ürün seçin) | zorunlu |  |
| `[alan.name, miktar]` | — | InputNumber (min=0.001, placeholder=Miktar) | zorunlu |  |
| `[alan.name, birim_fiyat]` | — | InputNumber (min=0, placeholder=Birim fiyat, step=0.01) |  |  |
| `aciklama` | Not | Input.TextArea (maxLength=1000) |  |  |

- **API:**
  - `useFirmaSecenekleri` → `GET /firmalar?siralama=ad&yon=asc`
  - `useMakineSecenekleri` → `GET /makineler?siralama=kod&yon=asc`
  - `useUrunSecenekleri` → `GET /urunler?aktif=true`
  - `useSiparisGuncelle` → `PUT /satis-siparisleri/{id}`
  - `useSiparisOlustur` → `POST /satis-siparisleri`

#### `frontend/src/modules/satis/SiparisPim.tsx`

> Satış siparişi durum pimi (nokta + etiket; renk tek başına anlam taşımaz).

## `/uretim-plani` — Üretim planı

İzin: `planlama:oku` · Modül: `planlama` · Bileşen: `UretimPlani`

### `frontend/src/modules/planlama/UretimPlani.tsx`

> Üretim planı (S30, ADR-0049) — sonlu kapasite çizelgesi. Açık iş emirleri makine başına vardiya pencerelerine teslim tarihine göre (EDD) yerleştirilir; planlamacı süreyi ve sırayı elle düzeltebilir. Ekran üç katman: Gantt (makine satırları, vardiya bantları, "şimdi" çizgisi, duruma göre renkli çubuklar), günlük yük ızgarası ve erişilebilir iş sırası tablosu. Çubuk tıklanınca/Enter ile plan girdisi çekmecesi açılır.

- **Yetkiye bağlı:** `planlama:yaz`
- **KPI:** Planlanan iş · Teslimi gecikecek · Kapasite aşımı · Süresi bilinmeyen
- **Sütunlar:** Makine (`makine`) · İş emri (`is`) · Öncelik (`oncelik`) · Süre (`sure`) · Başlangıç (`baslangic`) · Bitiş (`bitis`) · Teslim (`hedef`) · Plan durumu (`durum`)
- **Panel ve bölüm:** Üretim planı · Makine çizelgesi · Günlük yük · İş sırası
- **Gösterilen alan:** Makine · Durum · Öncelik · Plan · Teslim · Süre · Plan durumu
- **Süzgeç ve denetim:** DatePicker: Çizelgenin ilk günü · Segmented: Ufuk · Select: Makine
- **Sekme ve seçenek:** {{n}} gün · {m.kod} · {m.ad}
- **Düğme ve bağlantı:** Vardiyaları tanımla [→ /vardiyalar] · Planı kaydet [submit] · Otomatiğe döndür [kapalı: `satir.sure_kaynagi !== 'elle' && satir.elle_sira == null`]
- **Pencere ve onay:** çekmece: {satir.kod} · {satir.baslik}

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `sure_dk` | Süre (dakika) | InputNumber (min=1, max=86400, suffix=dk, step=15) |  | Boş bırakırsanız süre çevrim verisinden tahmin edilir. |
| `elle_sira` | Sıra | InputNumber (min=1, max=10000) |  | Küçük sayı önce işlenir. Boş bırakırsanız teslim tarihine göre sıralanır. |

- **Durum ve görsel öğe:** OzetSerit · Alert: Tanımlı vardiya yok; çizelge 08:00–16:00 tek vardiya varsayılarak hesaplandı. — Vardiyaları tanımla · Alert: {{n}} iş, hiçbir sırayla teslim tarihine yetişmiyor — Bu makinelerde süre teslim tarihine kadarki vardiya kapasitesini aşıyor. Sırayı değiştirmek yetmez: fazla mesai, başka makine ya da yeni teslim tarihi gerekir. · Skeleton · OkunduysaBos · Empty: Bu aralıkta planlanacak açık iş emri yok. · Alert: Planı değiştirmek için planlama yetkisi gerekir.
- **API:**
  - `useMakineSecenekleri` → `GET /makineler?siralama=kod&yon=asc`
  - `useCizelge` → `GET /planlama/cizelge?{toString}`
  - `usePlanGirdisi` → `PUT /is-emirleri/{isEmriId}/plan`

Ortak parçalar (sonraki bölümde): `rozetler`

## `/durus-kayitlari` — Vardiya & Duruş

İzin: `uretim:oku` · Modül: `uretim` · Bileşen: `DurusEkrani`

### `frontend/src/modules/durus/DurusEkrani.tsx`

> Vardiya & Duruş yönetimi (S24) — dört görünüm tek çalışma alanında: kayıtlar (sunucu-taraflı tablo) · pareto (neden 80/20 grafiği + kırılım tablosu) · neden kataloğu · vardiya tanımları. KPI şeridi pareto verisinden türetilir (son N gün toplam duruş, plansız payı, en büyük neden).

- **Yetkiye bağlı:** `uretim:yaz`
- **KPI:** Toplam duruş ({{gun}} gün) · Plansız payı · En büyük neden · Aktif vardiya
- **Sütunlar:** Makine (`makine_id`) · Neden (`neden_id`) · Başlangıç (`baslangic`) · Bitiş (`bitis`) · Süre (dk) (`sure_dk`) · Açıklama (`aciklama`) · Neden (`ad`) · Sınıf (`sinif`) · Aktif (`aktif`) · Vardiya adı (`ad`) · Saat aralığı (`aralik`) · Aktif (`aktif`) · Neden (`neden`) · Sınıf (`sinif`) · Süre (dk) (`toplam_dk`) · Pay (`yuzde`) · Kümülatif (`kumulatif_yuzde`)
- **Panel ve bölüm:** Vardiya & Duruş · Duruş nedeni paretosu (80/20)
- **Süzgeç ve denetim:** Switch: Aktif · Segmented: Görünüm · Select: Makine · Select: Neden · Segmented: Süzgeç
- **Sekme ve seçenek:** (Planlı · Plansız) · Kayıtlar · Pareto · Nedenler · Vardiyalar · 7 gün · 30 gün · 90 gün
- **Düğme ve bağlantı:** Yeni duruş · Yeni neden · Yeni vardiya
- **Pencere ve onay:** pencere: Yeni neden · pencere: Yeni vardiya

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `ad` | Neden | Input | zorunlu, max 100 |  |
| `sinif` | Sınıf | Select | zorunlu |  |
| `ad` | Vardiya adı | Input (placeholder=ör. Gündüz) | zorunlu, max 50 |  |
| `aralik` | Saat aralığı | TimePicker.RangePicker | zorunlu | Gece vardiyasında bitiş ertesi güne sarkabilir (ör. 00:00–08:00). |

- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · OzetSerit · SunucuTablo · EGrafik
- **API:**
  - `useMakineSecenekleri` → `GET /makineler?siralama=kod&yon=asc`
  - `useDurusKayitlari` → `GET /durus-kayitlari`
  - `useDurusNedenleri` → `GET /durus-nedenleri`
  - `useDurusNedeniGuncelle` → `PATCH /durus-nedenleri/{id}`
  - `useDurusNedeniOlustur` → `POST /durus-nedenleri`
  - `useDurusPareto` → `GET /durus/pareto?gun={gun}`
  - `useVardiyaGuncelle` → `PATCH /vardiyalar/{id}`
  - `useVardiyalar` → `GET /vardiyalar`
  - `useVardiyaOlustur` → `POST /vardiyalar`

Ortak parçalar (sonraki bölümde): `DurusKaydiFormu`

## `/vardiyalar` — DurusEkrani

İzin: `uretim:oku` · Modül: `uretim` · Bileşen: `DurusEkrani`

Aynı bileşen yukarıda anlatıldı (`frontend/src/modules/durus/DurusEkrani.tsx`).

## `/urunler` — Ürünler & Reçete

İzin: `uretim:oku` · Modül: `uretim` · Bileşen: `UrunListesi`

### `frontend/src/modules/urun/UrunListesi.tsx`

> Ürün kartları listesi (S24) — sunucu-taraflı tablo + yeni ürün formu + reçete (BOM) düzenleme çekmecesi. Reçetesi olan ürün iş emrine bağlanınca kapanışta BOM patlatma stok tüketir (arka plan bilgisi ``urun.alt`` metninde).

- **Yetkiye bağlı:** `uretim:yaz`
- **Sütunlar:** Ürün kodu (`kod`) ↕ · Ürün adı (`ad`) ↕ · Birim (`birim`) · Açıklama (`aciklama`) · Aktif (`aktif`)
- **Panel ve bölüm:** Ürünler & Reçete
- **Süzgeç ve denetim:** Switch: Aktif · Select: Aktif
- **Sekme ve seçenek:** Aktif · Pasif
- **Düğme ve bağlantı:** Reçete · Yeni ürün
- **Pencere ve onay:** pencere: Yeni ürün

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `kod` | Ürün kodu | Input (placeholder=ör. URN-001) | zorunlu, max 50 |  |
| `ad` | Ürün adı | Input | zorunlu, max 200 |  |
| `birim` | Birim | Select | zorunlu |  |
| `aciklama` | Açıklama | Input.TextArea (maxLength=1000) |  |  |

- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · SunucuTablo
- **API:**
  - `useUrunGuncelle` → `PATCH /urunler/{id}`
  - `useUrunler` → `GET /urunler`
  - `useUrunOlustur` → `POST /urunler`

#### `frontend/src/modules/urun/ReceteCekmecesi.tsx`

> Reçete (BOM) düzenleme çekmecesi — kalem listesi yerelde düzenlenir, "Kaydet" **replace-all** PUT atar (backend mükerrer malzemeyi 422 ile reddeder; burada da seçenek listesinden eklenmiş malzemeler düşürülerek yapısal önlenir).

- **Yetkiye bağlı:** `uretim:yaz` · `stok:oku`
- **Sütunlar:** Malzeme (`malzeme`) · Miktar / birim (`miktar`)
- **Süzgeç ve denetim:** InputNumber: Miktar · Select: Malzeme seçin
- **Sekme ve seçenek:** {m.kod} · {m.ad}
- **Düğme ve bağlantı:** Sil [tehlikeli] · Kaydet [kapalı: `!recete`] · Ekle [kapalı: `seciliMalzeme === undefined`]
- **Pencere ve onay:** çekmece: Reçete (BOM) —
- **Durum ve görsel öğe:** OkunduysaBos · Empty: Reçete kalemi yok. Malzeme ekleyin.
- **API:**
  - `useMalzemeSecenekleri` → `GET /malzemeler`
  - `useRecete` → `GET /urunler/{urunId}/recete`
  - `useReceteKaydet` → `PUT /urunler/{urunId}/recete`

## `/izlenebilirlik` — İzlenebilirlik

İzin: `uretim:oku` · Modül: `uretim` · Bileşen: `IzlenebilirlikSayfasi`

### `frontend/src/modules/uretim/IzlenebilirlikSayfasi.tsx`

> Lot izlenebilirliği (S24) — lot numarası girilir, tek uçtan ileri/geri zincir gelir: geri izleme = lotu üreten iş emirleri + BOM'la tüketilen malzemeler; ileri izleme = makine bazında üretim kayıtları. KPI şeridi zincirden türetilir.

- **KPI:** İş emri · Toplam üretim · Sağlam oranı · Tüketilen malzeme
- **Sütunlar:** Kod (`kod`) · Durum (`durum`) · Miktar (`miktar`) · Malzeme (`malzeme`) · Miktar (`miktar`) · Kod (`is_emri_kod`) · Makine (`makine_kod`) · Toplam adet (`toplam_adet`) · Sağlam adet (`saglam_adet`) · Son kayıt (`son_zaman`)
- **Panel ve bölüm:** İzlenebilirlik · İş emirleri (geri izleme) · Tüketilen malzemeler · Üretim kayıtları (ileri izleme)
- **Süzgeç ve denetim:** Input.Search: Lot numarası girin (ör. LOT-2026-001)
- **Durum ve görsel öğe:** okunamadı hâli var · BosDurum: Lot sorgusu bekleniyor — Bir lot numarası girin; iş emirleri, üretim kayıtları ve tüketilen malzemeler tek zincirde listelenir. · BosDurum: Bir şeyler ters gitti — Zincir getirilemedi. Lot numarasını denetleyin. · OzetSerit · Empty: Bu lota bağlı iş emri yok. · Empty: BOM tüketimi kaydı yok. · Empty: Bu lota bağlı üretim kaydı yok.
- **API:**
  - `useIzlenebilirlik` → `GET /izlenebilirlik?lot={encodeURIComponentlot}`

Ortak parçalar (sonraki bölümde): `rozetler`

## `/ikiz` — Dijital ikiz

İzin: `uretim:oku` · Modül: `uretim` · Bileşen: `IkizSayfasi`

### `frontend/src/modules/ikiz/IkizSayfasi.tsx`

> Dijital ikiz — tesis şeması (SVG) + coğrafi harita (S-VB) üzerinde canlı makine durumu. Görünüm modu: düğüme tıkla → yan panelde detay (durum, pencere OEE'si, üretim, bölge). "Harita" sekmesi koordinatı olan makineleri OSM üzerinde durum LED renginde gösterir. Düzenleme modu (`uretim:yaz`): düğümleri sürükle-taşı, paletten yerleştir, × ile kaldır, Kaydet → `PUT /ikiz/yerlesim` (replace-all). Canlılık: WS olayları `['ikiz']` sorgusunu geçersizleştirir (olayIsle), sürükleme matematiği saf `sunum.ts`'tedir.

- **Yetkiye bağlı:** `uretim:yaz`
- **Panel ve bölüm:** Dijital ikiz · Yerleşmemiş makineler
- **Gösterilen alan:** Ad · Durum · OEE (24s) · Üretim (24s) · Son veri · Bölge
- **Süzgeç ve denetim:** Segmented: Görünüm
- **Sekme ve seçenek:** Şema · Harita
- **Düğme ve bağlantı:** İptal · Kaydet · Kiosk modu · Düzenle [kapalı: `!data`] · Düzenle · Kapat · Makine sayfası [→ /makineler/${seciliDugum.makine_id}]
- **Durum ve görsel öğe:** Spin · OkunduysaBos · BosDurum: Şemada makine yok — Düzenleme moduna geçip makineleri şemaya yerleştirin. · BosDurum: Detay için şemadaki bir makineye tıklayın
- **Gider:** `/kiosk`
- **API:**
  - `useIkizDurum` → `GET /ikiz/durum?saat={saat}`
  - `useYerlesimKaydet` → `PUT /ikiz/yerlesim`

#### `frontend/src/modules/ikiz/IkizHarita.tsx`

> Coğrafi site haritası (S-VB) — koordinatı olan makineler OSM karo katmanı üzerinde durum LED renginde işaretlenir (ikiz LED dili birebir). İşaretçi tıklama detay panelini besler (şema sekmesiyle aynı seçim akışı). Koordinatsız makineler yalnız SVG şema sekmesinde görünür. Karo katmanı dev'de public OSM'dir; prod'da tenant gizliliği için self-host/ücretli karo kararı ADR-0021'de not edilmiştir.

## `/saha/cihazlar` — Saha cihazları

İzin: `saha:oku` · Modül: `saha` · Bileşen: `CihazListesi`

### `frontend/src/modules/saha/CihazListesi.tsx`

> Saha cihazları çalışma alanı — KPI şeridi (kayıtlı cihaz + çevrimiçi + bugün ölçüm + protokol türü; `/saha/ozet`) + zengin tablo (varlık hücre + protokol pimi + **çevrimiçi/çevrimdışı pimi** son görülme <5dk) + canlı ``son_gorulme``. Salt-okunur (MES/SCADA entegrasyon görünümü).

- **KPI:** Kayıtlı cihaz · Çevrimiçi · Bugün ölçüm · Protokol türü
- **Sütunlar:** Ad (`ad`) ↕ · Protokol (`protokol`) ↕ · Durum (`cevrimici`) · Son görülme (`son_gorulme`) ↕
- **Panel ve bölüm:** Saha cihazları
- **Gösterilen alan:** (Simülasyon · OPC-UA · Modbus) · Çevrimiçi / Çevrimdışı
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · OzetSerit · SunucuTablo
- **API:**
  - `useCihazlar` → `GET /saha/cihazlar`
  - `useSahaOzet` → `GET /saha/ozet`

## `/malzemeler` — Malzemeler

İzin: `stok:oku` · Modül: `stok` · Bileşen: `MalzemeListesi`

### `frontend/src/modules/stok/MalzemeListesi.tsx`

> Malzemeler çalışma alanı — KPI şeridi (stok özeti) + Liste/Analiz. Liste: malzeme varlık hücresi (kod + ad + birim) · bakiye (mono) · stok seviye mini-bar'ı (bakiye vs min/kritik eşikleri, semantik renk) · seviye pimi · ⋯ (detay / hareket ekle). Analiz: stok seviye donut'u.

- **Yetkiye bağlı:** `stok:yaz`
- **KPI:** Toplam kalem · Kritik altında · Min altında · Bugünkü hareket
- **Sütunlar:** Ad (`kod`) ↕ · Mevcut (`mevcut_miktar`) ↕ · Seviye (`seviye`) · Kritik eşik (`kritik_stok`) · Durum (`aktif`) · (başlıksız) (`aksiyon`)
- **Panel ve bölüm:** Malzemeler · Stok seviye dağılımı
- **Gösterilen alan:** (Normal · Min altı · Kritik altı) · Aktif / Pasif
- **Süzgeç ve denetim:** Görünüm geçişi `['liste', 'analiz']`
- **Düğme ve bağlantı:** Detay · Yeni malzeme
- **Menü ve satır eylemi:** Detay · Stok hareketi
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · OzetSerit · SunucuTablo · EGrafik
- **Gider:** `/malzemeler/{id}`
- **API:**
  - `useMalzemeler` → `GET /malzemeler`
  - `useStokOzet` → `GET /stok/ozet`

Ortak parçalar (sonraki bölümde): `MalzemeFormu`, `StokHareketFormu`

## `/malzemeler/:id` — MalzemeDetay

İzin: `stok:oku` · Modül: `stok` · Bileşen: `MalzemeDetay`

### `frontend/src/modules/stok/MalzemeDetay.tsx`

> Malzeme detayı — zengin stok kontrol paneli. Stok KPI şeridi (mevcut/kritik eşik/giriş/çıkış) + stok seviyesi göstergesi (mevcut, kritik & min eşik işaretli bar + seviye pimi) + bakiye trendi (alan grafiği) + hareket kırılımı (giriş/çıkış/düzeltme donut) + zenginleştirilmiş hareket tablosu (tür pimi + miktar/bakiye). ``stok:yaz`` ile "stok hareketi" ve "düzenle" açılır; canlı invalidate.

- **Yetkiye bağlı:** `stok:yaz`
- **KPI:** Mevcut · Kritik eşik · Giriş · Çıkış
- **Sütunlar:** Hareket türü (`tur`) · Miktar (`miktar`) · Sonraki bakiye (`bakiye_sonrasi`) · Açıklama (`aciklama`) · Son hareketler (`olusturma_tarihi`)
- **Panel ve bölüm:** KRİTİK · Seviye · Sonraki bakiye · Stok seviye dağılımı · Son hareketler
- **Gösterilen alan:** (Normal · Min altı · Kritik altı) · `stok.${v}`
- **Düğme ve bağlantı:** Geri · Etiket · Düzenle · Stok hareketi
- **Bildirim:** error: Etiket indirilemedi
- **Durum ve görsel öğe:** okunamadı hâli var · sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · Skeleton · DetayBekliyor · Result: Malzeme yok · OzetSerit · EGrafik · SunucuTablo
- **Gider:** `/malzemeler`
- **API:**
  - `etiketIndir` → `GET /malzemeler/{malzemeId}/etiket.pdf?adet={adet}`
  - `useMalzeme` → `GET /malzemeler/{id}`
  - `useStokHareketleri` → `GET /stok-hareketleri`
  - `useStokHareketSerisi` → `GET /stok-hareketleri?malzeme_id={malzemeId}&sayfa=1&adet={adet}`

Ortak parçalar (sonraki bölümde): `MalzemeFormu`, `StokHareketFormu`

## `/stok/kritik` — Kritik stok

İzin: `stok:oku` · Modül: `stok` · Bileşen: `KritikStok`

### `frontend/src/modules/stok/KritikStok.tsx`

> Kritik stok — uyarı-odaklı ekran: üstte özet `UyariKarti` ("N kalem kritik altında"), altında kritik-sıralı zengin tablo (malzeme varlık hücresi + stok mini-bar) + satırdan tek-tık satınalma talebi CTA. Veri ``/stok/kritik`` (sayfasız; backend tüm kritikleri döner).

- **Yetkiye bağlı:** `satinalma:yaz`
- **Sütunlar:** Ad (`ad`) · Mevcut (`mevcut_miktar`) · Kritik eşik (`kritik_stok`) · (başlıksız) (`aksiyon`)
- **Panel ve bölüm:** Kritik stoktaki malzemeler · Kritik altında
- **Düğme ve bağlantı:** Satınalma talepleri
- **Durum ve görsel öğe:** OkunduysaBos · BosDurum: Kritik stok yok
- **Gider:** `/satinalma-talepleri`
- **API:**
  - `useKritikStok` → `GET /stok/kritik`

## `/depolar` — Depolar

İzin: `stok:oku` · Modül: `stok` · Bileşen: `DepoBakiye`

### `frontend/src/modules/stok/DepoBakiye.tsx`

> Depolar & bakiyeler (S25-A, ADR-0024): solda depo → lokasyon ağacı (dolu kalem sayısıyla), sağda seçili lokasyonun lot kırılımlı bakiye tablosu. Satırdan "Transfer" iki bacaklı transfer penceresini açar; toplam bakiye değişmez, lokasyonlar arası taşınır.

- **Yetkiye bağlı:** `stok:yaz`
- **KPI:** Depo · Lokasyon · Dolu kalem · Açık sayım
- **Sütunlar:** Malzeme (`malzeme`) · Lokasyon (`lok`) · Lot (`lot_no`) · Miktar (`miktar`) · (başlıksız) (`aksiyon`)
- **Panel ve bölüm:** Depolar ve bakiyeler · Depo ve lokasyonlar · Seçili lokasyonun bakiyesi / Tüm lokasyonların bakiyesi
- **Sekme ve seçenek:** {l.depoKod} / {l.kod} · {l.ad} · {d.kod} · {d.ad}
- **Düğme ve bağlantı:** /  · {b.lot_no} [→ /malzemeler/${b.malzeme_id}] · Transfer · Sayımlar [→ /sayimlar] · Sayımlar · Lokasyon ekle · Tüm lokasyonları göster
- **Pencere ve onay:** pencere: Lokasyonlar arası transfer · pencere: Lokasyon ekle

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `hedef` | Hedef lokasyon | Select | zorunlu |  |
| `miktar` | Miktar | InputNumber (min=0.001, suffix=transferSatir.birim, step=1) | zorunlu, özel denetim |  |
| `aciklama` | Açıklama | Input (maxLength=500) |  |  |
| `depo_id` | Depo | Select | zorunlu |  |
| `kod` | Kod | Input (maxLength=40, placeholder=RAF-A-01) | zorunlu |  |
| `ad` | Ad | Input (maxLength=120) | zorunlu |  |

- **Bildirim:** success: Transfer yapıldı · success: Lokasyon eklendi
- **Durum ve görsel öğe:** OzetSerit · OkunduysaBos · BosDurum: Bu görünümde stok yok — Stok girişi yapıldığında bakiye burada lokasyon ve lot kırılımıyla görünür.
- **API:**
  - `useBakiyeler` → `GET /stok-bakiyeleri` : ''}`
  - `useDepolar` → `GET /depolar`
  - `useLokasyonOlustur` → `POST /lokasyonlar`
  - `useSayimlar` → `GET /sayimlar`
  - `useTransfer` → `POST /stok-transferleri`

## `/sayimlar` — Sayımlar

İzin: `stok:oku` · Modül: `stok` · Bileşen: `SayimListesi`

### `frontend/src/modules/stok/SayimListesi.tsx`

> Sayım oturumları (S25-A): lokasyon başına sayım aç → satırları say → onaya gönder → onay (ayrı izin, sayanla onaylayan farklı). Onayda farklar DELTA olarak uygulanır (ADR-0024 §1).

- **Yetkiye bağlı:** `stok:yaz`
- **Sütunlar:** Sayım (`kod`) · Lokasyon (`lokasyon_kod`) · Durum (`durum`) · Satır (`satir`) · Fark (`fark_sayisi`) · Açılış (`olusturma_tarihi`)
- **Panel ve bölüm:** Stok sayımları
- **Sekme ve seçenek:** {d.kod} / {l.kod} · {l.ad}
- **Düğme ve bağlantı:** Yeni sayım
- **Pencere ve onay:** pencere: Yeni sayım

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `lokasyon_id` | Lokasyon | Select | zorunlu |  |
| `aciklama` | Açıklama | Input (maxLength=500) |  |  |

- **Bildirim:** success: {{kod}} açıldı
- **Durum ve görsel öğe:** OkunduysaBos · BosDurum: Henüz sayım yok — Bir lokasyon için sayım açın; satırları telefondan da girebilirsiniz.
- **Gider:** `/sayimlar/{id}`
- **API:**
  - `useDepolar` → `GET /depolar`
  - `useSayimAc` → `POST /sayimlar`
  - `useSayimlar` → `GET /sayimlar`

## `/sayimlar/:id` — SayimDetay

İzin: `stok:oku` · Modül: `stok` · Bileşen: `SayimDetay`

### `frontend/src/modules/stok/SayimDetay.tsx`

> Sayım detayı (S25-A): telefonda sayım için büyük dokunma hedefli satır girişi; fark sütunu semantik renkli (eksik kırmızı, fazla yeşil). Sistem miktarı satır ilk yazıldığı anın görüntüsüdür; onayda fark o andan bu yana yapılan hareketlerin ÜSTÜNE eklenir (ADR-0024 §1).

- **Yetkiye bağlı:** `stok:yaz` · `stok:duzeltme`
- **Sütunlar:** Malzeme (`m`) · Sistem (`sistem_miktari`) · Sayılan (`sayilan_miktar`) · Fark (`fark`)
- **Panel ve bölüm:** … (Açık · Onay bekliyor · Onaylandı · İptal) · Sayılan miktarı gir · Sayım satırları
- **Sekme ve seçenek:** {m.kod} · {m.ad}
- **Düğme ve bağlantı:** Sayımlara dön [→ /sayimlar] · Satırı kaydet [submit] · Onaya gönder [kapalı: `(s?.satirlar.length ?? 0) === 0`] · Farkları uygula · Sayımı iptal et [tehlikeli]
- **Pencere ve onay:** onay: {{sayi}} farklı satır mevcut bakiyeye eklenecek. Onaylıyor musunuz? · onay: Sayım iptal edilsin mi? Hiçbir fark uygulanmaz.

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `malzeme_id` | Malzeme | Select | zorunlu |  |
| `sayilan_miktar` | Sayılan | InputNumber (min=0, suffix=(malzemeler.data ?? []).find((m) => m.i…) | zorunlu |  |

- **Bildirim:** success: Satır kaydedildi · success: Sayım onaya gönderildi · success: Farklar uygulandı
- **Durum ve görsel öğe:** okunamadı hâli var · DetayBekliyor · BosDurum: Sayım bulunamadı · Alert: Onayda her satırın farkı (sayılan − satır açıldığındaki sistem miktarı) mevcut bakiyeye eklenir; sayım sürerken yapılan giriş ve çıkışlar korunur. Onaylayan, sayımı açan kişiden farklı olmalıdır. · BosDurum: Henüz satır yok
- **API:**
  - `useMalzemeSecenekleri` → `GET /malzemeler`
  - `useSayim` → `GET /sayimlar/{id}`
  - `useSayimAksiyon` → `POST /sayimlar/{id}/{aksiyon}`
  - `useSayimSatirYaz` → `PUT /sayimlar/{id}/satirlar`

## `/satinalma-talepleri` — Satınalma talepleri

İzin: `satinalma:oku` · Modül: `stok` · Bileşen: `SatinalmaTalepListesi`

### `frontend/src/modules/stok/SatinalmaTalepListesi.tsx`

> Satınalma talepleri çalışma alanı — KPI şeridi + Liste / Board (onay akışı) görünüm geçişi. Board kolonları = taslak → onay bekliyor → onaylandı / reddedildi (iptal gösterilmez); kart tıkla → detay çekmecesi (onay/ret orada, ``satinalma:onay`` görev ayrımı). KPI /satinalma/ozet.

- **Yetkiye bağlı:** `satinalma:yaz`
- **Adres parametresi:** `kayit`
- **KPI:** Onay bekleyen · Taslak · Onaylandı · Reddedildi · (Taslak · Onay bekliyor · Onaylandı · Reddedildi · İptal · Durum güncellendi)
- **Sütunlar:** Kod (`kod`) ↕ · Başlık (`baslik`) ↕ · Durum (`durum`) · Oluşturma (`olusturma_tarihi`)
- **Panel ve bölüm:** Satınalma talepleri
- **Süzgeç ve denetim:** Görünüm geçişi `['liste', 'pano']`
- **Düğme ve bağlantı:** Yeni talep
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · OzetSerit · SunucuTablo · Skeleton · Empty: Bir şeyler ters gitti · KanbanPano
- **API:**
  - `useSatinalmaOzet` → `GET /satinalma/ozet`
  - `useTalepler` → `GET /satinalma-talepleri`
  - `useTalepPano` → `GET /satinalma-talepleri?siralama=id&yon=desc`

#### `frontend/src/modules/stok/SatinalmaTalepDetay.tsx`

> Satınalma talebi detayı (Drawer) — künye + durum rozeti + kalem tablosu + tahmini toplam. Aksiyon butonları ``gecerliHedefler(durum)`` ∩ kullanıcı izni ile filtrelenir (görev ayrımı): ``onayla``/``reddet`` yalnız ``satinalma:onay`` varsa görünür. Reddet ``red_nedeni`` sorar. Onaylı talepten ``satinalma:yaz`` ile sipariş açılır (S25-B); açık siparişi varsa bağlantı gösterilir.

- **Yetkiye bağlı:** `satinalma:oku` · `satinalma:yaz` · `a.izin`
- **Sütunlar:** Malzeme (`malzeme_id`) · Miktar (`miktar`) · Tahmini birim fiyat (`tahmini_birim_fiyat`)
- **Gösterilen alan:** Başlık · Tahmini toplam · Red nedeni · Sipariş
- **Düğme ve bağlantı:** Sipariş aç · `a.etiket` [tehlikeli]
- **Pencere ve onay:** çekmece: `talep?.kod` · pencere: {{kod}} talebinden sipariş aç · pencere: Talebi reddet

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `tedarikci_firma_id` | Tedarikçi | Select | zorunlu | Tedarikçi tipinde firma yok. CRM’den ekleyin. |
| `beklenen` | Beklenen teslim | DatePicker |  |  |
| `tolerans` | Fazla teslim payı (%) | InputNumber (min=0, max=100, suffix=%) |  | Kümülatif teslim, sipariş miktarını bu oranda aşabilir. Varsayılan 0: katı. |
| `aciklama` | Açıklama | Input (maxLength=1000) |  |  |

- **Bildirim:** success: Sipariş {{kod}} açıldı
- **Durum ve görsel öğe:** DetayBekliyor
- **Gider:** `/satinalma-siparisleri/{id}`
- **API:**
  - `useTalep` → `GET /satinalma-talepleri/{id}`
  - `useTalepDurumAksiyon` → `POST /satinalma-talepleri/{id}/{aksiyon}`
  - `useSiparisler` → `GET /satinalma-siparisleri` : ''}`
  - `useSiparisOlustur` → `POST /satinalma-siparisleri`
  - `useTedarikciler` → `GET /firmalar?tip=tedarikci`

#### `frontend/src/modules/stok/SatinalmaTalepFormu.tsx`

> Satınalma talebi oluşturma formu (modal) — dinamik çok-kalemli ``Form.List``. Her kalem: malzeme (Select), miktar, birim, tahmini birim fiyat.

- **Sekme ve seçenek:** {m.kod} — {m.ad}
- **Düğme ve bağlantı:** Kalem ekle
- **Pencere ve onay:** pencere: Yeni talep

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `baslik` | Başlık | Input | zorunlu |  |
| `[alan.name, malzeme_id]` | — | Select (placeholder=Malzeme) | zorunlu |  |
| `[alan.name, miktar]` | — | InputNumber (min=0.001, placeholder=Miktar) | zorunlu |  |
| `[alan.name, birim]` | — | Select | zorunlu |  |
| `[alan.name, tahmini_birim_fiyat]` | — | InputNumber (min=0, placeholder=Tahmini birim fiyat) |  |  |

- **API:**
  - `useMalzemeSecenekleri` → `GET /malzemeler`
  - `useTalepOlustur` → `POST /satinalma-talepleri`

#### `frontend/src/modules/stok/rozetler.tsx`

> Satınalma talebi durum rozeti (renk + i18n etiket). AntD Tag tabanlı.

## `/finans` — Finans özeti

İzin: `finans:oku` · Modül: `finans` · Bileşen: `FinansPano`

### `frontend/src/modules/finans/FinansPano.tsx`

> Finans özeti — KPI şeridi, alacak/borç yaşlandırması (vade yaşına göre yığın çubuk + en büyük açık alacaklar) ve üretim malzeme maliyeti (kapanan iş emirleri; fiyatı olmayan kalem 0 diye sayılmaz, işaretlenir).

- **KPI:** Açık alacak · Açık borç · Vadesi geçen alacak · Bu ay satış · Bu ay tahsilat · Onay bekleyen
- **Sütunlar:** Firma (`firma_ad`) · Vadesi gelmemiş (`vadesi_gelmemis`) · Vadesi geçmiş (`vadesi_gecmis`) · 90+ gün (`gun_90_ustu`) · Toplam (`toplam`) · İş emri (`is_emri_kod`) · Kapanış (`kapanis_tarihi`) · Miktar (`miktar`) · Malzeme maliyeti (`malzeme_maliyeti`) · Birim maliyet (`birim_maliyet`) · Malzeme (`malzeme_ad`) · Miktar (`miktar`) · Birim fiyat (`birim_fiyat`) · Tutar (`tutar`)
- **Panel ve bölüm:** Finans özeti · Vade yaşına göre açık tutar · En büyük açık alacaklar · Üretim malzeme maliyeti
- **Gösterilen alan:** Açık alacak {{alacak}}, açık borç {{borc}}; vade yaşına göre dağılım
- **Süzgeç ve denetim:** Segmented: Süzgeç
- **Sekme ve seçenek:** Son {{n}} gün
- **Durum ve görsel öğe:** OzetSerit · Skeleton · OkunduysaBos · Empty: Açık fatura yok · EGrafik: Açık alacak {{alacak}}, açık borç {{borc}}; vade yaşına göre dağılım · Alert: Bazı malzemelerin satınalma fiyatı yok; bu iş emirlerinin maliyeti eksik (*) ve birim maliyet hesaplanmadı.
- **Gider:** `/faturalar?firma={firma_id}`
- **API:**
  - `useFinansOzet` → `GET /finans/ozet`
  - `useMaliyet` → `GET /finans/maliyet?gun={gun}`
  - `useYaslandirma` → `GET /finans/yaslandirma`

## `/faturalar` — Faturalar

İzin: `finans:oku` · Modül: `finans` · Bileşen: `FaturaListesi`

### `frontend/src/modules/finans/FaturaListesi.tsx`

> Faturalar — KPI şeridi + tür/durum/vade süzgeçli sunucu tablosu + detay çekmecesi + form. ``?kayit=<id>`` derin bağlantısı (Onaylarım, arama, bildirim) detayı doğrudan açar.

- **Yetkiye bağlı:** `finans:yaz` · `crm:oku`
- **Adres parametresi:** `kayit`
- **KPI:** Açık alacak · Açık borç · Vadesi geçen alacak · Onay bekleyen
- **Sütunlar:** No (`kod`) ↕ · Firma (`firma_ad`) · Durum (`durum`) · Fatura tarihi (`fatura_tarihi`) ↕ · Vade (`vade_tarihi`) ↕ · Genel toplam (`genel_toplam`) ↕ · Açık (`acik_tutar`)
- **Panel ve bölüm:** Faturalar
- **Süzgeç ve denetim:** Segmented: Süzgeç · Select: Durum · Checkbox: Yalnız vadesi geçen
- **Sekme ve seçenek:** Tümü · Satış · Alış · (Taslak · Onay bekliyor · Kesildi · Kapandı · İptal)
- **Düğme ve bağlantı:** Yeni fatura
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · OzetSerit · SunucuTablo
- **API:**
  - `useFirma` → `GET /firmalar/{id}`
  - `useFaturalar` → `GET /faturalar`
  - `useFinansOzet` → `GET /finans/ozet`

#### `frontend/src/modules/finans/FaturaDetay.tsx`

> Fatura detayı (Drawer): künye, durum çizelgesi, kalemler, toplamlar, ödemeler ve aksiyonlar. Aksiyonlar ``gecerliHedefler`` ∩ yetki ile gösterilir; kesme düğmesi faturayı hazırlayan kişide pasiftir ve nedenini söyler (görev ayrımı; sunucu da 403 döner).

- **Yetkiye bağlı:** `finans:yaz` · `finans:onay`
- **KPI:** (Taslak · Onay bekliyor · Kesildi · Kapandı · İptal) · İptal
- **Sütunlar:** # (`sira`) · Açıklama (`aciklama`) · Miktar (`miktar`) · Birim fiyat (`birim_fiyat`) · KDV (`kdv_orani`) · Tutar (`satir_tutari`)
- **Düğme ve bağlantı:** PDF · Düzenle · Onaya gönder · Faturayı kes [kapalı: `kendiFaturasi`] · Düzeltmeye iade et · Tahsilat gir / Ödeme gir · İptal et [tehlikeli]
- **Pencere ve onay:** çekmece: `f && ( <Space> <span className="sayisal">{f.kod}</span> <Fa…` · pencere: Faturayı düzeltmeye iade et / Kesilmiş faturayı iptal et
- **Bildirim:** error: PDF açılamadı; birazdan yeniden deneyin
- **Durum ve görsel öğe:** DetayBekliyor · Alert: Düzeltmeye iade edildi · Alert: İptal nedeni
- **API:**
  - `faturaPdfAc` → `GET /faturalar/{faturaId}/pdf`
  - `useFatura` → `GET /faturalar/{id}`
  - `useFaturaAksiyon` → `POST /faturalar/{id}/{aksiyon}`

#### `frontend/src/modules/finans/FaturaFormu.tsx`

> Fatura hazırlama/düzenleme formu (modal). Yeni taslak ya da iade edilmiş/taslak faturanın düzeltilmesi. Kalemler dinamik ``Form.List``; toplam canlı önizlenir (kayıtlı tutarı sunucu hesaplar, kural aynı: satır başına yuvarlama).

- **Süzgeç ve denetim:** Segmented
- **Sekme ve seçenek:** Satış · Alış · %{o}
- **Düğme ve bağlantı:** Kalemi sil [kapalı: `alanlar.length === 1`] · Kalem ekle
- **Pencere ve onay:** pencere: {{kod}} düzenle / Yeni fatura

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `tur` | Tür | Segmented (disabled=!!duzenlenen) |  |  |
| `firma_id` | Müşteri / Tedarikçi | Select (placeholder=Firma seçin) | zorunlu |  |
| `fatura_tarihi` | Fatura tarihi | DatePicker | zorunlu |  |
| `vade_gun` | Vade | InputNumber (min=0, max=365, suffix=gün) |  |  |
| `[alan.name, aciklama]` | — | Input (placeholder=Açıklama) | zorunlu |  |
| `[alan.name, miktar]` | — | InputNumber (min=0.001, placeholder=Miktar) | zorunlu |  |
| `[alan.name, birim]` | — | Select |  |  |
| `[alan.name, birim_fiyat]` | — | InputNumber (min=0, placeholder=Birim fiyat, step=0.01) | zorunlu |  |
| `[alan.name, kdv_orani]` | — | Select |  |  |
| `aciklama` | Not | Input.TextArea (maxLength=1000) |  |  |

- **Durum ve görsel öğe:** Alert: Düzeltmeye iade edildi
- **API:**
  - `useFirmaSecenekleri` → `GET /firmalar?siralama=ad&yon=asc`
  - `useFaturaGuncelle` → `PATCH /faturalar/{id}`
  - `useFaturaOlustur` → `POST /faturalar`

Ortak parçalar (sonraki bölümde): `FaturaPim`, `OdemeFormu`

## `/cari-hesaplar` — Cari hesaplar

İzin: `finans:oku` · Modül: `finans` · Bileşen: `CariHesaplar`

### `frontend/src/modules/finans/CariHesaplar.tsx`

> Cari hesaplar — firma bazında bakiye (pozitif: firma bize borçlu, negatif: biz borçluyuz), açık fatura ve vadesi geçen alacak; satır → ekstre çekmecesi (açılış + yürüyen bakiye).

- **Sütunlar:** Firma (`firma_ad`) · Bakiye (`bakiye`) · Açık fatura (`acik_fatura`) · Vadesi geçen alacak (`vadesi_gecen`) · Son hareket (`son_hareket`) · Tarih (`tarih`) · Açıklama (`aciklama`) · Borç (`borc`) · Alacak (`alacak`) · Bakiye (`bakiye_sonrasi`)
- **Panel ve bölüm:** Cari hesaplar
- **Süzgeç ve denetim:** Checkbox: Yalnız bakiyesi olanlar
- **Pencere ve onay:** çekmece: {{firma}} · ekstre / Ekstre
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · SunucuTablo · Empty: Bu dönemde hareket yok
- **API:**
  - `useCariler` → `GET /cari-hesaplar`
  - `useEkstre` → `GET /cari-hesaplar/{firmaId}/ekstre`

## `/odemeler` — Tahsilat & ödeme

İzin: `finans:oku` · Modül: `finans` · Bileşen: `Odemeler`

### `frontend/src/modules/finans/Odemeler.tsx`

> Tahsilat ve ödemeler — tür süzgeçli liste + yeni tahsilat / ödeme (ödeme ``finans:onay``).

- **Yetkiye bağlı:** `finans:yaz` · `finans:onay`
- **Sütunlar:** No (`kod`) · Tür (`tur`) · Firma (`firma_ad`) · Fatura (`fatura_kod`) · Tarih (`tarih`) · Yöntem (`yontem`) · Tutar (`tutar`)
- **Panel ve bölüm:** Tahsilat & ödeme
- **Süzgeç ve denetim:** Segmented: Süzgeç
- **Sekme ve seçenek:** Tümü · Tahsilat · Ödeme
- **Düğme ve bağlantı:** Yeni tahsilat · Yeni ödeme
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · SunucuTablo
- **API:**
  - `useOdemeler` → `GET /odemeler`

Ortak parçalar (sonraki bölümde): `FaturaPim`, `OdemeFormu`

## `/satinalma-siparisleri` — Satınalma siparişleri

İzin: `satinalma:oku` · Modül: `stok` · Bileşen: `SiparisListesi`

### `frontend/src/modules/stok/SiparisListesi.tsx`

> Satınalma siparişleri (S25-B): KPI şeridi (açık, kısmi, gecikmiş, eşleşmemiş hızlı kabul) + durum süzgeci + teslim ilerlemesi. Sipariş onaylı talepten açılır (talep çekmecesinde); eşleşmemiş hızlı kabuller ayrı kartta birikir (ADR-0024 §4b), resmî teslimde kendiliğinden düşer.

- **Yetkiye bağlı:** `stok:oku`
- **KPI:** Açık sipariş · Kısmi teslimde · Gecikmiş · Eşleşmemiş hızlı kabul
- **Sütunlar:** Sipariş (`kod`) · Tedarikçi (`tedarikci_ad`) · Durum (`durum`) · Teslim (`teslim_orani`) · Beklenen teslim (`beklenen_teslim_tarihi`) · Tutar (`toplam_tutar`) · İrsaliye no (`irsaliye_no`) · Miktar (`miktar`) · Bekliyor (`bekleyen_gun`)
- **Panel ve bölüm:** Satınalma siparişleri · Siparişe bağlanmamış hızlı kabuller
- **Süzgeç ve denetim:** Segmented: Süzgeç
- **Sekme ve seçenek:** Tümü / (Açık · Kısmi teslim · Tamamlandı · Kapatıldı · İptal)
- **Durum ve görsel öğe:** OzetSerit · OkunduysaBos · BosDurum: Henüz sipariş yok — Onaylanmış bir satınalma talebini açıp “Sipariş aç” ile başlayın.
- **Gider:** `/satinalma-siparisleri/{id}`
- **API:**
  - `useEslesmemisKabuller` → `GET /teslim-almalar/eslesmemis`
  - `useSiparisler` → `GET /satinalma-siparisleri` : ''}`

## `/satinalma-siparisleri/:id` — SiparisDetay

İzin: `satinalma:oku` · Modül: `stok` · Bileşen: `SiparisDetay`

### `frontend/src/modules/stok/SiparisDetay.tsx`

> Satınalma siparişi detayı (S25-B): kalem bazında sipariş / teslim / kalan, irsaliye geçmişi, teslim alma ve iade pencereleri. Teslim kısmi olabilir; aynı irsaliye ikinci kez stok yazmaz. Fazla teslim tolerans içindeyse işaretlenir, aşarsa sunucu 422 döner (ADR-0024 §3).

- **Yetkiye bağlı:** `stok:yaz` · `satinalma:yaz`
- **Sütunlar:** Malzeme (`malzeme`) · Sipariş (`miktar`) · Teslim alınan (`teslim`) · Birim fiyat (`birim_fiyat`) · Malzeme (`m`) · Miktar (`miktar`) · (başlıksız) (`isaret`)
- **Panel ve bölüm:** … · Kalemler · İrsaliye geçmişi
- **Gösterilen alan:** Tedarikçi · Beklenen teslim · Tutar · Teslim · Açıklama · Kapanış nedeni
- **Sekme ve seçenek:** {d.kod} / {l.kod} · {l.ad}
- **Düğme ve bağlantı:** Siparişlere dön [→ /satinalma-siparisleri] · Geri · Sipariş formu (PDF) · Siparişi iptal et [tehlikeli] · Siparişi kapat · Teslim al · İade et
- **Pencere ve onay:** onay: Sipariş iptal edilsin mi? Talep yeniden siparişe açılabilir. · pencere: {{kod}} · teslim al · pencere: İrsaliye {{irsaliye}} · iade · pencere: Kısmi siparişi kapat

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `irsaliye_no` | İrsaliye no | Input (maxLength=40) | zorunlu |  |
| `fiili_tarih` | Geliş zamanı | DatePicker | zorunlu | Malın fiziksel olarak geldiği an. Gelecek ve sipariş tarihinden önceki günler seçilemez. |
| `lokasyon_id` | Hedef lokasyon | Select (placeholder=ANA / GENEL) |  | Boş bırakılırsa ANA / GENEL lokasyonuna girer. |
| `[alan.name, id]` | — | Input |  |  |
| `[alan.name, miktar]` | — | InputNumber (min=0, suffix=k.birim) |  |  |
| `[alan.name, lot_no]` | — | Input (maxLength=60, placeholder=Lot) | özel denetim |  |
| `aciklama` | Açıklama | Input (maxLength=500) |  |  |
| `irsaliye_no` | İade irsaliyesi no | Input (maxLength=40) | zorunlu |  |
| `[alan.name, miktar]` | — | InputNumber (min=0, max=enFazla, disabled=enFazla <= 0, suffix=k.birim) |  |  |
| `aciklama` | İade nedeni | Input (maxLength=500) |  |  |
| `neden` | Kapanış nedeni | Input.TextArea (maxLength=500) | zorunlu, min 3 |  |

- **Bildirim:** error: Sipariş formu oluşturulamadı. · success: Sipariş iptal edildi · warning: En az bir kalemde miktar girin · success: İrsaliye {{irsaliye}} teslim alındı · success: İade kaydedildi; stoktan düşüldü · success: Sipariş kapatıldı
- **Durum ve görsel öğe:** okunamadı hâli var · DetayBekliyor · BosDurum: Sipariş bulunamadı · BosDurum: Henüz teslim yok — Mal geldiğinde “Teslim al” ile irsaliyeyi girin; kısmi teslim desteklenir.
- **Gider:** `/satinalma-siparisleri`
- **API:**
  - `useDepolar` → `GET /depolar`
  - `useIade` → `POST /teslim-almalar/{teslimId}/iade`
  - `useSiparis` → `GET /satinalma-siparisleri/{id}`
  - `useSiparisAksiyon` → `POST /satinalma-siparisleri/{siparisId}/{aksiyon}`
  - `useTeslimAl` → `POST /satinalma-siparisleri/{siparisId}/teslim-al`
  - `siparisPdfAc` → `GET /satinalma-siparisleri/{siparisId}/pdf`

## `/kalite-kontrolleri` — Kalite kontrol

İzin: `kalite:oku` · Modül: `kalite` · Bileşen: `KaliteKontrolListesi`

### `frontend/src/modules/kalite/KaliteKontrolListesi.tsx`

> Kalite kontrol çalışma alanı — KPI şeridi (geçti oranı + toplam/geçen kontrol + açık uygunsuzluk; `/kalite/ozet` yeniden kullanılır) + zengin tablo (sonuç pimi, tür, numune/uygunsuz, zaman) + sonuç filtresi. Denetim kayıtları salt-liste.

- **Yetkiye bağlı:** `kalite:yaz`
- **KPI:** Geçti oranı · Toplam kontrol · Geçen kontrol · Açık uygunsuzluk
- **Sütunlar:** Kod (`kod`) ↕ · Kontrol türü (`kontrol_turu`) · Sonuç (`sonuc`) ↕ · Numune adedi (`numune_adedi`) · Uygunsuz adet (`uygunsuz_adet`) · Zaman (`zaman`) ↕
- **Panel ve bölüm:** Kalite kontrol
- **Süzgeç ve denetim:** Select: Sonuç
- **Sekme ve seçenek:** (Geçti · Kaldı · Şartlı)
- **Düğme ve bağlantı:** Yeni kayıt
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · OzetSerit · SunucuTablo
- **API:**
  - `useKaliteKontroller` → `GET /kalite-kontrolleri`
  - `useKaliteOzet` → `GET /kalite/ozet`

#### `frontend/src/modules/kalite/KaliteKontrolFormu.tsx`

> Kalite kontrol kaydı oluşturma formu (modal). Sonuç zorunlu (gecti/kaldi/sartli); kontrol türü beyaz-listeden. Ölçüm/limit alanları opsiyonel InputNumber.

- **Sekme ve seçenek:** (Üretim · Giriş · Final) · (Geçti · Kaldı · Şartlı) · {m.kod} · {m.ad}
- **Pencere ve onay:** pencere: Yeni kayıt

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `kontrol_turu` | Kontrol türü | Select | zorunlu |  |
| `sonuc` | Sonuç | Select | zorunlu |  |
| `makine_id` | Makine | Select |  |  |
| `is_emri_id` | İş emri | InputNumber (min=1) |  |  |
| `olculen_deger` | Ölçülen değer | InputNumber |  |  |
| `alt_limit` | Alt limit | InputNumber |  |  |
| `ust_limit` | Üst limit | InputNumber |  |  |
| `numune_adedi` | Numune adedi | InputNumber (min=0) |  |  |
| `uygunsuz_adet` | Uygunsuz adet | InputNumber (min=0) |  |  |
| `aciklama` | Açıklama | Input.TextArea (maxLength=1000) |  |  |

- **API:**
  - `useKaliteMakineSecenekleri` → `GET /kalite/makine-secenekleri`
  - `useKontrolOlustur` → `POST /kalite-kontrolleri`

## `/uygunsuzluklar` — Uygunsuzluklar

İzin: `kalite:oku` · Modül: `kalite` · Bileşen: `UygunsuzlukListesi`

### `frontend/src/modules/kalite/UygunsuzlukListesi.tsx`

> Uygunsuzluk (CAPA) çalışma alanı — KPI şeridi + Liste / Board (6 kolonlu CAPA akışı) geçişi. Board: açık → kök neden → aksiyon planı → uygulama → doğrulama → kapandı (iptal gösterilmez; kolonlar min-genişlik + yatay kaydırma). Kart tıkla → detay çekmecesi (aşama geçişi + aksiyonlar).

- **Yetkiye bağlı:** `kalite:yaz`
- **Adres parametresi:** `kayit`
- **KPI:** Açık uygunsuzluk · Doğrulamada · Bu ay kapanan · Toplam · (Durum güncellendi · Açık · Kök-neden analizi · Aksiyon planı · Uygulama · Doğrulama · Kapandı · İptal)
- **Sütunlar:** Kod (`kod`) ↕ · Başlık (`baslik`) · Önem (`onem`) · Durum (`durum`) · Oluşturma (`olusturma_tarihi`) ↕
- **Panel ve bölüm:** Uygunsuzluklar
- **Süzgeç ve denetim:** Görünüm geçişi `['liste', 'pano']` · Select: Durum · Select: Önem
- **Sekme ve seçenek:** (Durum güncellendi · Açık · Kök-neden analizi · Aksiyon planı · Uygulama · Doğrulama · Kapandı · İptal) · (Düşük · Orta · Yüksek · Kritik)
- **Düğme ve bağlantı:** Yeni uygunsuzluk
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · OzetSerit · SunucuTablo · Skeleton · Empty: Bir şeyler ters gitti · KanbanPano
- **API:**
  - `useKaliteOzet` → `GET /kalite/ozet`
  - `useUygunsuzluklar` → `GET /uygunsuzluklar`
  - `useUygunsuzlukPano` → `GET /uygunsuzluklar?siralama=id&yon=desc`

#### `frontend/src/modules/kalite/UygunsuzlukDetay.tsx`

> Uygunsuzluk (CAPA) detayı (Drawer) — künye + kök-neden + durum geçişi + düzeltici/önleyici aksiyonlar. Geçiş butonları ``gecerliHedefler(durum)`` ∩ ``kalite:yaz`` ile filtrelenir; ``kok_neden`` ve ``kapandi`` hedefleri not (kök-neden / doğrulama notu) ister. Nihai doğrulama backend'de (geçersiz geçiş 409).

- **Yetkiye bağlı:** `kalite:yaz`
- **KPI:** (Durum güncellendi · Açık · Kök-neden analizi · Aksiyon planı · Uygulama · Doğrulama · Kapandı · İptal) · İptal
- **Gösterilen alan:** Tedarikçi · Kaynak · Açıklama · Kök-neden · Doğrulama notu
- **Sekme ve seçenek:** (Aksiyon ekle · Aksiyon eklendi · Aksiyon güncellendi · Tür · Düzeltici · Önleyici · Planlandı · Tamamlandı · İptal · Henüz aksiyon eklenmemiş.)
- **Düğme ve bağlantı:** Firma kartını aç [→ /firmalar?firma=${u.tedarikci_firma_id}] · SPC kartı (kural ihlali) [→ /karakteristikler/${u.kaynak_spc_karakteristik_id}/spc] · (Kök-nedene geçir · Aksiyon planına geçir · Uygulamaya geçir · Doğrulamaya geçir · Kapat · İptal et) [tehlikeli] · Aksiyon ekle · Tamamla
- **Pencere ve onay:** çekmece: `u?.kod` · pencere: (Kök-nedene geçir · Aksiyon planına geçir · Uygulamaya geçir · Doğrulamaya geçir · Kapat · İptal et) · pencere: Aksiyon ekle

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `tur` | Tür | Select | zorunlu |  |
| `aciklama` | Açıklama | Input.TextArea (maxLength=1000) | zorunlu |  |

- **Durum ve görsel öğe:** DetayBekliyor · SadeListe
- **API:**
  - `useAksiyonEkle` → `POST /uygunsuzluklar/{id}/aksiyonlar`
  - `useAksiyonGuncelle` → `PATCH /uygunsuzluklar/{id}/aksiyonlar/{aksiyonId}`
  - `useCapaDurum` → `PATCH /uygunsuzluklar/{id}/durum`
  - `useUygunsuzluk` → `GET /uygunsuzluklar/{id}`

#### `frontend/src/modules/kalite/rozetler.tsx`

> Kalite rozetleri (durum/önem/sonuç) — AntD Tag + i18n.

Ortak parçalar (sonraki bölümde): `UygunsuzlukFormu`

## `/enerji-tuketimleri` — Enerji

İzin: `enerji:oku` · Modül: `enerji` · Bileşen: `EnerjiTuketimListesi`

### `frontend/src/modules/enerji/EnerjiTuketimListesi.tsx`

> Enerji tüketim ekranı — üstte trend grafiği (CAGG) kartı + sunucu-taraflı ölçüm tablosu + "ölçüm ekle" (``enerji:yaz``) + tür filtresi.

- **Yetkiye bağlı:** `enerji:yaz`
- **KPI:** Toplam ölçüm · Bugün ölçüm · Enerji türü · İzlenen makine
- **Sütunlar:** Zaman (`zaman`) ↕ · Enerji türü (`enerji_turu`) · Tüketim (`tuketim`) · Makine (`makine_kod`)
- **Panel ve bölüm:** Enerji
- **Süzgeç ve denetim:** Select: Enerji türü
- **Sekme ve seçenek:** (Elektrik · Doğalgaz · Su · Basınçlı hava · Buhar)
- **Düğme ve bağlantı:** Ölçüm ekle
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · OzetSerit · SunucuTablo
- **API:**
  - `useEnerjiOlcumler` → `GET /enerji-tuketimleri`
  - `useEnerjiOzet` → `GET /enerji/ozet`

#### `frontend/src/modules/enerji/EnerjiGirisFormu.tsx`

> Enerji tüketim ölçümü giriş formu (modal). Tür beyaz-listeden; tüketim > 0 zorunlu; birim öntanımlı "kWh". Makine opsiyonel (boşsa tesis geneli). Zaman opsiyonel (boşsa şimdi).

- **Yetkiye bağlı:** `uretim:oku`
- **Süzgeç ve denetim:** KayitSecici
- **Sekme ve seçenek:** (Elektrik · Doğalgaz · Su · Basınçlı hava · Buhar) · {m.kod} · {m.ad}
- **Pencere ve onay:** pencere: Ölçüm ekle

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `enerji_turu` | Enerji türü | Select | zorunlu |  |
| `tuketim` | Tüketim | InputNumber (min=0.001) | zorunlu, type 'number', min 0.001 |  |
| `birim` | Birim | Input | zorunlu, max 20 |  |
| `makine_id` | Makine | KayitSecici |  |  |
| `zaman` | Zaman | DatePicker |  |  |

- **API:**
  - `useMakineSecenekleri` → `GET /makineler?siralama=kod&yon=asc`
  - `useOlcumEkle` → `POST /enerji-tuketimleri`

#### `frontend/src/modules/enerji/EnerjiTrend.tsx`

> Enerji tüketim trendi (ECharts çizgi). Tür + aralık (saat/gün) filtreleri; CAGG'den okur.

- **Panel ve bölüm:** Enerji trendi ({birim}) / Enerji trendi
- **Süzgeç ve denetim:** Segmented: Birim · Select: Enerji türü · Segmented: Aralık
- **Sekme ve seçenek:** (Elektrik · Doğalgaz · Su · Basınçlı hava · Buhar) · Saatlik · Günlük
- **Durum ve görsel öğe:** EGrafik
- **API:**
  - `useEnerjiTrend` → `GET /enerji-tuketimleri/trend?{qs}`

## `/esg` — Sürdürülebilirlik (ESG)

İzin: `esg:oku` · Modül: `esg` · Bileşen: `EsgPano`

### `frontend/src/modules/esg/EsgPano.tsx`

> Sürdürülebilirlik (ESG) panosu (S32, ADR-0051) — Kapsam 1/2 emisyon, birim ürün başına karbon ve enerji yoğunluğu, enerji türü kırılımı, emisyon faktörleri (kaynaklı varsayılan + tenant) ve async ESG raporu. Faktörü olmayan tüketim 0 sayılmaz: ayrı uyarıda miktarıyla listelenir.

- **Yetkiye bağlı:** `esg:yaz` · `rapor:yaz`
- **KPI:** Toplam emisyon · Kapsam 1 · yakıt · Kapsam 2 · elektrik · Karbon yoğunluğu · Enerji yoğunluğu
- **Sütunlar:** Enerji türü (`tur`) · Tüketim (`miktar`) · Faktör (`faktor`) · Kapsam (`kapsam`) · Emisyon (`emisyon`) · Enerji türü (`tur`) · Faktör (kg CO₂e / birim) (`deger`) · Kapsam (`kapsam`) · Geçerlilik başlangıcı (`gecerlilik`) · Kaynak (`kaynak`) · (başlıksız) (`sil`)
- **Panel ve bölüm:** Sürdürülebilirlik (ESG) · Emisyon seyri (kg CO₂e) · Enerji türüne göre · Emisyon faktörleri
- **Gösterilen alan:** Emisyon seyri (kg CO₂e)
- **Süzgeç ve denetim:** Segmented: Kırılım · DatePicker.RangePicker: Tarih aralığı
- **Sekme ve seçenek:** Günlük · Aylık · (Elektrik · Doğalgaz · Su · Basınçlı hava · Buhar) · kWh / m³ · Kapsam 1 · Kapsam 2
- **Düğme ve bağlantı:** Sil [tehlikeli] · ESG raporu · Faktör ekle · Raporlar [→ /raporlar]
- **Pencere ve onay:** onay: Bu faktör silinsin mi? Emisyon yeniden hesaplanır. · pencere: Faktör ekle

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `enerji_turu` | Enerji türü | Select | zorunlu |  |
| `birim` | Birim | Select | zorunlu |  |
| `kapsam` | Kapsam | Select | zorunlu |  |
| `deger` | Faktör (kg CO₂e / birim) | InputNumber (min=0, step=0.001) | zorunlu | Örn. şebeke elektriği için kWh başına kg CO₂e. |
| `gecerlilik` | Geçerlilik başlangıcı | DatePicker | zorunlu |  |
| `kaynak` | Kaynak | Input.TextArea (maxLength=300) | zorunlu, min 3 | Faktörün nereden geldiği (kurum, belge, yıl). Denetimde sorulur. |

- **Durum ve görsel öğe:** okunamadı hâli var · Alert: Bu aralık hesaplanamadı. Günlük kırılımda en çok 92 gün, aylıkta 3 yıl seçilebilir. · OzetSerit · Alert: {{n}} tüketim kalemi emisyona girmedi — . Bu kalemlerin emisyon faktörü yok; 0 sayılmadı. Basınçlı hava ve su elektrikle üretilir, ayrıca sayılmaları çift sayım olur. Başka bir yakıtsa faktör ekleyin. · Skeleton · OkunduysaBos · Empty: Bu aralıkta enerji tüketimi kaydı yok. · EGrafik: Emisyon seyri (kg CO₂e)
- **API:**
  - `useRaporOlustur` → `POST /raporlar`
  - `useEsgFaktorler` → `GET /esg/faktorler`
  - `useEsgOzet` → `GET /esg/ozet?{toString}`
  - `useFaktorEkle` → `POST /esg/faktorler`
  - `useFaktorSil` → `DELETE /esg/faktorler/{id}`

## `/is-kazalari` — İş kazaları

İzin: `isg:oku` · Modül: `isg` · Bileşen: `KazaListesi`

### `frontend/src/modules/isg/KazaListesi.tsx`

> İş kazaları çalışma alanı — KPI şeridi (imza metrik **"X gündür kazasız"** + bu yıl kaza + ramak kala + kayıp gün) + zengin tablo (tür/ağırlık pimi, yer, tarih, kayıp gün). KPI /isg/ozet.

- **Yetkiye bağlı:** `isg:yaz`
- **KPI:** Kazasız gün · Bu yıl kaza · Ramak-kala olayı · Kayıp gün
- **Sütunlar:** Kod (`kod`) ↕ · Tür (`tur`) · Ağırlık (`agirlik`) ↕ · Yer (`yer`) · Olay tarihi (`olay_tarihi`) ↕ · Kaybedilen gün (`kaybedilen_gun`) · CAPA (`capa`)
- **Panel ve bölüm:** İş kazaları
- **Süzgeç ve denetim:** Select: Tür
- **Sekme ve seçenek:** (Kaza · Ramak kala · Meslek hastalığı)
- **Düğme ve bağlantı:** Yeni iş kazası
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · OzetSerit · SunucuTablo
- **API:**
  - `useIsgOzet` → `GET /isg/ozet`
  - `useKazalar` → `GET /is-kazalari`

#### `frontend/src/modules/isg/KazaCapaHucre.tsx`

> Kaza tablosunun CAPA hücresi (S26-B, ADR-0044): bağlı vaka varsa koduna derin bağlantı, yoksa "CAPA aç" (yalnız `isg:yaz` + `kalite:yaz`). Kaza başına tek vaka sunucuda UNIQUE ile korunur.

- **Yetkiye bağlı:** `isg:yaz` · `kalite:yaz`
- **Düğme ve bağlantı:** CAPA aç
- **Pencere ve onay:** onay: Bu kazadan CAPA vakası açılsın mı? — Önem kaza ağırlığından gelir; vaka Uygunsuzluklar'da izlenir.
- **Bildirim:** success: {{kod}} açıldı
- **API:**
  - `useKazadanCapa` → `POST /is-kazalari/{kazaId}/capa`

#### `frontend/src/modules/isg/KazaFormu.tsx`

> İş kazası / ramak-kala kaydı oluşturma formu (modal). Tür + ağırlık beyaz-listeden; olay tarihi + yer + açıklama; opsiyonel personel/makine bağı.

- **Yetkiye bağlı:** `ik:oku` · `uretim:oku`
- **Süzgeç ve denetim:** KayitSecici
- **Sekme ve seçenek:** (Kaza · Ramak kala · Meslek hastalığı) · (Hafif · Orta · Ağır · Ölümcül) · {p.ad} {p.soyad} · {m.kod} · {m.ad}
- **Pencere ve onay:** pencere: Yeni iş kazası

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `tur` | Tür | Select | zorunlu |  |
| `agirlik` | Ağırlık | Select | zorunlu |  |
| `olay_tarihi` | Olay tarihi | DatePicker |  |  |
| `yer` | Yer | Input (maxLength=200) |  |  |
| `yaralanma_turu` | Yaralanma türü | Input (maxLength=200) |  |  |
| `kaybedilen_gun` | Kaybedilen gün | InputNumber (min=0) |  |  |
| `personel_id` | Personel no | KayitSecici |  |  |
| `makine_id` | Makine no | KayitSecici |  |  |
| `aciklama` | Açıklama | Input.TextArea (maxLength=2000) |  |  |

- **API:**
  - `usePersonelSecenekleri` → `GET /personeller?siralama=ad&yon=asc`
  - `useMakineSecenekleri` → `GET /makineler?siralama=kod&yon=asc`
  - `useKazaOlustur` → `POST /is-kazalari`

## `/risk-degerlendirmeleri` — Risk değerlendirme

İzin: `isg:oku` · Modül: `isg` · Bileşen: `RiskListesi`

### `frontend/src/modules/isg/RiskListesi.tsx`

> Risk değerlendirme çalışma alanı — KPI şeridi + **5×5 RiskMatrisi** ısı görseli (hücre tıkla → seviye filtresi) + zengin tablo (skor mini-bar + seviye/durum pimi). Matris hücre sayaçları ``/isg/ozet`` sunucu toplulaştırmasından; skor/seviye saf ``riskMatris`` (backend aynası) ile.

- **Yetkiye bağlı:** `isg:yaz`
- **KPI:** Açık risk · Yüksek+ risk · Toplam değerlendirme
- **Sütunlar:** Kod (`kod`) ↕ · Başlık (`baslik`) · Bölüm (`bolum`) · Risk skoru (`risk_skoru`) ↕ · Risk seviyesi (`risk_seviyesi`) · Durum (`durum`)
- **Panel ve bölüm:** Risk değerlendirme · Risk matrisi (olasılık × şiddet)
- **Süzgeç ve denetim:** Select: Risk seviyesi
- **Sekme ve seçenek:** (Düşük · Orta · Yüksek · Çok yüksek)
- **Düğme ve bağlantı:** Yeni risk değerlendirme
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · OzetSerit · RiskMatrisi · SunucuTablo
- **API:**
  - `useIsgOzet` → `GET /isg/ozet`
  - `useRiskler` → `GET /risk-degerlendirmeleri`

#### `frontend/src/modules/isg/RiskFormu.tsx`

> Risk değerlendirme oluşturma formu (modal). Olasılık × Şiddet (1..5) seçilir; skor ve seviye canlı önizlenir (nihai hesap sunucuda). Önlem + durum + geçerlilik tarihi opsiyonel.

- **Sekme ve seçenek:** (Açık · Devam ediyor · Kapandı)
- **Pencere ve onay:** pencere: Yeni risk değerlendirme

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `baslik` | Başlık | Input (maxLength=200) | zorunlu |  |
| `bolum` | Bölüm | Input (maxLength=200) |  |  |
| `tehlike` | Tehlike | Input.TextArea (maxLength=2000) |  |  |
| `olasilik` | Olasılık | Select | zorunlu |  |
| `siddet` | Şiddet | Select | zorunlu |  |
| `onlem` | Önlem | Input.TextArea (maxLength=2000) |  |  |
| `durum` | Durum | Select |  |  |
| `gecerlilik_tarihi` | Geçerlilik tarihi | DatePicker |  |  |

- **API:**
  - `useRiskOlustur` → `POST /risk-degerlendirmeleri`

#### `frontend/src/modules/isg/rozetler.tsx`

> İSG rozetleri (kaza türü/ağırlık + risk seviyesi/durum) — AntD Tag + i18n.

## `/isg/egitimler` — Eğitim & KKD

İzin: `isg:oku` · Modül: `isg` · Bileşen: `IsgEgitimleri`

### `frontend/src/modules/isg/IsgEgitimleri.tsx`

> İSG eğitim ve KKD çalışma alanı (S26-B, ADR-0044). Dört sekme: - Eğitimler: verilen oturumlar; katılımcılar eğitim kaydıyla birlikte girilir. - Matris: personel × konu; hücre en yeni katılımın geçerlilik sonuna göre renklenir. - KKD durumu: departman gereksinimine göre eksik KKD (KKD teslimi = `kkd` kategorili zimmet). - Gereksinimler: departman başına zorunlu eğitim konuları ve KKD (boş departman = herkes).

- **Yetkiye bağlı:** `isg:yaz`
- **KPI:** Geçerli · Yaklaşıyor · Eksik / süresi geçmiş · KKD gereken kişi · Eksiği olan
- **Sütunlar:** Eğitim (`baslik`) · Konu (`konu`) · Tarih (`tarih`) · Geçerlilik sonu (`gecerlilik_sonu`) · Katılımcı (`katilimci_sayisi`) · Personel (`ad_soyad`) · konuEtiketi(konu) (`konu`) · Personel (`ad_soyad`) · Gerekli KKD (kırmızı: teslim edilmemiş) (`kkd`)
- **Panel ve bölüm:** (Zorunlu eğitim konuları · Zorunlu KKD · Tanım yok · Bu gereksinim kaldırılsın mı?) · Eğitim & KKD
- **Süzgeç ve denetim:** Select: Katılımcılar · Select: Departman
- **Sekme ve seçenek:** {{ay}} ay / Süresiz · {p.ad} {p.soyad} · {p.departman} · {p.ad} {p.soyad} · Eğitimler · Eğitim matrisi · KKD durumu · Gereksinimler
- **Düğme ve bağlantı:** Eğitim kaydı · Ekle [submit] · Kaldır [tehlikeli]
- **Pencere ve onay:** pencere: Eğitim kaydı · çekmece: `e ? e.baslik : ''` · onay: Bu gereksinim kaldırılsın mı?

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `konu` | Konu | Select | zorunlu | Matris ve gereksinimler konu üzerinden eşleşir. |
| `baslik` | Başlık | Input (maxLength=200) | zorunlu |  |
| `tarih` | Tarih | DatePicker | zorunlu |  |
| `sure_saat` | Süre (saat) | InputNumber (min=0, max=999, step=0.5) |  |  |
| `egitmen` | Eğitmen | Input (maxLength=200) |  |  |
| `gecerlilik_ay` | Geçerlilik | Select |  | Tekrar sıklığı işyerinin tehlike sınıfına bağlıdır: çok tehlikeli 12, tehlikeli 24, az tehlikeli 36 ay. |
| `personel_idler` | Katılımcılar | Select (mode=multiple) |  |  |
| `aciklama` | Açıklama | Input.TextArea (maxLength=2000) |  |  |
| `departman` | — | Select (placeholder=Herkes) |  |  |
| `ad` | — | Select (placeholder=Konu) | zorunlu |  |

- **Bildirim:** success: {{kod}} kaydedildi
- **Durum ve görsel öğe:** SadeListe · OkunduysaBos · Empty: Henüz eğitim kaydı yok · OzetSerit · Empty: Matriste gösterilecek personel yok. · Empty: Tanımlı KKD gereksinimi yok. Gereksinimler sekmesinden ekleyin.
- **API:**
  - `usePersonelSecenekleri` → `GET /personeller?siralama=ad&yon=asc`
  - `useEgitim` → `GET /isg/egitimler/{id}`
  - `useEgitimler` → `GET /isg/egitimler`
  - `useEgitimMatrisi` → `GET /isg/egitim-matrisi{depdepartman}`
  - `useEgitimOlustur` → `POST /isg/egitimler`
  - `useGereksinimEkle` → `POST /isg/gereksinimler/{tur}`
  - `useGereksinimler` → `GET /isg/gereksinimler/{tur}`
  - `useGereksinimSil` → `DELETE /isg/gereksinimler/{tur}/{id}`
  - `useKatilimcilar` → `PUT /isg/egitimler/{id}/katilimcilar`
  - `useKkdEksikleri` → `GET /isg/kkd-eksikleri{depdepartman}`

## `/isg/tatbikatlar` — Tatbikatlar

İzin: `isg:oku` · Modül: `isg` · Bileşen: `Tatbikatlar`

### `frontend/src/modules/isg/Tatbikatlar.tsx`

> Acil durum tatbikatları (S26-B, ADR-0044): tür, tarih, katılım, tahliye süresi, bulgular ve planlanan sonraki tatbikat. Özet şeridi son tatbikattan bu yana geçen günü ve en yakın planı öne çıkarır; sonraki tarih bu tatbikattan sonra olmalı (sunucu 422).

- **Yetkiye bağlı:** `isg:yaz`
- **KPI:** Son tatbikat · En yakın plan · Gecikmiş plan · Toplam
- **Sütunlar:** Tatbikat (`tur`) · Tarih (`tarih`) · Yer (`yer`) · Katılımcı (`katilimci_sayisi`) · Tahliye süresi (`tahliye_suresi_sn`) · Sonraki tatbikat (`sonraki_tarih`) · Bulgular (`bulgular`)
- **Panel ve bölüm:** Acil durum tatbikatları
- **Sekme ve seçenek:** (Acil durum tatbikatları · Yangın, deprem ve tahliye tatbikatları; katılım, tahliye süresi ve bulgular. · Tatbikat kaydı · {{kod}} kaydedildi · Henüz tatbikat kaydı yok · Tür · Yangın · Deprem · Tahliye · Kimyasal sızıntı · İlk yardım · Diğer)
- **Düğme ve bağlantı:** Tatbikat kaydı
- **Pencere ve onay:** pencere: Tatbikat kaydı

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `tur` | Tür | Select | zorunlu |  |
| `tarih` | Tarih | DatePicker | zorunlu |  |
| `yer` | Yer | Input (maxLength=200) |  |  |
| `katilimci_sayisi` | Katılımcı | InputNumber (min=0, max=100000) |  |  |
| `tahliye_dk` | — | InputNumber (min=0, max=1440, suffix=dk) |  |  |
| `tahliye_sn` | — | InputNumber (min=0, max=59, suffix=sn) |  |  |
| `sonraki_tarih` | Sonraki tatbikat | DatePicker |  |  |
| `bulgular` | Bulgular | Input.TextArea (maxLength=4000, placeholder=Ör. B kapısı kilitliydi; toplanma alanı tabelası görünmüyordu.) |  |  |

- **Bildirim:** success: {{kod}} kaydedildi
- **Durum ve görsel öğe:** OzetSerit · OkunduysaBos · Empty: Henüz tatbikat kaydı yok
- **API:**
  - `useTatbikatlar` → `GET /isg/tatbikatlar`
  - `useTatbikatOlustur` → `POST /isg/tatbikatlar`

## `/ik/org-semasi` — Org şeması

İzin: `ik:oku` · Modül: `ik` · Bileşen: `OrgSemasi`

### `frontend/src/modules/ik/OrgSemasi.tsx`

> Organizasyon şeması (S26-B, ADR-0044): aktif personel, doğrudan yönetici ilişkisiyle ağaç. Ağaç istemcide kurulur; departman süzgecinde yöneticisi dışarıda kalan kişi kök olur (sunucu). Yönetici ataması personel detayındadır; döngü sunucuda 409 ile reddedilir.

- **KPI:** Kişi · Yönetici · Kök (yöneticisiz)
- **Panel ve bölüm:** Org şeması
- **Süzgeç ve denetim:** Select: Departman
- **Durum ve görsel öğe:** OzetSerit · Skeleton · OkunduysaBos · Empty: Gösterilecek aktif personel yok.
- **Gider:** `/personeller/{String(anahtarlar[0])}`
- **API:**
  - `useOrgSemasi` → `GET /ik/org-semasi` : ''}`

## `/personeller` — Personel

İzin: `ik:oku` · Modül: `ik` · Bileşen: `PersonelListesi`

### `frontend/src/modules/ik/PersonelListesi.tsx`

> Personeller çalışma alanı — KPI şeridi (İK özeti) + zengin tablo: avatar varlık hücresi (ad soyad + unvan) · departman · **maskeli TC** (mono; maskeleme sunucuda — KVKK) · durum pimi. Satır → personel detayı. "Yeni personel" yalnız ``ik:yaz``.

- **Yetkiye bağlı:** `ik:yaz`
- **KPI:** Aktif personel · Bugün izinli · Yaklaşan sertifika · Açık zimmet
- **Sütunlar:** Ad Soyad (`ad_soyad`) ↕ · Departman (`departman`) ↕ · Sicil no (`sicil_no`) · TC kimlik no (`tc_kimlik_no`) · Aktif (`aktif`)
- **Panel ve bölüm:** Personel
- **Gösterilen alan:** Aktif / Pasif
- **Düğme ve bağlantı:** Yeni personel
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · OzetSerit · SunucuTablo
- **Gider:** `/personeller/{id}`
- **API:**
  - `useIkOzet` → `GET /ik/ozet`
  - `usePersoneller` → `GET /personeller`

#### `frontend/src/modules/ik/PersonelFormu.tsx`

> Personel oluşturma formu (modal). KVKK: TC kimlik girişi opsiyoneldir; yanıtlarda maskeli döner. Sicil no tekildir (mükerrer → sunucu 409).

- **Pencere ve onay:** pencere: Yeni personel

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `sicil_no` | Sicil no | Input (maxLength=50) | zorunlu |  |
| `ad` | Ad | Input (maxLength=100) | zorunlu |  |
| `soyad` | Soyad | Input (maxLength=100) | zorunlu |  |
| `tc_kimlik_no` | TC kimlik no | Input (maxLength=11) |  | KVKK: yanıtlarda maskeli görüntülenir |
| `departman` | Departman | Input (maxLength=100) |  |  |
| `unvan` | Unvan | Input (maxLength=100) |  |  |
| `telefon` | Telefon | Input (maxLength=30) |  |  |
| `eposta` | E-posta | Input (maxLength=255) |  |  |
| `dogum_tarihi` | Doğum tarihi | DatePicker |  |  |
| `ise_giris_tarihi` | İşe giriş tarihi | DatePicker |  |  |
| `yillik_izin_hakki` | Yıllık izin hakkı | InputNumber (min=0) |  |  |

- **API:**
  - `usePersonelOlustur` → `POST /personeller`

## `/personeller/:id` — PersonelDetay

İzin: `ik:oku` · Modül: `ik` · Bileşen: `PersonelDetay`

### `frontend/src/modules/ik/PersonelDetay.tsx`

> Personel detay sayfası — özlük künyesi (KVKK: TC maskeli) + sekmeler: fazla mesai / zimmet / sertifika (her biri alt-liste + "ekle"). Başlıkta "izin talebi oluştur" (personel önseçili). Yazma aksiyonları ``ik:yaz``; fazla mesai onayı ``ik:onay``.

- **Yetkiye bağlı:** `ik:yaz` · `ik:onay`
- **KPI:** Kalan yıllık izin · Onaylı mesai · Açık zimmet · Sertifika
- **Sütunlar:** Tarih (`tarih`) · Saat (`saat`) · Açıklama (`aciklama`) · Onaylı (`onayli`) · Demirbaş (`demirbas`) · Seri no (`seri_no`) · Zimmet tarihi (`zimmet_tarihi`) · Durum (`durum`) · Sertifika (`ad`) · Kurum (`kurum`) · Alınma tarihi (`alinma_tarihi`) · Geçerlilik tarihi (`gecerlilik_tarihi`)
- **Panel ve bölüm:** {personel.ad} {personel.soyad} / Personel Pasif · Özlük künyesi
- **Gösterilen alan:** Sicil no · TC kimlik no · Departman · Unvan · Yönetici · Telefon · E-posta · İşe giriş tarihi · Aktif
- **Sekme ve seçenek:** İzin bakiyesi · Fazla mesai · Zimmet · Sertifika · Giriş / Çıkış
- **Düğme ve bağlantı:** Onayla · Fazla mesai ekle · İade al · Zimmet ekle · Sertifika ekle · Geri · Yeni izin talebi
- **Durum ve görsel öğe:** OzetSerit · DetayBekliyor
- **Gider:** `/personeller`
- **API:**
  - `useIzinBakiyesi` → `GET /personeller/{personelId}/izin-bakiyesi`
  - `useMesaiOnayla` → `POST /fazla-mesailer/{id}/onayla`
  - `useMesailer` → `GET /fazla-mesailer?personel_id={personelId}`
  - `usePersonel` → `GET /personeller/{id}`
  - `useSertifikalar` → `GET /sertifikalar?personel_id={personelId}`
  - `useZimmetIade` → `POST /zimmetler/{id}/iade`
  - `useZimmetler` → `GET /zimmetler?personel_id={personelId}`

#### `frontend/src/modules/ik/AltKayitFormlari.tsx`

> Personel alt-kayıt formları (modal): fazla mesai, zimmet, sertifika. Her biri ``personelId`` için kayıt açar; ilgili alt-liste mutasyon sonrası canlı invalidate edilir.

- **Sekme ve seçenek:** (Demirbaş · Kişisel koruyucu donanım (KKD) · KKD)
- **Pencere ve onay:** pencere: Fazla mesai ekle · pencere: Zimmet ekle · pencere: Sertifika ekle

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `tarih` | Tarih | DatePicker | zorunlu |  |
| `saat` | Saat | InputNumber (min=0.5, step=0.5) | zorunlu |  |
| `aciklama` | Açıklama | Input.TextArea (maxLength=1000) |  |  |
| `demirbas` | Demirbaş | Input (maxLength=200) | zorunlu |  |
| `kategori` | Kategori | Select |  | KKD teslimleri İSG'nin KKD eksik raporunda görünür. |
| `seri_no` | Seri no | Input (maxLength=100) |  |  |
| `zimmet_tarihi` | Zimmet tarihi | DatePicker | zorunlu |  |
| `ad` | Sertifika | Input (maxLength=200) | zorunlu |  |
| `kurum` | Kurum | Input (maxLength=200) |  |  |
| `belge_no` | Belge no | Input (maxLength=100) |  |  |
| `alinma_tarihi` | Alınma tarihi | DatePicker | zorunlu |  |
| `gecerlilik_tarihi` | Geçerlilik tarihi | DatePicker |  |  |

- **API:**
  - `useMesaiOlustur` → `POST /fazla-mesailer`
  - `useSertifikaOlustur` → `POST /sertifikalar`
  - `useZimmetOlustur` → `POST /zimmetler`

#### `frontend/src/modules/ik/PersonelOlgunluk.tsx`

> Personel detayının S26-B parçaları (ADR-0044): yıllık izin bakiyesi sekmesi, yönetici seçici, işe giriş / çıkış kontrol listeleri. Bakiye yalnız işe giriş tarihi varsa hesaplanır; yoksa ekran bunu söyler (onayda kapı da uygulanmaz).

- **Yetkiye bağlı:** `ik:yaz`
- **Sütunlar:** Hizmet yılı (`hizmet_yili`) · Hakkın doğduğu tarih (`dogdugu_tarih`) · Gün (`gun`)
- **Süzgeç ve denetim:** Select: Yönetici
- **Sekme ve seçenek:** {p.ad} {p.soyad} · {p.unvan}
- **Düğme ve bağlantı:** İşe giriş listesi aç · İşten çıkış listesi aç [tehlikeli]
- **Durum ve görsel öğe:** Alert: İşe giriş tarihi girilmemiş; kıdem bilinmediği için izin bakiyesi hesaplanamıyor. Tarihi künyeye ekleyin. · Alert: Personelde {{adet}} açık zimmet var. Zimmet sekmesinden iade almadan "Zimmetler iade alındı" işaretlenemez. · OkunduysaBos · Empty: Henüz kontrol listesi açılmadı.
- **API:**
  - `useIzinBakiyesi` → `GET /personeller/{personelId}/izin-bakiyesi`
  - `useKontrolListeleri` → `GET /personeller/{personelId}/kontrol-listeleri`
  - `useKontrolListesiAc` → `POST /personeller/{personelId}/kontrol-listeleri`
  - `useMaddeIsaretle` → `PUT /kontrol-listeleri/{listeId}/maddeler/{anahtar}`
  - `usePersonelSecenekleri` → `GET /personeller?siralama=ad&yon=asc`
  - `useYoneticiAta` → `PUT /personeller/{personelId}/yonetici`

Ortak parçalar (sonraki bölümde): `IzinFormu`, `rozetler`

## `/izin-talepleri` — İzin talepleri

İzin: `ik:oku` · Modül: `ik` · Bileşen: `IzinListesi`

### `frontend/src/modules/ik/IzinListesi.tsx`

> İzin talepleri çalışma alanı — KPI şeridi + Liste / Board (onay akışı). Board: taslak → onay bekliyor → onaylandı / reddedildi (iptal gösterilmez). KPI/board tek çekimden (useIzinPano) istemcide hesaplanır. Kart tıkla → onay çekmecesi (``ik:onay`` görev ayrımı orada).

- **Yetkiye bağlı:** `ik:yaz`
- **Adres parametresi:** `kayit`
- **KPI:** Onay bekleyen · Onaylanan · Reddedilen · Toplam talep · (Durum güncellendi · Taslak · Onay bekliyor · Onaylandı · Reddedildi · İptal)
- **Sütunlar:** Kod (`kod`) ↕ · Personel (`personel_ad`) · İzin türü (`izin_turu`) · Başlangıç (`baslangic_tarihi`) ↕ · Gün (`gun_sayisi`) · Durum (`durum`)
- **Panel ve bölüm:** İzin talepleri
- **Süzgeç ve denetim:** Görünüm geçişi `['liste', 'pano']` · Select: Durum
- **Sekme ve seçenek:** (Durum güncellendi · Taslak · Onay bekliyor · Onaylandı · Reddedildi · İptal)
- **Düğme ve bağlantı:** Yeni izin talebi
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · OzetSerit · SunucuTablo · Skeleton · Empty: Bir şeyler ters gitti · KanbanPano
- **API:**
  - `useIzinPano` → `GET /izin-talepleri?siralama=id&yon=desc`
  - `useIzinler` → `GET /izin-talepleri`

#### `frontend/src/modules/ik/IzinDetay.tsx`

> İzin talebi detayı (Drawer) — KPI şeridi (gün / tür / personel) + künye (Descriptions) + **onay akışı çizelgesi** (taslak→onay bekliyor→onaylandı; reddedildi/iptal olumsuz terminal) + onay aksiyonları. Butonlar ``gecerliHedefler(durum)`` ∩ kullanıcı izni ile filtrelenir (görev ayrımı): ``onayla``/``reddet`` yalnız ``ik:onay`` varsa görünür. Reddet ``red_nedeni`` sorar.

- **Yetkiye bağlı:** `a.izin`
- **KPI:** Reddedildi · İptal · (Durum güncellendi · Taslak · Onay bekliyor · Onaylandı · Reddedildi · İptal)
- **Gösterilen alan:** İzin türü · Başlangıç · Bitiş · Açıklama · Red nedeni
- **Düğme ve bağlantı:** `a.etiket` [tehlikeli]
- **Pencere ve onay:** çekmece: `<span className="sayisal">{izin?.kod}</span>` · pencere: İzin talebini reddet
- **Durum ve görsel öğe:** DetayBekliyor
- **API:**
  - `useIzin` → `GET /izin-talepleri/{id}`
  - `useIzinDurumAksiyon` → `POST /izin-talepleri/{id}/{aksiyon}`

Ortak parçalar (sonraki bölümde): `IzinFormu`, `rozetler`

## `/ticari` — Ticari pano

İzin: `crm:oku` · Modül: `crm` · Bileşen: `TicariPano`

### `frontend/src/modules/ticari/TicariPano.tsx`

> Ticari pano — odaklı özet: KPI kartları (firma/aktif sözleşme/yaklaşan/açık talep/duyuru) + yaklaşan sözleşme tablosu + son duyurular. ``crm:oku`` korumalı (rota kapısı).

- **Sütunlar:** Kod (`kod`) · Başlık (`baslik`) · Bitiş (`bitis_tarihi`) · Kalan (`kalan_gun`)
- **Panel ve bölüm:** Ticari pano · Firma · Aktif sözleşme · Yaklaşan sözleşme · Açık talep · Yayında duyuru · Yaklaşan sözleşmeler · Son duyurular
- **Durum ve görsel öğe:** SadeListe
- **API:**
  - `useTicariOzet` → `GET /ticari/ozet`

## `/firmalar` — Firmalar

İzin: `crm:oku` · Modül: `crm` · Bileşen: `FirmaListesi`

### `frontend/src/modules/crm/FirmaListesi.tsx`

> Firma listesi — sunucu-taraflı tablo (ad/tip/sektör/il) + satır → detay çekmecesi + yeni firma formu. Yazma aksiyonları ``crm:yaz`` iznine bağlı.

- **Yetkiye bağlı:** `crm:yaz`
- **Adres parametresi:** `kayit`
- **KPI:** Firma · Aktif firma · Aktif sözleşme · Açık talep
- **Sütunlar:** Firma adı (`ad`) ↕ · Tip (`tip`) · İl (`il`)
- **Panel ve bölüm:** Firmalar
- **Düğme ve bağlantı:** Yeni firma
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · OzetSerit · SunucuTablo
- **API:**
  - `useTicariOzet` → `GET /ticari/ozet`
  - `useFirmalar` → `GET /firmalar`

#### `frontend/src/modules/crm/FirmaDetay.tsx`

> Firma detayı (Drawer) — KPI şeridi (kontak sayısı / birincil kontak / durum) + künye (Descriptions) + tedarikçi performans skoru (S-VB; yalnız tedarikçi tipinde) + ilgili kişiler (baş harf avatarlı liste, birincil işaretli). ``crm:yaz`` varsa düzenleme.

- **Yetkiye bağlı:** `crm:yaz`
- **Gösterilen alan:** Sektör · İl · Vergi no · Telefon · E-posta · Kalite geçme oranı · Sözleşme uyumu · Talep çözüm oranı · Zamanında teslim
- **Düğme ve bağlantı:** Firmayı düzenle · Kontak ekle
- **Pencere ve onay:** çekmece: `firma?.ad`
- **Durum ve görsel öğe:** DetayBekliyor · SadeListe
- **API:**
  - `useFirma` → `GET /firmalar/{id}`
  - `useOrtaklar` → `GET /ortaklar?firma_id={firmaId}`
  - `useTedarikciSkoru` → `GET /firmalar/{firmaId}/skor`

#### `frontend/src/modules/crm/FirmaFormu.tsx`

> Firma oluşturma/düzenleme formu (modal). Tip beyaz-listeden.

- **Süzgeç ve denetim:** Switch
- **Sekme ve seçenek:** (Müşteri · Tedarikçi · Her ikisi)
- **Pencere ve onay:** pencere: Firmayı düzenle / Yeni firma

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `ad` | Firma adı | Input (maxLength=200) | zorunlu |  |
| `tip` | Tip | Select | zorunlu |  |
| `sektor` | Sektör | Input (maxLength=100) |  |  |
| `il` | İl | Input (maxLength=100) |  |  |
| `vergi_no` | Vergi no | Input (maxLength=20) |  |  |
| `telefon` | Telefon | Input (maxLength=30) |  |  |
| `eposta` | E-posta | Input (maxLength=255) |  |  |
| `adres` | Adres | Input.TextArea (maxLength=500) |  |  |
| `aktif` | Aktif | Switch |  |  |

- **API:**
  - `useFirmaGuncelle` → `PATCH /firmalar/{id}`
  - `useFirmaOlustur` → `POST /firmalar`

#### `frontend/src/modules/crm/rozetler.tsx`

> CRM rozetleri (firma tipi) — AntD Tag + i18n.

#### `frontend/src/modules/crm/OrtakFormu.tsx`

> Ortak (kontak) ekleme formu (modal) — bir firmaya bağlı.

- **Süzgeç ve denetim:** Switch
- **Pencere ve onay:** pencere: Kontak ekle

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `ad_soyad` | Ad soyad | Input (maxLength=200) | zorunlu |  |
| `unvan` | Ünvan | Input (maxLength=100) |  |  |
| `telefon` | Telefon | Input (maxLength=30) |  |  |
| `eposta` | E-posta | Input (maxLength=255) |  |  |
| `birincil` | Birincil | Switch |  |  |

- **API:**
  - `useOrtakOlustur` → `POST /ortaklar`

## `/sozlesmeler` — Sözleşmeler

İzin: `sozlesme:oku` · Modül: `sozlesme` · Bileşen: `SozlesmeListesi`

### `frontend/src/modules/sozlesme/SozlesmeListesi.tsx`

> Sözleşmeler çalışma alanı — KPI şeridi + Liste / Board (durum makinesi kolonları) + üstte "yaklaşan" uyarı şeridi. Kart/tablo: SZ- kod · bitiş + **kalan-gün çipi** (30/15/7 eşik renkleri). Kart tıkla → detay çekmecesi (durum geçişi orada). KPI/board /sozlesme/ozet + pano.

- **Yetkiye bağlı:** `sozlesme:yaz`
- **Adres parametresi:** `kayit`
- **KPI:** Aktif · 30 gün içinde biten · Taslak · Toplam · (Taslak · Aktifleştir · Sonlandır · Feshet · İptal et · Durum güncellendi)
- **Sütunlar:** Kod (`kod`) ↕ · Başlık (`baslik`) ↕ · Bitiş (`bitis_tarihi`) ↕ · Tutar (`tutar`) · Durum (`durum`)
- **Panel ve bölüm:** Sözleşmeler · 30 gün içinde biten
- **Gösterilen alan:** {{gun}} gün kaldı
- **Süzgeç ve denetim:** Görünüm geçişi `['liste', 'pano']`
- **Düğme ve bağlantı:** Yeni sözleşme
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · OzetSerit · SunucuTablo · Skeleton · Empty: Bir şeyler ters gitti · KanbanPano
- **API:**
  - `useSozlesmeOzet` → `GET /sozlesme/ozet`
  - `useSozlesmePano` → `GET /sozlesmeler?siralama=id&yon=desc`
  - `useSozlesmeler` → `GET /sozlesmeler`
  - `useYaklasanSozlesmeler` → `GET /sozlesmeler/yaklasan`

#### `frontend/src/modules/sozlesme/SozlesmeDetay.tsx`

> Sözleşme detayı (Drawer) — KPI şeridi (tutar / kalan gün / süre ilerlemesi) + künye (Descriptions) + **durum zaman çizelgesi** (taslak→aktif→sonlandı; fesih/iptal olumsuz terminal) + durum geçiş butonları (``gecerliHedefler`` ∩ ``sozlesme:yaz``) + düzenle.

- **Yetkiye bağlı:** `sozlesme:yaz` · `crm:oku`
- **KPI:** Feshedildi · İptal · (Taslak · Aktif · Sonlandı · Feshedildi · İptal)
- **Gösterilen alan:** Tür · Firma · Başlangıç · Bitiş · Açıklama
- **Düğme ve bağlantı:** Düzenle · (Taslak · Aktifleştir · Sonlandır · Feshet · İptal et · Durum güncellendi) [tehlikeli]
- **Pencere ve onay:** çekmece: `<span className="sayisal">{sozlesme?.kod}</span>`
- **Durum ve görsel öğe:** DetayBekliyor
- **API:**
  - `useFirma` → `GET /firmalar/{id}`
  - `useSozlesme` → `GET /sozlesmeler/{id}`
  - `useSozlesmeDurum` → `PATCH /sozlesmeler/{id}/durum`

#### `frontend/src/modules/sozlesme/SozlesmeFormu.tsx`

> Sözleşme oluşturma/düzenleme formu (modal). Tarihler DatePicker; ISO-8601 (YYYY-MM-DD).

- **Sekme ve seçenek:** (Satış · Alış · Hizmet · Gizlilik (NDA) · Kira · Diğer)
- **Pencere ve onay:** pencere: Düzenle / Yeni sözleşme

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `firma_id` | Firma | InputNumber (min=1, disabled=duzenleme) | zorunlu |  |
| `baslik` | Başlık | Input (maxLength=200) | zorunlu |  |
| `tur` | Tür | Select | zorunlu |  |
| `baslangic_tarihi` | Başlangıç | DatePicker | zorunlu |  |
| `bitis_tarihi` | Bitiş | DatePicker | zorunlu |  |
| `tutar` | Tutar | InputNumber (min=0) |  |  |
| `para_birimi` | Para birimi | Input (maxLength=3) |  |  |
| `aciklama` | Açıklama | Input.TextArea (maxLength=2000) |  |  |

- **API:**
  - `useSozlesmeGuncelle` → `PATCH /sozlesmeler/{id}`
  - `useSozlesmeOlustur` → `POST /sozlesmeler`

#### `frontend/src/modules/sozlesme/rozetler.tsx`

> Sözleşme rozetleri (durum) — AntD Tag + i18n.

## `/talepler` — Talepler

İzin: `talep:oku` · Modül: `talep` · Bileşen: `TalepListesi`

### `frontend/src/modules/talep/TalepListesi.tsx`

> Talepler çalışma alanı — KPI şeridi + Liste / Board (durum makinesi kolonları). Board: açık → inceleniyor → çözüldü → kapandı (iptal gösterilmez). Kart tıkla → detay çekmecesi. KPI/board `/talep/ozet` + pano çekimi.

- **Yetkiye bağlı:** `talep:yaz`
- **Adres parametresi:** `kayit`
- **KPI:** Açık · Atanmamış · Çözülen · Toplam · (Açık · İnceleniyor · Çözüldü · Kapandı · İptal)
- **Sütunlar:** Kod (`kod`) ↕ · Başlık (`baslik`) ↕ · Öncelik (`oncelik`) ↕ · Durum (`durum`)
- **Panel ve bölüm:** Talepler
- **Süzgeç ve denetim:** Görünüm geçişi `['liste', 'pano']`
- **Düğme ve bağlantı:** Yeni talep
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · OzetSerit · SunucuTablo · Skeleton · Empty: Bir şeyler ters gitti · KanbanPano
- **API:**
  - `useTalepOzet` → `GET /talep/ozet`
  - `useTalepPano` → `GET /talepler?siralama=id&yon=desc`
  - `useTalepler` → `GET /talepler`

#### `frontend/src/modules/talep/TalepDetay.tsx`

> Talep detayı (Drawer) — KPI şeridi (öncelik / tür / atanan) + künye (Descriptions) + **durum zaman çizelgesi** (açık→inceleniyor→çözüldü→kapandı; iptal olumsuz terminal) + atama (``talep:yaz``) + durum geçiş butonları (``gecerliHedefler`` ∩ ``talep:yaz``). Okunur adlar mevcut izin kapılarından çözülür (yeni yetki açılmaz): atanan kişi ``kullanici:oku`` ile kullanıcı listesinden, firma ``crm:oku`` ile firma kaydından. İzin yoksa kayıt numarası gösterilir ve atama sayısal kullanıcı numarasıyla yapılır (önceki davranış).

- **Yetkiye bağlı:** `talep:yaz` · `kullanici:oku` · `crm:oku`
- **KPI:** (Açık · İnceleniyor · Çözüldü · Kapandı · İptal) · İptal
- **Gösterilen alan:** Firma · Açıklama
- **Süzgeç ve denetim:** Select: Atanan · InputNumber: Kullanıcı ID
- **Düğme ve bağlantı:** Ata [kapalı: `atanan == null`] · (Aç · İncelemeye al · Çözüldü işaretle · Kapat · İptal et · Durum güncellendi) [tehlikeli]
- **Pencere ve onay:** çekmece: `<span className="sayisal">{talep?.kod}</span>`
- **Durum ve görsel öğe:** DetayBekliyor
- **API:**
  - `useFirma` → `GET /firmalar/{id}`
  - `useKullaniciSecenekleri` → `GET /kullanicilar`
  - `useTalep` → `GET /talepler/{id}`
  - `useTalepDurum` → `PATCH /talepler/{id}/durum`
  - `useTalepGuncelle` → `PATCH /talepler/{id}`

#### `frontend/src/modules/talep/TalepFormu.tsx`

> Talep oluşturma formu (modal). Tür + öncelik beyaz-listeden; firma opsiyonel. ``hedef_tarih`` SLA hedefidir (S-VB): boş = SLA takibi yok.

- **Sekme ve seçenek:** (Teklif · Destek · Şikayet · Bilgi · Diğer) · (Düşük · Orta · Yüksek)
- **Pencere ve onay:** pencere: Yeni talep

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `baslik` | Başlık | Input (maxLength=200) | zorunlu |  |
| `tur` | Tür | Select | zorunlu |  |
| `oncelik` | Öncelik | Select | zorunlu |  |
| `firma_id` | Firma | InputNumber (min=1) |  |  |
| `talep_eden_ad` | Talep eden (dış) | Input (maxLength=200) |  |  |
| `hedef_tarih` | Hedef tarih (SLA) | DatePicker |  | Boş bırakılırsa SLA takibi yapılmaz. |
| `aciklama` | Açıklama | Input.TextArea (maxLength=2000) |  |  |

- **API:**
  - `useTalepOlustur` → `POST /talepler`

#### `frontend/src/modules/talep/rozetler.tsx`

> Talep rozetleri (durum + öncelik) — AntD Tag + i18n.

## `/belgeler` — Belgeler

İzin: `dys:oku` · Modül: `dys` · Bileşen: `BelgeListesi`

### `frontend/src/modules/dys/BelgeListesi.tsx`

> Belge listesi — sunucu-taraflı tablo (kod/ad/kategori/güncel sürüm) + detay çekmecesi (sürüm yükle/indir) + yeni belge. Yazma ``dys:yaz``.

- **Yetkiye bağlı:** `dys:yaz`
- **Adres parametresi:** `kayit`
- **KPI:** Toplam belge · Kategori · Bu ay sürüm · Toplam boyut
- **Sütunlar:** Belge adı (`ad`) ↕ · Kategori (`kategori`) ↕ · Güncel sürüm (`guncel_surum`)
- **Panel ve bölüm:** Belgeler
- **Düğme ve bağlantı:** Yeni belge
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · OzetSerit · SunucuTablo
- **API:**
  - `useBelgeler` → `GET /belgeler`
  - `useDysOzet` → `GET /dys/ozet`

#### `frontend/src/modules/dys/BelgeDetay.tsx`

> Belge detayı (Drawer) — KPI şeridi (güncel sürüm / sürüm sayısı / kategori) + künye + sürüm listesi (güncel işaretli, indir) + yeni sürüm yükleme. Yükleme ``dys:yaz``; indirme ``dys:oku`` (herkes okuyabilir).

- **Yetkiye bağlı:** `dys:yaz`
- **Gösterilen alan:** Kod · Açıklama
- **Süzgeç ve denetim:** Upload: Dosya seç · Input: Sürüm açıklaması (opsiyonel)
- **Düğme ve bağlantı:** Dosya seç · Sürüm yükle [kapalı: `!dosya`] · İndir
- **Pencere ve onay:** çekmece: `belge?.ad`
- **Bildirim:** error: Bir şeyler ters gitti
- **Durum ve görsel öğe:** DetayBekliyor · SadeListe
- **API:**
  - `surumuIndir` → `GET /belgeler/{belgeId}/surumler/{surumNo}/indir`
  - `useBelge` → `GET /belgeler/{id}`
  - `useSurumler` → `GET /belgeler/{belgeId}/surumler`
  - `useSurumYukle` → `POST /belgeler/{belgeId}/surumler`

#### `frontend/src/modules/dys/BelgeFormu.tsx`

> Belge (üstveri) oluşturma formu (modal). İçerik ayrıca sürüm olarak yüklenir.

- **Pencere ve onay:** pencere: Yeni belge

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `ad` | Belge adı | Input (maxLength=200) | zorunlu |  |
| `kategori` | Kategori | Input (maxLength=100) |  |  |
| `aciklama` | Açıklama | Input.TextArea (maxLength=1000) |  |  |

- **API:**
  - `useBelgeOlustur` → `POST /belgeler`

## `/duyurular` — Duyurular

İzin: `duyuru:oku` · Modül: `duyuru` · Bileşen: `DuyuruListesi`

### `frontend/src/modules/duyuru/DuyuruListesi.tsx`

> Duyuru listesi — sunucu-taraflı tablo (kod/başlık/önem/durum) + detay çekmecesi + yeni duyuru. Yazma/yayın ``duyuru:yaz``.

- **Yetkiye bağlı:** `duyuru:yaz`
- **Adres parametresi:** `kayit`
- **Sütunlar:** Kod (`kod`) · Başlık (`baslik`) · Önem (`onem`) · Durum (`yayinda`)
- **Panel ve bölüm:** Duyurular
- **Gösterilen alan:** Yayında / Taslak
- **Düğme ve bağlantı:** Yeni duyuru
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · SunucuTablo
- **API:**
  - `useDuyurular` → `GET /duyurular`

#### `frontend/src/modules/duyuru/DuyuruDetay.tsx`

> Duyuru detayı (Drawer) — KPI şeridi (durum / önem / hedef) + okunur içerik bloğu + yayınla/kaldır (``duyuru:yaz``).

- **Yetkiye bağlı:** `duyuru:yaz`
- **Düğme ve bağlantı:** Yayınla · Yayından kaldır
- **Pencere ve onay:** çekmece: `duyuru?.baslik`
- **Durum ve görsel öğe:** DetayBekliyor
- **API:**
  - `useDuyuru` → `GET /duyurular/{id}`
  - `useDuyuruYayin` → `POST /duyurular/{id}/{aksiyon}`

#### `frontend/src/modules/duyuru/DuyuruFormu.tsx`

> Duyuru oluşturma formu (modal). Önem beyaz-listeden.

- **Sekme ve seçenek:** (Bilgi · Uyarı · Kritik)
- **Pencere ve onay:** pencere: Yeni duyuru

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `baslik` | Başlık | Input (maxLength=200) | zorunlu |  |
| `onem` | Önem | Select | zorunlu |  |
| `hedef_departman` | Hedef departman | Input (maxLength=100) |  |  |
| `icerik` | İçerik | Input.TextArea (maxLength=5000) |  |  |

- **API:**
  - `useDuyuruOlustur` → `POST /duyurular`

#### `frontend/src/modules/duyuru/rozetler.tsx`

> Duyuru rozetleri (önem) — AntD Tag + i18n.

## `/bakim-planlari` — Bakım

İzin: `bakim:oku` · Modül: `bakim` · Bileşen: `BakimPlanListesi`

### `frontend/src/modules/bakim/BakimPlanListesi.tsx`

> Bakım planları listesi — sunucu-taraflı tablo (ad/makine/tip/periyot/sonraki bakım/durum) + makine & durum filtresi + "yeni plan" (``bakim:yaz``) + takvim sekmesi (S-VB: bakım vadeleri ⊕ onaylı izinler tek zaman şeridinde). Tarihi geçmiş sonraki bakım vurgulanır.

- **Yetkiye bağlı:** `bakim:yaz`
- **KPI:** Aktif plan · Bu hafta vadesi · Gecikmiş · Toplam plan
- **Sütunlar:** Plan adı (`ad`) ↕ · Makine (`makine_id`) · Tip (`tip`) ↕ · Periyot (gün) (`periyot_gun`) · Son bakım (`son_bakim_tarihi`) · Sonraki bakım (`sonraki_bakim_tarihi`) ↕ · Durum (`aktif`)
- **Panel ve bölüm:** Bakım
- **Süzgeç ve denetim:** Switch: Durum · Segmented: Görünüm · Select: Makine · Select: Durum
- **Sekme ve seçenek:** Liste · Takvim · Aktif · Pasif
- **Düğme ve bağlantı:** Vade taraması · Yeni plan
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · OzetSerit · SunucuTablo
- **API:**
  - `useMakineSecenekleri` → `GET /makineler?siralama=kod&yon=asc`
  - `useBakimOzet` → `GET /bakim/ozet`
  - `useBakimPlaniGuncelle` → `PATCH /bakim-planlari/{id}`
  - `useBakimPlanlari` → `GET /bakim-planlari`
  - `useVadeTara` → `POST /bakim-planlari/vade-tara`

#### `frontend/src/modules/bakim/BakimPlaniFormu.tsx`

> Bakım planı oluşturma formu (modal). Makine beyaz-listeden seçilir; tip önleyici/kestirimci/ periyodik; periyot + son/sonraki bakım tarihleri opsiyoneldir.

- **Yetkiye bağlı:** `stok:oku`
- **Sekme ve seçenek:** {m.kod} — {m.ad} · (Önleyici · Kestirimci · Periyodik) · {m.kod} · {m.ad}
- **Pencere ve onay:** pencere: Yeni plan

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `makine_id` | Makine | Select (placeholder=Makine seçin) | zorunlu |  |
| `ad` | Plan adı | Input (maxLength=200) | zorunlu |  |
| `tip` | Tip | Select | zorunlu |  |
| `periyot_gun` | Periyot (gün) | InputNumber (min=1) |  |  |
| `son_bakim_tarihi` | Son bakım | DatePicker |  |  |
| `sonraki_bakim_tarihi` | Sonraki bakım | DatePicker |  |  |
| `yedek_parca_malzeme_id` | Yedek parça | Select (placeholder=Malzeme seçin) |  | Bakımda kullanılan ana yedek parçanın malzeme kartı. |
| `aciklama` | Açıklama | Input.TextArea (maxLength=1000) |  |  |

- **API:**
  - `useMakineSecenekleri` → `GET /makineler?siralama=kod&yon=asc`
  - `useMalzemeSecenekleri` → `GET /malzemeler`
  - `useBakimPlaniOlustur` → `POST /bakim-planlari`

#### `frontend/src/modules/bakim/BakimTakvimi.tsx`

> Bakım takvimi (S-VB) — aktif bakım planlarının sonraki bakım tarihleri + (ik:oku varsa) onaylı izinler tek aylık takvimde, tür pimi renkli. FE-only: mevcut uçlardan beslenir; İSG eğitim + kalibrasyon beslemeleri S26'da bağlanır.

- **Yetkiye bağlı:** `ik:oku`
- **API:**
  - `istekHepsi` → `POST /kimlik/yenile`
  - `(doğrudan)` → `GET /izin-talepleri?durum=onaylandi`

## `/tahminler` — AI Tahminleri

İzin: `ai:oku` · Modül: `ai` · Bileşen: `TahminPanosu`

### `frontend/src/modules/ai/TahminPanosu.tsx`

> AI Tahminleri ekranı — tür başına model durum kartları (Eğit aksiyonu `ai:egit`) + dört çıkarım sekmesi: kestirimci bakım riski, anomali taraması, OEE ufuk tahmini, stok kalan gün. Aktif model yoksa sekme eğitime yönlendirir (404 beklenen durumdur).

- **Yetkiye bağlı:** `ai:egit`
- **Sütunlar:** Makine (`makine_kod`) · Risk skoru (`risk_skoru`) · Seviye (`seviye`) · Veri günü (`veri_gunu`) · Makine (`makine_kod`) · Gün (`gun`) · Skor (`skor`) · Duruş (`durus_orani`) · Fire (`fire_orani`) · Performans (`performans`) · Malzeme (`kod`) · Mevcut (`mevcut_miktar`) · Günlük tüketim (`gunluk_tuketim`) · Kalan gün (`kalan_gun`) · Önerilen sipariş (`onerilen_siparis`)
- **Panel ve bölüm:** AI Tahminleri
- **Süzgeç ve denetim:** Select: Makine
- **Sekme ve seçenek:** #{s.makine_id} · Kestirimci bakım · Anomali tespiti · OEE tahmini · Stok ihtiyacı
- **Düğme ve bağlantı:** Yeniden eğit / Eğit
- **Durum ve görsel öğe:** Skeleton · okunamadı hâli var · BosDurum: Henüz eğitilmiş model yok — Bu tahmini görmek için önce modeli eğitin. · BosDurum: Bir şeyler ters gitti · BosDurum: Tahmin üretilecek veri yok · BosDurum: Anomali bulunamadı — Son gözlem penceresi normal görünüyor. · EGrafik
- **API:**
  - `useEgit` → `POST /tahmin/egit`
  - `useModeller` → `GET /tahmin/modeller`
  - `useTahmin` → `GET /tahmin/{TAHMIN_YOLUtur}`

## `/analitik` — Analitik

İzin: `analitik:oku` · Modül: `analitik` · Bileşen: `AnalitikPano`

### `frontend/src/modules/analitik/AnalitikPano.tsx`

> Analitik pano — modüller-arası KPI kartları + günlük üretim/OEE trend çizgileri. Dönem seçici (7/30/90 gün) tüm bloğu yeniden sorgular. ``analitik:oku`` korumalı (rota kapısı).

- **Sütunlar:** Enerji türü (`enerji_turu`) · Toplam (`toplam`)
- **Panel ve bölüm:** Analitik · Dönem OEE · Toplam üretim · Çalışan makine · Açık iş emri · Kritik stok · Kalite geçme oranı · İSG olayı · Geciken bakım · Günlük OEE trendi (%) · Günlük üretim (adet) · Enerji tüketimi (dönem)
- **Süzgeç ve denetim:** Segmented: Aralık
- **Sekme ve seçenek:** {{n}} gün
- **Durum ve görsel öğe:** EGrafik
- **API:**
  - `useKpi` → `GET /analitik/kpi?gun={gun}`
  - `useTrend` → `GET /analitik/trend?gun={gun}`

## `/raporlar` — Raporlar

İzin: `rapor:oku` · Modül: `rapor` · Bileşen: `RaporListesi`

### `frontend/src/modules/rapor/RaporListesi.tsx`

> Rapor listesi — sunucu-taraflı tablo (kod/tür/biçim/durum/boyut) + tür/durum filtresi + yeni rapor + indirme. Üretim sürerken durum canlı tazelenir (yoklama + `rapor.hazir`). Yazma ``rapor:yaz``.

- **Yetkiye bağlı:** `rapor:yaz`
- **Sütunlar:** Kod (`kod`) · Rapor türü (`tur`) · Biçim (`bicim`) · Durum (`durum`) · Satır (`satir_sayisi`) · Boyut (`boyut`) · Oluşturma (`olusturma_tarihi`) · (başlıksız) (`aksiyon`)
- **Panel ve bölüm:** Raporlar
- **Süzgeç ve denetim:** Select: `rapor.${anahtar}`
- **Sekme ve seçenek:** `rapor.${onek}_${s}`
- **Düğme ve bağlantı:** İndir [kapalı: `!indirilebilir(kayit.durum)`] · Yeni rapor
- **Bildirim:** error: Bir şeyler ters gitti
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · SunucuTablo
- **API:**
  - `raporuIndir` → `GET /raporlar/{raporId}/indir`
  - `useRaporlar` → `GET /raporlar?{sorguDizesiparam}`

#### `frontend/src/modules/rapor/RaporFormu.tsx`

> Yeni rapor modalı — tür + biçim + dönem seçimi → 202 (üretim arka planda başlar).

- **Yetkiye bağlı:** `esg:oku`
- **Süzgeç ve denetim:** Segmented
- **Sekme ve seçenek:** (Üretim · Stok · Kalite · Enerji · İş emri · Sürdürülebilirlik (ESG)) · {{n}} gün
- **Pencere ve onay:** pencere: Yeni rapor

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `tur` | Rapor türü | Select | zorunlu |  |
| `bicim` | Biçim | Radio.Group | zorunlu |  |
| `gun` | Dönem | Segmented | zorunlu |  |

- **API:**
  - `useRaporOlustur` → `POST /raporlar`

## `/kullanicilar` — Kullanıcılar

İzin: `kullanici:oku` · Modül: — · Bileşen: `KullaniciListesi`

### `frontend/src/modules/kimlik/KullaniciListesi.tsx`

> Kullanıcılar çalışma alanı — KPI şeridi (toplam/aktif/pasif/rol sayısı; `/kullanicilar/ozet`) + zengin tablo (avatar varlık hücre + rol çipleri + durum pimi) + "yeni kullanıcı" + satıra tıklayınca düzenleme (ad/roller/aktif/firma) — ikisi de ``kullanici:yaz``. Backend listesi yalnız sayfalama destekler.

- **Yetkiye bağlı:** `kullanici:yaz`
- **KPI:** Toplam kullanıcı · Aktif kullanıcı · Pasif kullanıcı · Rol sayısı
- **Sütunlar:** Ad soyad (`kullanici`) · Roller (`roller`) · Durum (`aktif`)
- **Panel ve bölüm:** Kullanıcılar
- **Gösterilen alan:** Aktif / Pasif
- **Düğme ve bağlantı:** Yeni kullanıcı
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · OzetSerit · SunucuTablo
- **API:**
  - `useKullaniciOzet` → `GET /kullanicilar/ozet`
  - `useKullanicilar` → `GET /kullanicilar`

#### `frontend/src/modules/kimlik/KullaniciFormu.tsx`

> Kullanıcı oluşturma + düzenleme formu (modal). Roller tenant rol kataloğundan (``GET /roller``) çoklu seçilir; parola en az 8 karakterdir (backend kuralıyla uyumlu). Düzenleme modunda e-posta salt-okunur, parola alanı yoktur; aktiflik anahtarı ve rol seçimi KENDİ hesabında kilitlidir (backend 422 korumasının UI yansıması). Firma alanı (S18 dış portal bağlantısı) yalnız `crm:oku` izni + `crm` modülü açıkken görünür — dis-panel kullanıcısı artık UI'dan bağlanabilir.

- **Yetkiye bağlı:** `rol:oku` · `crm:oku`
- **Süzgeç ve denetim:** Switch
- **Pencere ve onay:** pencere: Kullanıcıyı düzenle / Yeni kullanıcı

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `eposta` | E-posta | Input (maxLength=255, disabled=duzenlemeModu) | zorunlu, type 'email' |  |
| `ad_soyad` | Ad soyad | Input (maxLength=200) |  |  |
| `parola` | Parola | Input.Password (maxLength=128) | zorunlu, min 8 |  |
| `roller` | Roller | Select (mode=multiple, disabled=kendiHesabi, placeholder=Rol seçin) |  |  |
| `firma_id` | Firma (dış portal) | Select (placeholder=Firma seçin) |  | Dış portal kullanıcısını CRM firmasına bağlar; iç kullanıcıda boş bırakın. |
| `aktif` | Durum | Switch (disabled=kendiHesabi) |  |  |

- **API:**
  - `useModulAcik` → `GET /moduller`
  - `useFirmaSecenekleri` → `GET /firmalar?siralama=ad&yon=asc`
  - `useKullaniciGuncelle` → `PATCH /kullanicilar/{id}`
  - `useKullaniciOlustur` → `POST /kullanicilar`
  - `useRoller` → `GET /roller`

## `/abonelik` — Abonelik & Modüller

İzin: `abonelik:oku` · Modül: — · Bileşen: `AbonelikSayfasi`

### `frontend/src/modules/abonelik/AbonelikSayfasi.tsx`

> Abonelik & Modüller ekranı (S16 / ADR-0018, uiplani §11.1). Plan kartı (ad + dönem) + koltuk kullanımı progress (eşik renkli) + hat renkli modül entitlement matrisi + "deneysel" özellik bayrağı rozetleri. Salt-okunur: entitlement değişikliği platform tarafındadır (S17).

- **Panel ve bölüm:** Abonelik & Modüller · Plan · Başlangıç · Modüller · Özellik bayrakları
- **Durum ve görsel öğe:** Skeleton
- **API:**
  - `useAbonelik` → `GET /abonelik`

## `/webhooklar` — Webhooklar & API

İzin: `entegrasyon:oku` · Modül: — · Bileşen: `WebhookSayfasi`

### `frontend/src/modules/entegrasyon/WebhookSayfasi.tsx`

> Entegrasyon çalışma alanı `/webhooklar` (Yönetim, slate — uiplani §11.1): üç sekme — Webhook Abonelikleri · Teslimat Günlüğü · API Anahtarları. Gizli anahtar listede MASKELİDİR; tam değer yalnız oluşturma/anahtar-yenile yanıtında bir kez `BirKezModal` ile gösterilir.

- **Yetkiye bağlı:** `entegrasyon:yaz`
- **Sütunlar:** Ad (`ad`) · URL (`url`) · Olay türleri (`olay_turleri`) · Gizli anahtar (`gizli_anahtar`) · Aktif (`aktif`) · (başlıksız) (`aksiyon`)
- **Panel ve bölüm:** Webhooklar & API
- **Süzgeç ve denetim:** Switch: {kayit.ad}: Aktif
- **Sekme ve seçenek:** Webhook Abonelikleri · Teslimat Günlüğü · API Anahtarları
- **Düğme ve bağlantı:** Anahtarı yenile · Sil [tehlikeli] · Yeni webhook
- **Pencere ve onay:** onay: İmza anahtarı yenilensin mi? Eski anahtar geçersiz olur. · onay: Abonelik silinsin mi? · pencere: Yeni webhook

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `ad` | Ad | Input (maxLength=120, placeholder=ör. ERP köprüsü) | zorunlu |  |
| `url` | URL | Input (maxLength=500, placeholder=https://erp.ornek.com/fabrikaos-webhook) | zorunlu | https:// zorunlu (yalnız yerel testte http://localhost) |
| `olay_turleri` | Olay türleri | Select (mode=multiple, placeholder=Tüm olaylar) |  | Boş bırakılırsa tüm olaylara abone olur |

- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · SunucuTablo
- **API:**
  - `useAnahtarYenile` → `POST /webhooklar/{id}/anahtar-yenile`
  - `useOlayTurleri` → `GET /webhooklar/olay-turleri`
  - `useWebhooklar` → `GET /webhooklar`
  - `useWebhookGuncelle` → `PATCH /webhooklar/{id}`
  - `useWebhookOlustur` → `POST /webhooklar`
  - `useWebhookSil` → `DELETE /webhooklar/{id}`

#### `frontend/src/modules/entegrasyon/ApiAnahtarSekmesi.tsx`

> API anahtarları sekmesi — 3. taraf (ERP/e-Fatura) erişim anahtarları. Düz anahtar yalnız oluşturmada gösterilir (BirKezModal); listede önek + kapsam çipleri.

- **Yetkiye bağlı:** `entegrasyon:yaz`
- **Sütunlar:** Ad (`ad`) · Önek (`onek`) · Kapsamlar (`izinler`) · Son kullanım (`son_kullanim_tarihi`) · Aktif (`aktif`) · (başlıksız) (`aksiyon`)
- **Süzgeç ve denetim:** Switch: {kayit.ad}: Aktif
- **Düğme ve bağlantı:** Sil [tehlikeli] · Yeni API anahtarı
- **Pencere ve onay:** onay: Anahtar kalıcı olarak iptal edilsin mi? · pencere: Yeni API anahtarı

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `ad` | Ad | Input (maxLength=120, placeholder=ör. Logo ERP entegrasyonu) | zorunlu |  |
| `izinler` | Kapsamlar | Select (mode=multiple, placeholder=Kapsam seçin) | zorunlu | Anahtar yalnız seçilen okuma kapsamlarına erişir (en az ayrıcalık) |

- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · SunucuTablo
- **API:**
  - `useApiAnahtarGuncelle` → `PATCH /api-anahtarlari/{id}`
  - `useApiAnahtarlari` → `GET /api-anahtarlari`
  - `useApiAnahtarOlustur` → `POST /api-anahtarlari`
  - `useApiAnahtarSil` → `DELETE /api-anahtarlari/{id}`

#### `frontend/src/modules/entegrasyon/BirKezModal.tsx`

> "Bir kez göster" modalı — webhook gizli anahtarı / API anahtarı yalnız oluşturma anında tam döner; kullanıcı kopyalamadan kapatmasın diye belirgin uyarı taşır.

- **Süzgeç ve denetim:** Input: Anahtarı şimdi kaydedin
- **Düğme ve bağlantı:** Kopyala
- **Pencere ve onay:** pencere: Anahtarı şimdi kaydedin
- **Bildirim:** success: Kopyalandı
- **Durum ve görsel öğe:** Alert: Bu değer güvenlik nedeniyle bir daha gösterilmeyecek.

#### `frontend/src/modules/entegrasyon/TeslimatGunlugu.tsx`

> Webhook teslimat günlüğü sekmesi — durum pimli tablo + payload çekmecesi + "yeniden dene" (terminal başarısız dahil bir deneme daha kuyruğa alır).

- **Yetkiye bağlı:** `entegrasyon:yaz`
- **Sütunlar:** Olay (`olay_turu`) · Durum (`durum`) · Deneme (`deneme_sayisi`) · Yanıt kodu (`yanit_kodu`) · Son deneme (`son_deneme_tarihi`) · (başlıksız) (`aksiyon`)
- **Süzgeç ve denetim:** Select: Durum
- **Sekme ve seçenek:** Durum · Deneme · Yanıt kodu · Yanıt özeti · Sonraki deneme · Teslimat anahtarı
- **Düğme ve bağlantı:** Payload · Yeniden dene [kapalı: `kayit.durum === 'basarili'`]
- **Pencere ve onay:** çekmece: {secili.olay_turu} · #{secili.id}
- **Durum ve görsel öğe:** sayfalama, sıralama, arama ve süzgeç durumu ekran içinde tutulur (adreste değil) · okunamadı hâli var · SunucuTablo
- **API:**
  - `useTeslimatlar` → `GET /webhooklar/teslimatlar`
  - `useYenidenDene` → `POST /webhooklar/teslimatlar/{id}/yeniden-dene`

## `/onizleme` — OnizlemePano

İzin: — · Modül: — · Bileşen: `OnizlemePano`

### `frontend/src/modules/pano/OnizlemePano.tsx`

> Pano önizlemesi (yalnız DEV) — backend olmadan tasarımı statik demo veriyle gösterir. Aynı ``PanoIcerik`` sunum bileşenini besler (gerçek pano ile birebir görsel).

#### `frontend/src/modules/pano/PanoIcerik.tsx`

> Yönetici 360° pano — sunum katmanı (saf props). Hem gerçek (PanoSayfasi) hem demo (OnizlemePano) aynı düzeni besler: KPI sırası + filo OEE göstergesi + makine-bazlı OEE + durum dağılımı + son üretim.

- **Sütunlar:** Zaman (`zaman`) · Makine (`makine_id`) · Vardiya (`vardiya`) · Toplam adet (`toplam_adet`)
- **Panel ve bölüm:** Tekrar hoş geldiniz, {{ad}} Demo veri · Filo OEE · Çalışan makine · İzlenen makine · Kalite oranı · Filo OEE skoru · Makine bazlı OEE · Makine durum dağılımı · Son üretim kayıtları
- **Gösterilen alan:** Filo OEE skoru · Kullanılabilirlik · Performans · Kalite · Makine bazlı OEE · Makine durum dağılımı
- **Durum ve görsel öğe:** Empty: Henüz makine eklenmemiş. Üretim modülünden makine ekleyerek başlayın. · Skeleton · EGrafik: Filo OEE skoru · EGrafik: Makine bazlı OEE · Empty: Henüz üretim verisi yok. · EGrafik: Makine durum dağılımı

## `/onizleme/primitifler` — PrimitifVitrini

İzin: — · Modül: — · Bileşen: `PrimitifVitrini`

### `frontend/src/modules/onizleme/PrimitifVitrini.tsx`

> Tasarım vitrini (yalnız DEV) — "Kontrol Odası (Evrim)" desen sözlüğünün canlı kataloğu. Backend gerektirmez; statik demo veriyle her primitifi ve grafik üreticisini gösterir. Yeni bir ekran kurulurken buradaki kullanım örnekleri referanstır. Rota: ``/onizleme/primitifler``.

- **KPI:** Açık · Atandı · Devam ediyor · Kapandı · Filo OEE · Bugünkü üretim · Açık iş emri · Kritik stok · IE-1028 kapandı · Kritik stok: Filtre · IE-1036 başlatıldı
- **Panel ve bölüm:** Tasarım vitrini · Üretim trendi (7 gün) · Makine durum dağılımı · Stok hareketi (yığın) · Hata türü paretosu · Saatlik üretim ısı haritası · İş emirleri panosu (KanbanPano + VeriKart) · Uyarılar (UyariKarti) · 3 kalem kritik altında · Sözleşme 15 gün içinde bitiyor · Yeni duyuru yayınlandı · Risk matrisi (5×5) · Aktivite akışı · Satır-içi görselleştirme (MiniBar + DurumPim)
- **Gösterilen alan:** Yüksek
- **Süzgeç ve denetim:** Görünüm geçişi (liste / analiz)
- **Düğme ve bağlantı:** Komut paleti (⌘K)
- **Durum ve görsel öğe:** OzetSerit · EGrafik · KanbanPano · RiskMatrisi · AktiviteAkisi

## `/kontrol-planlari` — Kontrol planları

İzin: `kalite:oku` · Modül: `kalite` · Bileşen: `KontrolPlanlari`

### `frontend/src/modules/kalite/KontrolPlanlari.tsx`

> Kontrol planları (S26-A): ürün/operasyon başına ölçülen karakteristikler. Plan açılırken karakteristikler (tolerans, alt grup boyutu, cihaz) birlikte tanımlanır.

- **Yetkiye bağlı:** `kalite:yaz`
- **Sütunlar:** Plan (`kod`) · Operasyon (`operasyon`) · Karakteristik (`karakteristik_sayisi`)
- **Panel ve bölüm:** Kontrol planları
- **Sekme ve seçenek:** {c.kod} · {c.ad}
- **Düğme ve bağlantı:** Kontrol planı · Karakteristiği kaldır [tehlikeli] · Karakteristik ekle
- **Pencere ve onay:** pencere: Kontrol planı

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `ad` | Ad | Input (maxLength=200, placeholder=Mil işleme – son kontrol) | zorunlu |  |
| `operasyon` | Operasyon | Input (maxLength=200) |  |  |
| `[alan.name, ad]` | Karakteristik | Input (maxLength=200, placeholder=Mil çapı) | zorunlu |  |
| `[alan.name, birim]` | Birim | Input (maxLength=20) |  |  |
| `[alan.name, nominal]` | Nominal | InputNumber |  |  |
| `[alan.name, alt_tolerans]` | Alt tolerans | InputNumber |  |  |
| `[alan.name, ust_tolerans]` | Üst tolerans | InputNumber |  |  |
| `[alan.name, alt_grup_boyutu]` | Alt grup (n) | InputNumber (min=2, max=10) |  | Her ölçüm turunda kaç parça ölçülür (2–10). |
| `[alan.name, cihaz_id]` | Cihaz | Select |  |  |

- **Bildirim:** success: {{kod}} oluşturuldu
- **Durum ve görsel öğe:** OkunduysaBos · BosDurum: Henüz kontrol planı yok — Bir ürün ya da operasyon için ölçülecek karakteristikleri tanımlayın.
- **Gider:** `/kontrol-planlari/{id}`
- **API:**
  - `useCihazlar` → `GET /olcum-cihazlari`
  - `usePlanlar` → `GET /kontrol-planlari`
  - `usePlanOlustur` → `POST /kontrol-planlari`

## `/kontrol-planlari/:id` — KontrolPlaniDetay

İzin: `kalite:oku` · Modül: `kalite` · Bileşen: `KontrolPlaniDetay`

### `frontend/src/modules/kalite/KontrolPlaniDetay.tsx`

> Kontrol planı detayı (S26-A): karakteristikler, toleranslar, kart durumu; kartın kendisine geçiş.

- **Sütunlar:** # (`sira`) · Karakteristik (`ad`) · Tolerans (`tol`) · Alt grup (n) (`alt_grup_boyutu`) · Alt grup (`alt_grup_sayisi`) · Kart (`durum`)
- **Panel ve bölüm:** Plan
- **Düğme ve bağlantı:** Kontrol planları [→ /kontrol-planlari]
- **Gider:** `/karakteristikler/{id}/spc`
- **API:**
  - `usePlan` → `GET /kontrol-planlari/{id}`

## `/karakteristikler/:id/spc` — SpcKarti

İzin: `kalite:oku` · Modül: `kalite` · Bileşen: `SpcKarti`

### `frontend/src/modules/kalite/SpcKarti.tsx`

> SPC kontrol kartı (S26-A): X̄ ve R kartları, Western Electric ihlalleri, Cp/Cpk, ölçüm girişi. Kontrol limiti (sürecin sesi) ile tolerans (müşterinin isteği) aynı grafikte ayrı renktedir; ikisi karıştırılmasın. Limitler sabitlenmemişse her ölçümle yeniden hesaplanır — ekran bunu açıkça söyler ve faz-I bitince "limitleri sabitle" önerir.

- **Yetkiye bağlı:** `kalite:yaz`
- **KPI:** Alt grup · X̿ · Cp · Cpk · İhlal
- **Sütunlar:** # (`sira`) · Kural (`kural`) · Vaka (`vaka`)
- **Panel ve bölüm:** {k.ad} / SPC kartı · X̄ kartı (alt grup ortalaması) · R kartı (alt grup aralığı) · Ölçüm gir · Kural ihlalleri
- **Gösterilen alan:** X̄ kartı (alt grup ortalaması) · R kartı (alt grup aralığı)
- **Düğme ve bağlantı:** Kontrol planı [→ /kontrol-planlari/${k.plan_id}] · Limitleri sabitle · Alt grubu kaydet [submit] · Uygunsuzluk aç
- **Pencere ve onay:** onay: Limitler mevcut {{adet}} alt gruptan hesaplanıp sabitlensin mi? Sonraki ölçümler bu limitlere göre değerlendirilir.

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `[degerler, i]` | {i + 1}. | InputNumber (step=0.001) | zorunlu |  |

- **Bildirim:** warning: #{{sira}} kaydedildi; {{adet}} kural ihlali kalite ekibine bildirildi. · success: #{{sira}} kaydedildi · success: Limitler sabitlendi
- **Durum ve görsel öğe:** OzetSerit · Alert · EGrafik: X̄ kartı (alt grup ortalaması) · EGrafik: R kartı (alt grup aralığı)
- **Gider:** `/uygunsuzluklar?uygunsuzluk={uid}`
- **API:**
  - `useLimitSabitle` → `POST /karakteristikler/{id}/limitleri-sabitle`
  - `useOlcumGir` → `POST /karakteristikler/{id}/olcumler`
  - `useSpcKart` → `GET /karakteristikler/{id}/kart`

Ortak parçalar (sonraki bölümde): `UygunsuzlukFormu`

## `/olcum-cihazlari` — Ölçüm cihazları

İzin: `kalite:oku` · Modül: `kalite` · Bileşen: `OlcumCihazlari`

### `frontend/src/modules/kalite/OlcumCihazlari.tsx`

> Ölçüm cihazları (S26-A): kalibrasyon geçerliliği tek bakışta. Süresi geçmiş ya da kullanım dışı cihazla SPC ölçümü girilemez (ISO 9001 7.1.5) — liste bu yüzden önce bunu gösterir.

- **Yetkiye bağlı:** `kalite:yaz`
- **KPI:** Cihaz · Geçerli · Yaklaşıyor · Kullanılamaz
- **Sütunlar:** Cihaz (`kod`) · Konum (`konum`) · Geçerlilik (`gecerlilik`) · Sonraki kalibrasyon (`sonraki_kalibrasyon_tarihi`) · Kalibrasyon periyodu (`kalibrasyon_periyodu_gun`)
- **Panel ve bölüm:** Ölçüm cihazları
- **Düğme ve bağlantı:** Cihaz ekle
- **Pencere ve onay:** pencere: Cihaz ekle

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `kod` | Kod | Input (maxLength=50, placeholder=OC-001) | zorunlu |  |
| `ad` | Ad | Input (maxLength=200, placeholder=Dijital kumpas 0–150 mm) | zorunlu |  |
| `tur` | Tür | Input (maxLength=100) |  |  |
| `seri_no` | Seri no | Input (maxLength=100) |  |  |
| `konum` | Konum | Input (maxLength=200) |  |  |
| `kalibrasyon_periyodu_gun` | Kalibrasyon periyodu | InputNumber (min=1, max=3650, suffix=gün) |  |  |

- **Bildirim:** success: {{kod}} eklendi. İlk kalibrasyon kaydını girin.
- **Durum ve görsel öğe:** OzetSerit · OkunduysaBos · BosDurum: Henüz ölçüm cihazı yok — Kumpas, mikrometre gibi ölçüm ekipmanını ekleyip kalibrasyonlarını izleyin.
- **Gider:** `/olcum-cihazlari/{id}`
- **API:**
  - `useCihazlar` → `GET /olcum-cihazlari`
  - `useCihazOlustur` → `POST /olcum-cihazlari`

## `/olcum-cihazlari/:id` — OlcumCihaziDetay

İzin: `kalite:oku` · Modül: `kalite` · Bileşen: `OlcumCihaziDetay`

### `frontend/src/modules/kalite/OlcumCihaziDetay.tsx`

> Ölçüm cihazı detayı (S26-A): künye, geçerlilik, kalibrasyon geçmişi, yeni kalibrasyon kaydı.

- **Yetkiye bağlı:** `kalite:yaz`
- **Sütunlar:** Tarih (`tarih`) · Sonuç (`sonuc`) · Sertifika no (`sertifika_no`) · Kalibrasyon kurumu (`kurum`) · Açıklama (`aciklama`)
- **Panel ve bölüm:** {c.kod} · {c.ad} / Cihaz · Kalibrasyon geçmişi
- **Gösterilen alan:** Geçerlilik · Son kalibrasyon · Sonraki kalibrasyon · Kalibrasyon periyodu · Tür · Seri no · Konum
- **Sekme ve seçenek:** (Uygun · Ayarlandı · Uygunsuz)
- **Düğme ve bağlantı:** Ölçüm cihazları [→ /olcum-cihazlari] · Kalibrasyon kaydı
- **Pencere ve onay:** pencere: Kalibrasyon kaydı

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `tarih` | Tarih | DatePicker | zorunlu |  |
| `sonuc` | Sonuç | Select | zorunlu |  |
| `sertifika_no` | Sertifika no | Input (maxLength=100) |  |  |
| `kurum` | Kalibrasyon kurumu | Input (maxLength=200) |  |  |
| `aciklama` | Açıklama | Input.TextArea (maxLength=1000) |  |  |

- **Bildirim:** success: Kalibrasyon kaydedildi
- **Durum ve görsel öğe:** Alert: Bu cihazla ölçüm girilemez: kalibrasyon geçerli değil ya da cihaz kullanım dışı. Yeni kalibrasyon kaydı girin.
- **API:**
  - `useCihaz` → `GET /olcum-cihazlari/{id}`
  - `useKalibrasyonEkle` → `POST /olcum-cihazlari/{id}/kalibrasyonlar`

# Birden çok ekranda kullanılan modül parçaları

### `frontend/src/modules/kimlik/IkiAsamaKurulum.tsx`

> TOTP 2FA kurulum sihirbazı (S23 / ADR-0022) — iki yerde kullanılır: 1. Giriş ekranında, tenant 2FA'yı **zorunlu** kılmışsa (henüz tam oturum yok → geçici token), 2. Güvenlik ekranında, kullanıcı kendi isteğiyle açarken (normal oturum). Üç adım: QR/sır göster → authenticator kodunu doğrula → **kurtarma kodlarını bir kez göster**. Kurtarma kodları yalnız etkinleştirme yanıtında döner; kapatılınca bir daha gösterilemez — kullanıcı "kaydettim" onayı vermeden sihirbaz kapanmaz.

- **Süzgeç ve denetim:** Input: Doğrulama kodu · Checkbox: Kurtarma kodlarını güvenli bir yere kaydettim
- **Düğme ve bağlantı:** Devam [kapalı: `!uri`] · İptal · Etkinleştir [kapalı: `kod.trim().length < 6`] · Geri · Kodları kopyala · Tamam [kapalı: `!kaydettim`]
- **Durum ve görsel öğe:** Alert · Spin · Alert: Kurtarma kodlarınızı saklayın — Telefonunuza erişemezseniz bu kodlarla giriş yapabilirsiniz. Her kod bir kez kullanılır ve bu ekran bir daha gösterilmez.

Kullanan rotalar: `/giris`, `/guvenlik`

### `frontend/src/modules/isemri/IsEmriFormu.tsx`

> İş emri oluşturma formu (modal). Makine zorunlu; öncelik varsayılan "orta"; atama opsiyonel. ``hedef_tarih`` SLA hedefidir (S-VB): boş = SLA takibi yok.

- **Yetkiye bağlı:** `kullanici:oku` · `uretim:oku`
- **Sekme ve seçenek:** {m.kod} · {m.ad} · (Düşük · Orta · Yüksek · Kritik) · {u.kod} · {u.ad}
- **Pencere ve onay:** pencere: İş emri oluştur

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `baslik` | Başlık | Input (placeholder=Örn. Rulman değişimi) | zorunlu, max 200 |  |
| `makine_id` | Makine | Select (placeholder=Makine seçin) | zorunlu |  |
| `oncelik` | Öncelik | Select |  |  |
| `urun_id` | Ürün | Select (placeholder=Ürün seçin) |  | Ürün + miktar bağlanırsa kapanışta reçete stok tüketir (BOM). |
| `miktar` | Üretim miktarı | InputNumber (min=0.001) | zorunlu |  |
| `lot_no` | Lot numarası | Input (maxLength=50, placeholder=ör. LOT-2026-001) |  | İzlenebilirlik zinciri bu numarayla kurulur. |
| `hedef_tarih` | Hedef tarih (SLA) | DatePicker |  | Boş bırakılırsa SLA takibi yapılmaz. |
| `atanan_kullanici_id` | Atanan | Select (placeholder=Atanmamış) |  |  |
| `aciklama` | Açıklama | Input.TextArea (maxLength=1000, placeholder=Arıza/işlem detayı (opsiyonel)) |  |  |

- **API:**
  - `useMakineSecenekleri` → `GET /makineler?siralama=kod&yon=asc`
  - `useUrunSecenekleri` → `GET /urunler?aktif=true`
  - `useIsEmriOlustur` → `POST /is-emirleri`
  - `useKullaniciSecenekleri` → `GET /kullanicilar`

Kullanan rotalar: `/makineler/:id`, `/is-emirleri`

### `frontend/src/modules/uretim/UretimGirisFormu.tsx`

> Üretim verisi giriş formu (modal). OEE girdileri: planlanan/duruş süresi, toplam/sağlam adet, ideal çevrim. ``makineId`` verilirse makine alanı önseçili ve kilitli gelir (makine detayından).

- **Sekme ve seçenek:** {m.kod} · {m.ad}
- **Pencere ve onay:** pencere: Üretim girişi

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `makine_id` | Makine | Select (disabled=makineId != null, placeholder=Makine seçin) | zorunlu |  |
| `vardiya` | Vardiya | Select (placeholder=Vardiya seçin) |  |  |
| `planlanan_sure_dk` | Planlanan süre | InputNumber (min=0, addonAfter=dk) | zorunlu |  |
| `durus_sure_dk` | Duruş | InputNumber (min=0, addonAfter=dk) |  |  |
| `toplam_adet` | Toplam adet | InputNumber (min=0, precision=0) | zorunlu |  |
| `saglam_adet` | Sağlam adet | InputNumber (min=0, precision=0) | zorunlu, özel denetim |  |
| `ideal_cevrim_sn` | İdeal çevrim | InputNumber (min=0, addonAfter=sn) | zorunlu |  |

- **API:**
  - `useMakineSecenekleri` → `GET /makineler?siralama=kod&yon=asc`
  - `useUretimGiris` → `POST /uretim-verileri`

Kullanan rotalar: `/makineler/:id`, `/uretim-verileri`

### `frontend/src/modules/isemri/rozetler.tsx`

> İş emri öncelik + durum rozetleri (renk + i18n etiket). AntD Tag tabanlı.

Kullanan rotalar: `/is-emirleri`, `/uretim-plani`, `/izlenebilirlik`

### `frontend/src/modules/durus/DurusKaydiFormu.tsx`

> Duruş kaydı oluşturma formu (modal). Makine + neden beyaz-listeden seçilir; aralık RangePicker'dır (bitiş > başlangıç doğrulaması backend'de de zorlanır — 422).

- **Sekme ve seçenek:** {m.kod} · {m.ad} · {n.ad} ((Planlı · Plansız))
- **Pencere ve onay:** pencere: Yeni duruş

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `makine_id` | Makine | Select (placeholder=Makine seçin) | zorunlu |  |
| `neden_id` | Neden | Select (placeholder=Neden seçin) | zorunlu |  |
| `aralik` | Zaman aralığı | DatePicker.RangePicker | zorunlu |  |
| `aciklama` | Açıklama | Input.TextArea (maxLength=500) |  |  |

- **API:**
  - `useMakineSecenekleri` → `GET /makineler?siralama=kod&yon=asc`
  - `useDurusKaydiOlustur` → `POST /durus-kayitlari`
  - `useDurusNedenleri` → `GET /durus-nedenleri`

Kullanan rotalar: `/durus-kayitlari`, `/vardiyalar`

### `frontend/src/modules/stok/MalzemeFormu.tsx`

> Malzeme oluşturma/düzenleme formu (modal). ``malzeme`` verilirse düzenleme (``kod`` sabit), yoksa oluşturma. Miktar eşikleri (min/max/kritik) InputNumber; birim beyaz-listeden Select.

- **Pencere ve onay:** pencere: Düzenle / Yeni malzeme

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `kod` | Kod | Input | zorunlu, max 50 |  |
| `ad` | Ad | Input | zorunlu, max 200 |  |
| `birim` | Birim | Select | zorunlu |  |
| `kategori` | Kategori | Input |  |  |
| `min_stok` | Min | InputNumber (min=0) |  |  |
| `max_stok` | Maks | InputNumber (min=0) |  |  |
| `kritik_stok` | Kritik eşik | InputNumber (min=0) |  |  |

- **API:**
  - `useMalzemeGuncelle` → `PATCH /malzemeler/{id}`
  - `useMalzemeOlustur` → `POST /malzemeler`

Kullanan rotalar: `/malzemeler`, `/malzemeler/:id`

### `frontend/src/modules/stok/StokHareketFormu.tsx`

> Stok hareketi formu (modal). ``malzeme`` seçiliyse açılır; tür giriş/çıkış (+ eski mutlak düzeltme yalnız ``stok:duzeltme`` iznine görünür; sayım farkı için Sayımlar akışı kullanılır). S25: lokasyon ve lot seçilebilir; girişte "Hızlı mal kabul" irsaliye no ister ve sonra siparişin resmî teslimiyle eşleşir (ADR-0024 §4b). Submit → bakiye + kritik canlı yansır.

- **Yetkiye bağlı:** `stok:duzeltme`
- **Süzgeç ve denetim:** Checkbox: Hızlı mal kabul
- **Sekme ve seçenek:** Giriş · Çıkış · Düzeltme · {d.kod} / {l.kod} · {l.ad}
- **Pencere ve onay:** pencere: Stok hareketi — {malzeme?.kod ?? ''}

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `tur` | Hareket türü | Select | zorunlu |  |
| `miktar` | Miktar | InputNumber (min=0.001, suffix=malzeme?.birim) | zorunlu |  |
| `lokasyon_id` | Lokasyon | Select (placeholder=ANA / GENEL) |  |  |
| `lot_no` | Lot no | Input (maxLength=60) | zorunlu |  |
| `hizli_kabul` | — | Checkbox |  | Malı hemen stoğa alır, sipariş eşleştirmesi sonra yapılır. Aynı irsaliye no ile teslim alındığında çift sayılmaz. |
| `kaynak` | İrsaliye no | Input (maxLength=40) | zorunlu |  |
| `aciklama` | Açıklama | Input.TextArea |  |  |

- **API:**
  - `useDepolar` → `GET /depolar`
  - `useStokHareketEkle` → `POST /stok-hareketleri`

Kullanan rotalar: `/malzemeler`, `/malzemeler/:id`

### `frontend/src/modules/finans/FaturaPim.tsx`

> Fatura ve ödeme durum/tür pimleri (nokta + etiket; renk tek başına anlam taşımaz).

Kullanan rotalar: `/faturalar`, `/odemeler`

### `frontend/src/modules/finans/OdemeFormu.tsx`

> Tahsilat / ödeme kaydı (modal). Faturadan açılırsa firma, fatura ve açık tutar dolu gelir. Her açılışta yeni bir Idempotency-Key üretilir: aynı pencerede çift tık ya da ağ kopması ikinci ödeme yazmaz. Firmaya ödeme ``finans:onay`` ister (düğme yetkiye göre görünür).

- **Yetkiye bağlı:** `finans:onay`
- **Süzgeç ve denetim:** Segmented
- **Sekme ve seçenek:** {f.kod} · Açık {paraBicim(f.acik_tutar, f.par…} · Tahsilat · Ödeme · (Havale/EFT · Nakit · Kredi kartı · Çek · Senet)
- **Pencere ve onay:** pencere: Yeni tahsilat / Yeni ödeme

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `tur` | Tür | Segmented (disabled=!!fatura) |  |  |
| `firma_id` | Firma | Select (disabled=!!fatura) | zorunlu |  |
| `fatura_id` | Fatura | Select (disabled=!!fatura \|\| !firmaId) |  | Seçilirse tutar faturanın açık tutarını aşamaz; fatura tamamlanınca kapanır. |
| `tutar` | Tutar | InputNumber (min=0.01, suffix=₺, step=0.01) | zorunlu |  |
| `tarih` | Tarih | DatePicker | zorunlu |  |
| `yontem` | Yöntem | Select |  |  |
| `aciklama` | Not | Input (maxLength=500) |  |  |

- **API:**
  - `useFirmaSecenekleri` → `GET /firmalar?siralama=ad&yon=asc`
  - `useFaturalar` → `GET /faturalar`
  - `useOdemeOlustur` → `POST /odemeler`

Kullanan rotalar: `/faturalar`, `/odemeler`

### `frontend/src/modules/kalite/UygunsuzlukFormu.tsx`

> Uygunsuzluk (CAPA vakası) oluşturma formu (modal). Başlık zorunlu; önem beyaz-listeden. Makine / tedarikçi / kaynak kontrol / sorumlu opsiyonel; seçiciler ad gösterir, okuma izni yoksa (ör. `crm:oku` olmayan kalite kullanıcısı) ilgili seçici gizlenir. Yeni vaka ``acik`` durumunda başlar. Tedarikçi seçimi giriş muayenesi uygunsuzluğunu firmaya bağlar (ADR-0025).

- **Yetkiye bağlı:** `crm:oku` · `kullanici:oku`
- **Sekme ve seçenek:** {m.kod} · {m.ad} · (Düşük · Orta · Yüksek · Kritik)
- **Pencere ve onay:** pencere: Yeni uygunsuzluk

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `makine_id` | Makine | Select |  |  |
| `tedarikci_firma_id` | Tedarikçi | Select |  | Giriş muayenesinde kaynak bir tedarikçiyse seçin; firma kartında görünür. |
| `sorumlu_kullanici_id` | Sorumlu | Select |  |  |
| `baslik` | Başlık | Input | zorunlu, max 200 |  |
| `aciklama` | Açıklama | Input.TextArea (maxLength=2000) |  |  |
| `onem` | Önem | Select | zorunlu |  |
| `kaynak_kontrol_id` | Kaynak kontrol | InputNumber (min=1) |  |  |

- **API:**
  - `useKullaniciSecenekleri` → `GET /kullanicilar`
  - `useFirmaSecenekleri` → `GET /firmalar?siralama=ad&yon=asc`
  - `useKaliteMakineSecenekleri` → `GET /kalite/makine-secenekleri`
  - `useUygunsuzlukOlustur` → `POST /uygunsuzluklar`

Kullanan rotalar: `/uygunsuzluklar`, `/karakteristikler/:id/spc`

### `frontend/src/modules/ik/IzinFormu.tsx`

> İzin talebi oluşturma formu (modal). ``personelId`` verilirse personel alanı gizlenir (personel detayından açıldığında). Tarih aralığı seçilir; gün sayısı sunucuda hesaplanır. Yıllık izinde kalan bakiye gösterilir (S26-B); asıl kapı onaydadır (aşım 409).

- **Sekme ve seçenek:** {p.ad} {p.soyad} · {p.sicil_no} · (Yıllık · Mazeret · Hastalık · Ücretsiz · Doğum · Babalık)
- **Pencere ve onay:** pencere: Yeni izin talebi

| Alan | Etiket | Girdi | Kural | Yardım |
|---|---|---|---|---|
| `personel_id` | Personel | Select | zorunlu |  |
| `izin_turu` | İzin türü | Select | zorunlu |  |
| `aralik` | Tarih aralığı | DatePicker.RangePicker | zorunlu |  |
| `aciklama` | Açıklama | Input.TextArea (maxLength=1000) |  |  |

- **Durum ve görsel öğe:** Alert: Talep {{talep}} gün, kalan bakiye {{kalan}} gün. Bu talep onaylanamaz. / Kalan yıllık izin: {{kalan}} gün.
- **API:**
  - `useIzinOlustur` → `POST /izin-talepleri`
  - `useIzinBakiyesi` → `GET /personeller/{personelId}/izin-bakiyesi`
  - `usePersonelSecenekleri` → `GET /personeller?siralama=ad&yon=asc`

Kullanan rotalar: `/personeller/:id`, `/izin-talepleri`

### `frontend/src/modules/ik/rozetler.tsx`

> İK rozetleri (izin durumu/türü + zimmet durumu) — AntD Tag + i18n.

Kullanan rotalar: `/personeller/:id`, `/izin-talepleri`

# Ortak bileşenler ve kabuk

### `frontend/src/App.tsx`

> Rota ağacı + açılışta sessiz giriş (bootstrap). Mount'ta ``oturumBaslat`` saklı refresh ile sessiz giriş dener; tamamlanana dek tam ekran yükleniyor gösterilir. Korunan rotalar oturum + (gerekiyorsa) izin kapılarından geçer.

- **Düğme ve bağlantı:** Tekrar dene
- **Durum ve görsel öğe:** Spin · Alert: Sunucuya ulaşılamadı — Oturumunuz duruyor; bağlantı gelince kaldığınız yerden devam edersiniz.
- **API:**
  - `oturumBaslat` → `GET /kimlik/ben`

### `frontend/src/Kok.tsx`

- **Durum ve görsel öğe:** BosTablo

### `frontend/src/main.tsx`

> Uygulama girişi — sağlayıcı yığını: ConfigProvider (koyu tema) → AntD App (message bağlamı) → QueryClient → Router → App. i18n yan etkiyle başlatılır.

### `frontend/src/components/AktiviteAkisi.tsx`

> Aktivite akışı / zaman çizelgesi — renkli nokta + başlık + (opsiyonel) açıklama + zaman. Panolarda son olaylar, detay ekranlarında yaşam döngüsü aşamaları için. AntD ``Timeline``.

- **Durum ve görsel öğe:** BosDurum: —

### `frontend/src/components/BosDurum.tsx`

> Boş durum — "kayıt yok"u öğreten sakin blok: ikon + başlık + açıklama + opsiyonel aksiyon. Tablolarda (SunucuTablo emptyText) ve kart gövdelerinde kullanılır.

### `frontend/src/components/BosTablo.tsx`

> Tablo/seçicilerin varsayılan boş hali (ConfigProvider ``renderEmpty``). Ekrandaki bir veri okunamadıysa "Veri yok" yerine bunu söyler; "kayıt yok" yalnız okunan boş listeye denir.

- **Durum ve görsel öğe:** Empty: Veri okunamadı

### `frontend/src/components/DetayBekliyor.tsx`

> Detay çekmecesinin gövdesi henüz yokken: yükleniyorsa iskelet, okunamadıysa neden + yeniden dene. (Eskiden çekmece boş açılıyor ve boş kalıyordu.)

- **Düğme ve bağlantı:** Tekrar dene
- **Durum ve görsel öğe:** Skeleton · Alert: Kayıt okunamadı

### `frontend/src/components/DetayOgeleri.tsx`

> Detay çekmecesi paylaşılan primitifleri (Kontrol Odası dili): - ``DetayIstatSira``: 2-4 metrikli kompakt istatistik şeridi (büyük mono değer + soluk etiket, ince ayraçlı ızgara). Detay bölmesinin üstünde bağlam verir. - ``DurumZamanCizelgesi``: bir durum makinesinin mutlu yolunu dikey ``Steps`` olarak çizer; ``mevcut`` ilerlemeyi belirler (tamamlanan aşamalar işaretli). Olumsuz terminal (iptal/ feshedildi) ``olumsuz`` ile verilir ve mevcut durum o ise mutlu yol soluk (bekliyor) gösterilir, en alta kırmızı hata düğümü eklenir — kayıt normal akıştan çıkmıştır. Tümü salt sunum; veri çağıran çekmecenin kendi hook'undan gelir.

### `frontend/src/components/DisaAktarMenu.tsx`

> Liste dışa aktarma menüsü (S27-B, ADR-0046): ekrandaki arama, süzgeç ve sıralamayla **tüm** sayfaları çeker (100'lük sayfalar, en çok 5.000 satır) ve CSV ya da Excel indirir. Sınır aşılırsa kullanıcıya söylenir ve süzgeç daraltması önerilir; sessizce kesilmez. Excel yazıcısı yalnız ilk kullanımda yüklenir (ayrı parça).

- **Düğme ve bağlantı:** Dışa aktar
- **Menü ve satır eylemi:** Excel (.xlsx) · CSV (;)
- **Bildirim:** warning: İlk {{sinir}} kayıt indirildi (toplam {{toplam}}). Hepsi için süzgeci daraltın. · success: {{adet}} kayıt indirildi · error: Dışa aktarma yapılamadı. Bağlantıyı kontrol edip tekrar deneyin.
- **API:**
  - `istekSayfali` → `POST /kimlik/yenile`

### `frontend/src/components/DurumPim.tsx`

> Durum pimi — birleşik "nokta + etiket" göstergesi (renk körlüğü güvenli: renk tek başına anlam taşımaz, nokta + metin birlikte). Modül durumları AntD ``Tag`` yerine bu tek dili konuşur; ikiz/kiosk LED'leri de aynı sözlükten beslenir. Saf sunum: etiket çevrilmiş gelir.

- **Gösterilen alan:** `${anahtarOnek}${durum}`

### `frontend/src/components/DurumRozet.tsx`

> Makine durum rozeti — renk + nokta + etiket. Renk tek başına anlam taşımaz (renk körlüğü için nokta + metin birlikte). Etiket i18n'den gelir; bilinmeyen durum ham gösterilir.

### `frontend/src/components/FiltreCubugu.tsx`

> Filtre çubuğu — board/grid görünümlerinin üstünde tutarlı araç şeridi (kayıt sayacı + arama + filtreler). Liste görünümünde bu iş ``SunucuTablo``'nun kendi araç çubuğunda yapılır; bu çubuk tabloyu olmayan görünümlere (kanban, kart grid) aynı düzeni taşır.

### `frontend/src/components/GorunumGecis.tsx`

> Görünüm geçişi — Liste / Board / Analiz ``Segmented``'i. Durum-odaklı modüllerde board gösterilir; grafik-zengin modüllerde analiz. Kontrollü (``deger``/``degisti``); ekran isterse rota/query state'e bağlar (deep-link + geri davranışı). Etiketler i18n ``gorunum.*``.

- **Süzgeç ve denetim:** Segmented: Görünüm
- **Sekme ve seçenek:** `gorunum.${g}`

### `frontend/src/components/KanbanPano.tsx`

> Genelleştirilmiş kanban panosu — durum sütunları + kartlar. ``IsEmriKanban``'dan soyutlandı: kolonlar (durum + renk + başlık), öğeleri kolon anahtarına göre istemcide gruplar, her kartı ``kartCiz`` ile çizer. Kolon başlığı durum noktası + sayaç taşır. Yatay kaydırmalı (çok kolon).

### `frontend/src/components/KayitSecici.tsx`

> Form alanı: kayıt adıyla seçim. Listeyi okuma izni yoksa eskisi gibi kayıt numarası girilir, çünkü form izni ile liste izni ayrıdır (ör. isg:yaz var, ik:oku yok) ve kayıt açılabilmelidir.

- **Süzgeç ve denetim:** InputNumber: (etiketsiz) · Select: (etiketsiz)

### `frontend/src/components/KomutPaleti.tsx`

> Komut paleti (⌘K) — global gezinme. Menüden beslenir + RBAC süzgeçli (yalnız yetkili olduğun sayfalar). Arama + klavye gezinmesi (↑/↓/Enter); satır başında modül hat rengi noktası. Kontrollü (``acik``/``kapat``); ⌘K global kısayolu ve tetikleyici kabukta bağlanır. S27-A: 2+ karakterde içerik araması da yapılır (makine, malzeme, iş emri, firma, belge, personel); sunucu yalnız okuma izni ve modülü açık kaynakları döner. Sayfalar ve kayıtlar tek klavye listesindedir.

- **Süzgeç ve denetim:** Input: Sayfa ya da kayıt ara…
- **Pencere ve onay:** pencere: (başlıksız)
- **API:**
  - `useIcerikArama` → `GET /ara?q={encodeURIComponentterim}&limit=5`

### `frontend/src/components/KpiKart.tsx`

> KPI metrik kartı — büyük mono sayı + hat renkli ikon plakası + opsiyonel dönemsel delta veya alt etiket. ``renk`` modül hat renginden gelir (tema/modulKimlik.BOLUM_RENGI).

- **Durum ve görsel öğe:** MiniTrend

### `frontend/src/components/Marka.tsx`

> Marka kilidi: gösterge/dial motifi (izleme/kontrol odası kimliği) + "FabrikaOS" sözcük markası.

### `frontend/src/components/MiniBar.tsx`

> Satır-içi mini oran barı — ``deger``/``enBuyuk`` oranınca dolan ince bar. Renk semantiktir (eşik geçişini çağıran ekran verir: OEE ≥85 yeşil / stok kritik altı kırmızı vb.). Tablolarda "sayı + bar" birlikte okunur; bar tek başına değil (erişilebilirlik). Saf sunum.

### `frontend/src/components/MiniTrend.tsx`

> Küçük sparkline — KpiKart ve tablo hücrelerinde trend sinyali. ``EGrafik`` + saf ``sparklineSecenek`` üstünde ince bir sarmalayıcı. 2'den az nokta varsa çizilmez.

- **Durum ve görsel öğe:** EGrafik

### `frontend/src/components/OkunduysaBos.tsx`

> "Kayıt yok" metnini yalnız veri gerçekten okunduysa gösterir; okunamadıysa bunu söyler. ``veri`` sorgunun ``data``sıdır (undefined = yanıt gelmedi).

- **Durum ve görsel öğe:** BosDurum: Veri okunamadı — Bu ekrandaki bilgilerin bir kısmı sunucudan alınamadı; eksik görünen değerler sıfır ya da boş demek değildir.

### `frontend/src/components/OranSatiri.tsx`

> Etiketli oran çubuğu — OEE bileşenleri (kullanılabilirlik/performans/kalite) gibi 0–100 değerleri ince yatay bar + monospace yüzde ile gösterir. Saf sunum; veri ekrandan gelir.

### `frontend/src/components/OzetSerit.tsx`

> Özet şeridi — modül üstü KPI/özet kartları (3-4 metrik). Her metrik ``KpiKart`` olur; ikon plakası modül hat rengini (``renk``) taşır. ``yukleniyor`` iken sakin skeleton ızgarası. Veri ``use<Modul>Ozet()`` hook'undan gelen küçük ``/ozet`` yanıtından beslenir.

- **Durum ve görsel öğe:** Skeleton

### `frontend/src/components/PanelKart.tsx`

> Enstrüman-panel kartı — üst iç ışık çizgisi + başlıkta hat renkli ince aksan çubuğu + sağ "extra" alanı. Panolar, analiz ve detay bölmeleri bu kartla kurulur (AntD ``Card`` üstünde ince bir "deri"). ``renk`` verilmezse aksan vurgu mavisine düşer.

### `frontend/src/components/RiskMatrisi.tsx`

> 5×5 risk matrisi ısı görseli — olasılık (x) × şiddet (y); hücrede sayaç, hücre rengi risk seviyesinden gelir. Hücreye tıklama liste filtresini tetikler (``onHucre``). Skor/seviye mantığı çağıran ekrandan (``renk`` fonksiyonu) gelir — bileşen jenerik ve isg'den bağımsız.

- **Düğme ve bağlantı:** Olasılık {olasilik}, Şiddet {siddet}: {n}

### `frontend/src/components/SadeListe.tsx`

> Sade liste: antd 6'da `List` kullanımdan kalktı (bir sonraki major'da kaldırılacak) ve yerine önerilen `Listy` sanal kaydırmalı, sabit yükseklikli bir bileşen; çekmece ve kart içindeki birkaç satırlık listeler için uygun değil. Projede kullanılan alt küme (dataSource, renderItem, boş metin, başlık, yükleniyor; öğede eylemler; avatar/başlık/açıklama) anlamsal <ul>/<li> ile burada. Görünüm eski küçük antd listesiyle aynı ritimde.

- **Durum ve görsel öğe:** Spin · Empty

### `frontend/src/components/SayfaBaslik.tsx`

> Ekran başlığı — modül kimlikli: hat rengi plakasında modül ikonu + bölüm kırıntısı + başlık + opsiyonel alt metin (sol) ve sağ aksiyon alanı. Kimlik rotadan otomatik çözülür (tema/modulKimlik); router dışı render'da (test) sakin varsayılana düşer.

### `frontend/src/components/SayfaBulunamadi.tsx`

> 404 — tanımsız adres. Eskiden her bilinmeyen yol sessizce /pano'ya yönleniyordu: yanlış yazılmış ya da kaldırılmış bir bağlantı "çalışıyor" gibi görünüp kullanıcıyı başka bir ekrana atıyordu. Artık hangi adresin bulunamadığı söylenir ve iki çıkış verilir. Kabuksuz çizilir (oturum gerekmez); kabuk menüsü oturum açıksa panodan zaten erişilir.

- **Düğme ve bağlantı:** FabrikaOS [→ /] · Panoya dön · Ana sayfa
- **Gider:** `/pano` · `/`

### `frontend/src/components/SayfaKapsayici.tsx`

> Sayfa kapsayıcısı — standart genişlik (``enGenis``, vars. 1320) + üstte modül hat şeridi. Hat rengi rotadan otomatik çözülür (``yolKimlik``); router dışı render'da (test) sakin varsayılana düşer. Ekranlar bunu en dış sarmalayıcı olarak kullanır (SayfaBaslik'ten önce).

### `frontend/src/components/SayfaYukleniyor.tsx`

> Rota parçası yüklenirken içerik alanında gösterilen sade yükleniyor durumu (S27-A).

- **Durum ve görsel öğe:** Spin: Yükleniyor…

### `frontend/src/components/SunucuTablo.tsx`

> Sunucu-taraflı standart tablo — ``meta`` uyumlu sayfalama + sıralama + arama + filtre. Tek sorumluluk: AntD Table'ın etkileşimlerini (sayfa/boyut/sıralama) ``SayfaParam``a çevirip ``paramDegistir`` ile yukarı bildirmek. Veri çekme TanStack Query hook'unda (useSayfaliSorgu) yapılır; bu bileşen sunum + parametre köprüsüdür. Sıralama **kontrollüdür** (aktif ok param'dan).

- **Süzgeç ve denetim:** Input: (etiketsiz)
- **Düğme ve bağlantı:** Dışa aktar menüsü
- **Durum ve görsel öğe:** okunamadı hâli var · BosDurum: Veri okunamadı — Bu ekrandaki bilgilerin bir kısmı sunucudan alınamadı; eksik görünen değerler sıfır ya da boş demek değildir. · BosDurum: Kayıt bulunamadı

### `frontend/src/components/UyariKarti.tsx`

> Uyarı kartı — önem-renkli (bilgi/uyarı/kritik) hafif tint + eş-renk yumuşak kenar + renkli ikon (AntD Alert token deseni). Kalite/İSG/bakım/stok panolarında kritik sinyalleri öne çıkarır. Renk tek başına anlam taşımaz: ikon + başlık metni birlikte (erişilebilirlik).

### `frontend/src/components/VeriDurumSeridi.tsx`

> Veri durum şeridi — çevrimdışıyken ya da ekrandaki bir veri okunamadığında uyarır ve yeniden denetir. Böylece boş liste ya da "—" gerçek bir "kayıt yok" sanılmaz. Sorun yoksa hiç çizilmez.

- **Düğme ve bağlantı:** Tekrar dene
- **Durum ve görsel öğe:** Alert: Çevrimdışısınız / Veri okunamadı — Ekrandaki bilgiler güncel olmayabilir. Bağlantı gelince kendiliğinden yenilenir; şimdi başlattığınız kayıt işlemi o ana dek bekler, sayfayı kapatmayın. / Bu ekrandaki bilgilerin bir kısmı sunucudan alınamadı; eksik görünen değerler sıfır ya da boş demek değildir.

### `frontend/src/components/VeriKart.tsx`

> Board/grid varlık kartı — üst satır (kod + durum/öncelik pimi) + başlık + meta çipleri + alt (footer: durum geçiş butonları / yaş). Kanban kartları ve belge grid'i bu kartı kullanır. ``onClick`` varsa tümüyle tıklanabilir + klavye erişilebilir (Enter/Boşluk). ``.kanban-kart`` deseni.

### `frontend/src/components/YetkisizSayfa.tsx`

> 403 — gerekli izne sahip olmayan kullanıcı için.

- **Düğme ve bağlantı:** Panoya dön
- **Durum ve görsel öğe:** Result: Bu sayfaya yetkiniz yok
- **Gider:** `/`

### `frontend/src/components/grafik/EGrafik.tsx`

> İnce ECharts sarmalayıcısı — init / setOption / resize / dispose yaşam döngüsünü yönetir. Seçenekler ``grafikSecenek.ts`` saf üreticilerinden gelir (tek doğruluk kaynağı). Kapsayıcı yeniden boyutlandığında grafik ``ResizeObserver`` ile otomatik ölçeklenir; unmount'ta dispose edilir (bellek sızıntısı yok). Tuval ekran okuyucuya görünmez; ``role="img"`` için erişilebilir ad ``etiket``ten, yoksa seçenekteki başlıktan gelir (S27-B, WCAG 1.1.1).

### `frontend/src/layouts/UygulamaKabugu.tsx`

> Uygulama kabuğu — bölümlü sol kenar çubuğu (RBAC filtreli menü + hat renkli grup başlıkları + alt tenant kartı) + üst bar (arama, saat, canlı durum, dil, bildirim, kullanıcı+rol) + içerik (Outlet). Modül ikonları/renkleri tek kaynaktan: tema/modulKimlik.

- **Sekme ve seçenek:** `b`
- **Düğme ve bağlantı:** Ara… · Dil
- **Menü ve satır eylemi:** `o.etiketAnahtari` · Çıkış
- **Durum ve görsel öğe:** SayfaYukleniyor
- **Gider:** `/giris`
- **API:**
  - `cikisYap` → `POST /kimlik/cikis`
  - `useModulAcik` → `GET /moduller`

### `frontend/src/modules/bildirim/BildirimZili.tsx`

> Üst bar bildirim zili — okunmamış rozet + açılır son bildirimler paneli (S-VB). Rozet `GET /bildirimler/ozet`ten beslenir; `bildirim.yeni` WS sinyali olayIsle'de özeti geçersizleştirir → sayaç yenilemesiz artar. Satıra tıklama okundu işaretler ve (derin-bağlantı verisi varsa) ilgili kayda gider.

- **Düğme ve bağlantı:** Tümünü okundu say [kapalı: `(ozet.data?.okunmamis ?? 0) === 0`] · Bildirim tercihleri · Bildirimler
- **Durum ve görsel öğe:** Spin · OkunduysaBos · Empty: Bildirim yok
- **Gider:** `/bildirim-tercihleri`
- **API:**
  - `useBildirimOkundu` → `POST /bildirimler/{id}/okundu`
  - `useBildirimOzet` → `GET /bildirimler/ozet`
  - `useTumunuOkundu` → `POST /bildirimler/tumunu-okundu`

### `frontend/src/modules/entegrasyon/EntegrasyonKapisi.tsx`

> Webhook yüzeyi erişim kapısı: `entegrasyon` modülü VEYA `webhook-onizleme` bayrağı açıksa içerik; ikisi de kapalıysa standart modül-kapalı upsell'i (`ModulKapisi`). Backend'deki `modul_veya_ozellik_gerekli`nin UI yansıması.

- **API:**
  - `useWebhookErisim` → `GET /moduller`

### `frontend/src/modules/ortak/GercekZamanSaglayici.tsx`

> Gerçek-zaman sağlayıcı — oturum açıkken WS'e bağlanır ve gelen olayları ilgili sorguları geçersizleştirerek (olayIsle) işler; pano/listeler canlı güncellenir. Bağlantı durumu context ile paylaşılır (canlı gösterge). DEV önizlemede (``access==='onizleme'``) soket açılmaz, gösterge canlı sayılır.

- **API:**
  - `accessYenile` → `POST /kimlik/yenile`

### `frontend/src/modules/pano/widgets/kaliteIsgWidgetlari.tsx`

> Kalite & İSG-İK bölümü domain panelleri (persona panosu) — Kalite (geçme oranı göstergesi), İSG (kazasız gün + 5×5 risk matrisi), İK (personel/izin/sertifika). Kalite/İSG persona'ları fabrikanın tümünü değil, kendi domain'lerinin sinyallerini görür.

- **Gösterilen alan:** Kalite
- **Durum ve görsel öğe:** WidgetKabuk · EGrafik: Kalite · RiskMatrisi
- **API:**
  - `useIkOzet` → `GET /ik/ozet`
  - `useIsgOzet` → `GET /isg/ozet`
  - `useKaliteOzet` → `GET /kalite/ozet`

### `frontend/src/modules/pano/widgets/ortak.tsx`

> Persona panosu domain panelleri (widget) için paylaşılan primitifler. Her domain paneli ``WidgetKabuk`` ile sarılır: modül hat rengi + ikonu + başlık + sağda "panele git" bağlantısı; yükleniyorken sakin skeleton, veri yoksa öğretici boş metin. ``IstatSira`` widget içi kompakt KPI sırasıdır (büyük mono değer + soluk etiket). Tümü saf sunum — veri, çağıran widget'ın ``use<Modul>Ozet()`` hook'undan gelir (Kontrol Odası deseni).

- **Panel ve bölüm:** `baslikAnahtari`
- **Düğme ve bağlantı:** Panele git [→ yol]
- **Durum ve görsel öğe:** Skeleton

### `frontend/src/modules/pano/widgets/stokWidgetlari.tsx`

> Stok bölümü domain panelleri (persona panosu) — Stok (kritik malzeme önizlemesi) + Satınalma. Depo persona'sının çekirdek panelleri: depo kullanıcısı yalnız bunları görür (tüm fabrikayı değil).

- **Panel ve bölüm:** {{adet}} talep onay bekliyor
- **Durum ve görsel öğe:** WidgetKabuk
- **API:**
  - `useKritikStok` → `GET /stok/kritik`
  - `useSatinalmaOzet` → `GET /satinalma/ozet`
  - `useStokOzet` → `GET /stok/ozet`

### `frontend/src/modules/pano/widgets/ticariZekaWidgetlari.tsx`

> Ticari & Doküman & Zekâ bölümü domain panelleri (persona panosu) — Ticari (sayaçlar + yaklaşan sözleşmeler), Dokümanlar (DYS özeti), Zekâ (analitik/tahmin/rapor kısayolları; RBAC süzgeçli).

- **Durum ve görsel öğe:** WidgetKabuk
- **API:**
  - `useDysOzet` → `GET /dys/ozet`
  - `useTicariOzet` → `GET /ticari/ozet`

### `frontend/src/modules/pano/widgets/uretimWidgetlari.tsx`

> Üretim bölümü domain panelleri (persona panosu) — Üretim & OEE, Saha cihazları, Bakım, Enerji. Her biri kendi ``/ozet`` hook'undan beslenir (React Query cache modül ekranıyla paylaşılır).

- **Panel ve bölüm:** {{adet}} bakım planı gecikmiş
- **Gösterilen alan:** Filo OEE skoru · (Çalışıyor · Durdu · Bakımda · Arıza · Durum güncellendi · Durum değiştir) · Makine bazlı OEE
- **Durum ve görsel öğe:** WidgetKabuk · EGrafik: Filo OEE skoru · EGrafik: Makine bazlı OEE
- **API:**
  - `useBakimOzet` → `GET /bakim/ozet`
  - `useEnerjiOzet` → `GET /enerji/ozet`
  - `useSahaOzet` → `GET /saha/ozet`
  - `useOeeOzet` → `GET /oee/ozet` : ''}`
  - `useUretimOzet` → `GET /uretim/ozet`

### `frontend/src/platform/PlatformKabuk.tsx`

> Platform kabuğu — tenant kabuğundan AYRIK, sade control-plane düzeni: sol menü (Tenantlar / Abonelikler / Sağlık) + üst barda kalıcı PLATFORM filigran çipi + yönetici kimliği. Turuncu "platform" hattı yalnız bu düzlemde kullanılır.

- **Düğme ve bağlantı:** Yeni tenant · Çıkış
- **Menü ve satır eylemi:** Tenantlar · Abonelikler · Sağlık
- **Durum ve görsel öğe:** SayfaYukleniyor
- **Gider:** `/platform/giris` · `/platform/yeni`
- **API:**
  - `platformCikisYap` → `POST /platform/kimlik/cikis`

### `frontend/src/platform/PlatformKorunanRota.tsx`

> Platform rota kapısı — mount'ta saklı refresh ile sessiz giriş dener; oturum yoksa /platform/giris'e yönlendirir. Tenant ``KorunanRota``'sından ayrık düzlem.

- **Durum ve görsel öğe:** Spin
- **API:**
  - `platformOturumBaslat` → `GET /platform/kimlik/ben`

### `frontend/src/routes/KorunanRota.tsx`

> Erişim kapıları: - ``KorunanRota`` (layout): oturum yoksa /giris'e yönlendirir, varsa Outlet'i render eder. - ``IzinKapisi`` (sarmalayıcı): gerekli RBAC izni yoksa Yetkisiz sayfasını gösterir; ``modul`` verilirse ek olarak entitlement kapısından geçirir (S16, ``ModulKapisi``).

- **Yetkiye bağlı:** `izin`
- **Durum ve görsel öğe:** YetkisizSayfa

### `frontend/src/routes/ModulKapisi.tsx`

> Modül entitlement kapısı (S16 / ADR-0018): modül tenant aboneliğinde kapalıysa içerik yerine "modül kapalı" upsell boş durumu gösterir (`abonelik:oku` iznine sahip kullanıcıya /abonelik CTA'sı). Veri yüklenmemişken fail-open — backend zorlar.

- **Yetkiye bağlı:** `abonelik:oku`
- **Düğme ve bağlantı:** Aboneliği görüntüle [→ /abonelik] · Aboneliği görüntüle
- **Durum ve görsel öğe:** BosDurum: Bu modül planınızda kapalı — Modül mevcut aboneliğinizin kapsamında değil. Erişim için planınızı yükseltin veya yöneticinizle görüşün.
- **API:**
  - `useModuller` → `GET /moduller`

### `frontend/src/tema/modulKimlik.tsx`

> Modül kimlik sistemi — "hat rengi" (endüstriyel hat/boru renk kodlaması metaforu). Her menü bölümü bir hat rengi taşır; sayfa başlığı ikon plakası, kenar çubuğu grup noktası ve KPI ikonları bu tek kaynaktan beslenir. Renk %2-3 yüzeyde kalır (kimlik sinyali, dekorasyon değil) — DESIGN.md "Restrained" stratejisi korunur.



# Ekran bölümlerinde görünmeyen uçlar

## Ekranı olmayan işler

Arka uçta hazır, bugünkü arayüzde karşılığı yok. Yeni arayüz için adaydır, zorunlu değildir.

| Uç | Ne yapar |
|---|---|
| `PATCH /makineler/{makine_id}` | Makine bilgilerini güncelle (ad/OEE hedefi/koordinat) |
| `GET /ikiz/yerlesim` | İkiz yerleşimini getir |
| `POST /saha/cihazlar` | Saha cihazı oluştur |
| `GET /saha/cihazlar/{cihaz_id}` | Cihaz detayı |
| `POST /saha/olcumler/csv` | CSV ile ölçüm yükle |
| `PATCH /satinalma-talepleri/{talep_id}` | Satınalma talebini düzenle (yalnız taslak) |
| `POST /depolar` | Depo oluştur |
| `GET /malzeme-kodu` | Okutulan koddan malzemeyi bul (tam eşleşme) |
| `PATCH /uygunsuzluklar/{uygunsuzluk_id}` | Uygunsuzluk düzenle (yalnız aktif durumlar) |
| `PATCH /is-kazalari/{kaza_id}` | İş kazası düzenle |
| `PATCH /risk-degerlendirmeleri/{risk_id}` | Risk değerlendirme düzenle (skor/seviye yeniden hesaplanır) |
| `PATCH /personeller/{personel_id}` | Personel düzenle |
| `PATCH /izin-talepleri/{izin_id}` | İzin talebini düzenle (yalnız taslak) |
| `PATCH /ortaklar/{ortak_id}` | Ortak düzenle |
| `PATCH /belgeler/{belge_id}` | Belge düzenle |
| `PATCH /duyurular/{duyuru_id}` | Duyuru düzenle |
| `GET /bildirimler` | Bildirimlerim (sayfalı) |
| `GET /tahmin/gecmis` | Tahmin geçmişini listele |
| `PATCH /olcum-cihazlari/{cihaz_id}` | Cihaz güncelle |
| `POST /kontrol-planlari/{plan_id}/karakteristikler` | Plana karakteristik ekle |
| `PATCH /isg/tatbikatlar/{tatbikat_id}` | Tatbikat düzenle |
| `PUT /faturalar/{fatura_id}/gib-durumu` | e-Fatura iletim durumunu işle (entegratörden dönen sonuç) |

## Adresi çalışırken kurulanlar

Bunların ekranı vardır; ad `{aksiyon}` gibi değişkenle kurulduğu için yukarıda ortak biçimiyle yazar (içe aktarma türleri, onay/red/iptal eylemleri, tahmin türleri) ya da tekil kayıt okumasıdır.

| Uç | Ne yapar |
|---|---|
| `POST /kimlik/2fa-kur` | 2FA kurulumunu başlat (sır + QR URI) |
| `POST /kimlik/2fa-etkinlestir` | 2FA'yı etkinleştir (kod doğrulama + kurtarma kodları) |
| `POST /platform/tenantlar/{tenant_id}/askiya-al` | Tenant'ı askıya al |
| `POST /platform/tenantlar/{tenant_id}/aktiflestir` | Tenant'ı aktifleştir |
| `GET /urunler/{urun_id}` | Ürün detayı |
| `GET /bakim-planlari/{plan_id}` | Bakım planı detayı |
| `POST /satinalma-talepleri/{talep_id}/gonder` | Talebi onaya gönder |
| `POST /satinalma-talepleri/{talep_id}/onayla` | Talebi onayla |
| `POST /satinalma-talepleri/{talep_id}/reddet` | Talebi reddet |
| `POST /satinalma-talepleri/{talep_id}/iptal` | Talebi iptal et |
| `POST /sayimlar/{sayim_id}/gonder` | Sayımı onaya gönder |
| `POST /sayimlar/{sayim_id}/onayla` | Sayım farklarını uygula (delta) |
| `POST /sayimlar/{sayim_id}/iptal` | Sayımı iptal et |
| `POST /satinalma-siparisleri/{siparis_id}/iptal` | Siparişi iptal et |
| `POST /satinalma-siparisleri/{siparis_id}/kapat` | Kısmi siparişi kapat |
| `GET /kalite-kontrolleri/{kontrol_id}` | Kalite kontrol detayı |
| `GET /is-kazalari/{kaza_id}` | İş kazası detayı |
| `GET /risk-degerlendirmeleri/{risk_id}` | Risk değerlendirme detayı |
| `POST /izin-talepleri/{izin_id}/gonder` | İzin talebini onaya gönder |
| `POST /izin-talepleri/{izin_id}/onayla` | İzin talebini onayla (ik:onay) |
| `POST /izin-talepleri/{izin_id}/reddet` | İzin talebini reddet (ik:onay) |
| `POST /izin-talepleri/{izin_id}/iptal` | İzin talebini iptal et |
| `POST /duyurular/{duyuru_id}/yayinla` | Duyuruyu yayınla (duyuru.yeni olayı) |
| `POST /duyurular/{duyuru_id}/kaldir` | Duyuruyu yayından kaldır |
| `GET /webhooklar/{webhook_id}` | Webhook aboneliği detayı (anahtar maskeli) |
| `GET /dis/talepler/{talep_id}` | Talep detayı (başka firmanınki görünmez) |
| `GET /tahmin/kestirimci-bakim` | Kestirimci bakım riski (makine başına) |
| `GET /tahmin/oee` | OEE ufuk tahmini (makine başına) |
| `GET /tahmin/stok` | Stok ihtiyaç tahmini (malzeme başına kalan gün) |
| `GET /tahmin/anomali` | Anomali taraması (son gözlem penceresi) |
| `GET /raporlar/{rapor_id}` | Rapor detayı |
| `GET /ice-aktarma/turler` | İçe aktarma türleri |
| `GET /ice-aktarma/firma/sablon` | Firmalar (müşteri / tedarikçi): CSV şablonu |
| `POST /ice-aktarma/firma/onizle` | Firmalar (müşteri / tedarikçi): önizle (yazmaz) |
| `POST /ice-aktarma/firma/uygula` | Firmalar (müşteri / tedarikçi): uygula (hepsi ya da hiçbiri) |
| `GET /ice-aktarma/makine/sablon` | Makineler: CSV şablonu |
| `POST /ice-aktarma/makine/onizle` | Makineler: önizle (yazmaz) |
| `POST /ice-aktarma/makine/uygula` | Makineler: uygula (hepsi ya da hiçbiri) |
| `GET /ice-aktarma/malzeme/sablon` | Malzemeler: CSV şablonu |
| `POST /ice-aktarma/malzeme/onizle` | Malzemeler: önizle (yazmaz) |
| `POST /ice-aktarma/malzeme/uygula` | Malzemeler: uygula (hepsi ya da hiçbiri) |
| `GET /ice-aktarma/personel/sablon` | Personel: CSV şablonu |
| `POST /ice-aktarma/personel/onizle` | Personel: önizle (yazmaz) |
| `POST /ice-aktarma/personel/uygula` | Personel: uygula (hepsi ya da hiçbiri) |
| `GET /ice-aktarma/acilis_stogu/sablon` | Açılış stoğu: CSV şablonu |
| `POST /ice-aktarma/acilis_stogu/onizle` | Açılış stoğu: önizle (yazmaz) |
| `POST /ice-aktarma/acilis_stogu/uygula` | Açılış stoğu: uygula (hepsi ya da hiçbiri) |
| `GET /isg/egitim-matrisi` | Eğitim matrisi |
| `GET /isg/kkd-eksikleri` | KKD eksikleri |
| `GET /is-kazalari/{kaza_id}/capa` | Kazaya bağlı CAPA vakası (yoksa boş) |
| `POST /faturalar/{fatura_id}/gonder` | Onaya gönder |
| `POST /faturalar/{fatura_id}/kes` | Faturayı kes |
| `POST /faturalar/{fatura_id}/iade` | Faturayı düzeltmeye iade et |
| `POST /faturalar/{fatura_id}/iptal` | Faturayı iptal et |

## Arayüz dışı istemciler ve zamanlanmış işler

| Uç | Ne yapar |
|---|---|
| `GET /saglik` | Canlılık (liveness) |
| `GET /saglik/hazir` | Hazırlık (readiness): veritabanı + Redis |
| `POST /oee/dusuk-tara` | Düşük OEE taraması (kenar-tetikli oee.dustu olayı; makine+gün başına bir kez) |
| `POST /saha/olcumler` | Saha ölçümü gönder |
| `POST /is-emirleri/sla-tara` | SLA aşımı taraması (kenar-tetikli sla.asildi olayı) |
| `POST /sozlesmeler/yaklasanlari-tara` | Yaklaşan sözleşmeleri tara (sozlesme.yaklasiyor olayı üret) |
| `POST /talepler/sla-tara` | SLA aşımı taraması (kenar-tetikli sla.asildi olayı) |
| `GET /entegrasyon/stok-bakiyeleri` | Stok bakiyeleri (API anahtarı; kapsam stok:oku) |
| `GET /entegrasyon/satinalma-talepleri` | Satınalma talepleri (API anahtarı; kapsam satinalma:oku) |
| `GET /entegrasyon/uretim-ozeti` | Günlük üretim özeti + OEE (API anahtarı; kapsam uretim:oku) |
| `POST /olcum-cihazlari/kalibrasyon-tara` | Yaklaşan kalibrasyonları bildir |
| `GET /entegrasyon/faturalar` | Kesilmiş faturalar (API anahtarı; kapsam finans:oku) — e-Fatura entegratörü için |

