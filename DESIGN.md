---
version: alpha
name: FabrikaOS
description: Çok kiracılı MES+ERP için sade, kurumsal arayüz. Gri-beyaz (koyuda antrasit) zemin, tek kobalt vurgu; kırmızı yalnız soruna ayrılır.
colors:
  zemin: "#f6f6f7"
  yuzey: "#ffffff"
  yuzey-2: "#f1f2f3"
  hover: "#e9eaec"
  kenarlik: "#e6e7ea"
  metin: "#17181a"
  metin-soluk: "#63666c"
  secim: "#e8edfb"
  primary: "#2b5cd9"
  vurgu-koyu: "#1f48b3"
  vurgu-ustu: "#ffffff"
  basari: "#2a7549"
  uyari: "#885808"
  hata: "#bd2c25"
  lamba-calisiyor: "#3f9a68"
  lamba-bakimda: "#c98a1b"
  lamba-ariza: "#d0342c"
  lamba-durdu: "#a3a7ae"
  koyu-zemin: "#0e0f10"
  koyu-yuzey: "#17181a"
  koyu-kenarlik: "#26282b"
  koyu-metin: "#ededee"
  koyu-metin-soluk: "#9b9ea4"
  koyu-secim: "#232833"
  koyu-vurgu: "#86a9ff"
  koyu-vurgu-ustu: "#0c1214"
  koyu-hata: "#f07f78"
typography:
  govde:
    fontFamily: Geist Variable
    fontSize: 14.5px
  sayfa-basligi:
    fontFamily: Geist Variable
    fontSize: 30px
    fontWeight: 600
    lineHeight: 1.2
rounded:
  kontrol: 9px
  kart: 14px
components:
  kart:
    backgroundColor: "{colors.yuzey}"
    textColor: "{colors.metin}"
    rounded: "{rounded.kart}"
    padding: 20px
  kart-koyu:
    backgroundColor: "{colors.koyu-yuzey}"
    textColor: "{colors.koyu-metin}"
    rounded: "{rounded.kart}"
  buton-birincil:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.vurgu-ustu}"
    rounded: "{rounded.kontrol}"
    height: 38px
  buton-birincil-koyu:
    backgroundColor: "{colors.koyu-vurgu}"
    textColor: "{colors.koyu-vurgu-ustu}"
    rounded: "{rounded.kontrol}"
  secili-sayfa:
    backgroundColor: "{colors.secim}"
    textColor: "{colors.metin}"
    rounded: "{rounded.kontrol}"
  secili-sayfa-koyu:
    backgroundColor: "{colors.koyu-secim}"
    textColor: "{colors.koyu-metin}"
---

## Overview

FabrikaOS, üreticinin bütün fabrikasını tek yerden yönettiği MES+ERP'dir. Yönetici panoyu açınca
"ne oldu, neye bakmalıyım" sorusunun cevabını tablo okumadan alır; operatör ve depo görevlisi aynı
ekranı gün boyu kullanır. Ton kurumsal, sade ve işe dönüktür.

**İmza: cümle kuran pano.** Ekran önce durumu söyler ("12 makinenin 9'u çalışıyor, PRES-1 arızalı"),
sonra karar bekleyenleri sıralar, sonra modülleri gösterir. Sorunlu parça cümlenin içinde kırmızıdır.

Yön 2027-01-02'de ürün sahibi tarafından seçildi: kobalt vurgu, açık ve koyu tema.

## Colors

- Zemin ve yüzeyler nötrdür. **Kobalt yalnız etkin, seçili ve önemli olanı gösterir**; süs değildir.
- **Kırmızı yalnız sorundur:** arıza, gecikme, kritik stok, vadesi geçen tutar, başarısız işlem.
- Yeşil ve sarı yalnız küçük durum noktalarında görünür; büyük yüzey boyamaz. Etiketler nötr
  zeminde renkli nokta taşır.
- Durum renginin iki tonu vardır: metin için `basari`/`uyari`/`hata`, nokta ve çubuk için `lamba-*`.
- Durum hiçbir yerde yalnız renkle anlatılmaz; yanında yazı vardır.
- Modüller renkle ayrılmaz. Platform düzleminde vurgu kobalt değil mürekkeptir; yanlış düzlemde
  işlem yapılmasını önler.
- Değerlerin tamamı `frontend/src/tema/palet.ts`'tedir; `palet.test.ts` bunun `index.css` ile
  eşitliğini sınar. Hedef WCAG 2.1 AA, iki temada da.

## Themes

- Açık ve koyu tema eşdeğerdir; her ekran ikisinde de tasarlanır ve denenir. Seçim hatırlanır.
- Kiosk uzaktan ve loş alanda okunduğu için seçimden bağımsız hep koyudur.

## Typography

- Tek aile: Geist. Hiyerarşi ağırlık ve boyutla kurulur; büyük harfli etiket kullanılmaz.
- Rakamlar eşit genişliklidir. Sayı, tarih ve para `i18n/sayi.ts` ile `i18n/tarih.ts`'ten geçer.
- Birim sayıdan küçük ve soluktur. Kod, tarih ve sayı satır ortasından bölünmez.

## Layout

- Solda bölümlere ayrılmış menü (etkin bölüm açık), üstte arama, canlı bağlantı, dil, tema, bildirim.
  Dar ekranda menü çekmeceye iner.
- Sayfa: başlık ve eylemler → gerekiyorsa özet kartları → içerik. Ayrıntı çekmecede açılır.
- Sayfa hiçbir genişlikte yatay kaymaz; geniş tablo ve yerleşim planı kendi içinde kayar.

## Elevation & Depth

- Kart bir piksel çizgi ve çok hafif gölge taşır. Belirgin gölge yalnız açılan katmandadır.
- **Kartın üstüne gelince kenarı renklenmez.** Tıklanabilir kartın yalnız zemini hafifçe değişir.

## Shapes

- Kontrol `kontrol`, kart `kart` köşesini kullanır. Hap biçimi yalnız sayaç ve küçük etikettedir.

## Motion

- Canlı noktası hafifçe nabız atar, çubuklar ilk açılışta yükselir. Başka süs hareketi yoktur.
- `prefers-reduced-motion` açıksa ikisi de durur.

## Components

- Ortak parçalar: `SayfaBaslik`, `KpiKart`, `WidgetKabuk`, `DurumPim`, `DurumRozet`, `SunucuTablo`,
  `KanbanPano`/`VeriKart`, `YerlesimPlani`, `UrunKaresi`, `BosDurum`, `DetayBekliyor`.
- Okunamayan veri 0 gibi gösterilmez: kartta "—" ya da "Veri okunamadı", üstte "Tekrar dene".
- Form hatası alanın altında, sunucu hatası bildirimde çıkar; düğme işi `baslat()` ile başlatılır.
- Geri alınamaz işlem onay ister; yanlış ödeme silinmez, ters kayıtla iptal edilir.
- Grafikler `grafikSecenek` üreticilerinden gelir. İlk seri kobalttır; taralı dolgu "gecikmiş" ya da
  "kalan" demektir.

## Do's and Don'ts

- Do: her ekranda önce "ne oldu, ne yapmalıyım" sorusunu cevapla.
- Do: metni işi yapan kişinin diliyle yaz. "Endpoint", "payload", "tenant" arayüzde geçmez.
- Don't: kobaltı süs, kırmızıyı vurgu olarak kullanma.
- Don't: izometrik çizim, makine illüstrasyonu ya da modül başına renk ekleme; denendi, reddedildi.
