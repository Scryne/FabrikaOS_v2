/** Kullanıcı yönetimi veri hook'ları (TanStack Query) — kullanıcı listesi + rol kataloğu. */

import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';

import { ApiHata, istek, PREFIX, istekHepsi } from '@/api/client';
import type { SayfaParam } from '@/api/sayfalama';
import type { components } from '@/api/types.gen';
import { useSayfaliSorgu } from '@/modules/ortak/useSayfaliSorgu';

export type Kullanici = components['schemas']['KullaniciCevapDTO'];
export type KullaniciOlustur = components['schemas']['KullaniciOlusturDTO'];
export type KullaniciGuncelle = components['schemas']['KullaniciGuncelleDTO'];
export type ParolaBaglantisi = components['schemas']['ParolaBaglantisiCevapDTO'];
export type Rol = components['schemas']['RolCevapDTO'];
export type KullaniciOzet = components['schemas']['KullaniciOzetDTO'];

export const KULLANICI_ANAHTAR = {
  kullanicilar: ['kullanicilar'] as const,
  roller: ['roller'] as const,
  ozet: ['kullanici-ozet'] as const,
};

/** Kullanıcı KPI özeti (OzetSerit). */
export function useKullaniciOzet() {
  return useQuery({
    queryKey: KULLANICI_ANAHTAR.ozet,
    queryFn: () => istek<KullaniciOzet>('GET', `${PREFIX}/kullanicilar/ozet`),
  });
}

function useHataGoster() {
  const { message } = App.useApp();
  const { t } = useTranslation();
  return (hata: unknown) =>
    void message.error(hata instanceof ApiHata ? hata.message : t('ortak.hata_baslik'));
}

export function useKullanicilar(param: SayfaParam) {
  return useSayfaliSorgu<Kullanici>(KULLANICI_ANAHTAR.kullanicilar, '/kullanicilar', param);
}

/** Rol kataloğu (``rol:oku``) — kullanıcı oluştururken rol seçimi için. */
export function useRoller(etkin = true) {
  return useQuery({
    queryKey: KULLANICI_ANAHTAR.roller,
    queryFn: () => istek<Rol[]>('GET', `${PREFIX}/roller`),
    enabled: etkin,
  });
}

type Firma = components['schemas']['FirmaCevapDTO'];

/** Firma seçenekleri (S18: dış portal kullanıcısını firmaya bağlamak için) — `crm:oku` ister. */
export function useFirmaSecenekleri(etkin: boolean) {
  return useQuery({
    queryKey: ['firmalar', 'secenekler'],
    queryFn: () => istekHepsi<Firma>(`${PREFIX}/firmalar?siralama=ad&yon=asc`),
    enabled: etkin,
  });
}

export function useKullaniciOlustur() {
  const qc = useQueryClient();
  const { message } = App.useApp();
  const { t } = useTranslation();
  const hataGoster = useHataGoster();
  return useMutation({
    mutationFn: (govde: KullaniciOlustur) =>
      istek<Kullanici>('POST', `${PREFIX}/kullanicilar`, govde),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KULLANICI_ANAHTAR.kullanicilar });
      void qc.invalidateQueries({ queryKey: KULLANICI_ANAHTAR.ozet });
      message.success(t('kullanici.olusturuldu'));
    },
    onError: hataGoster,
  });
}

/** Davet / parola sıfırlama bağlantısı üretir; yenisi öncekini geçersiz kılar. */
export function useParolaBaglantisi() {
  const hataGoster = useHataGoster();
  return useMutation({
    mutationFn: (id: number) =>
      istek<ParolaBaglantisi>('POST', `${PREFIX}/kullanicilar/${id}/parola-baglantisi`),
    onError: hataGoster,
  });
}

/** Kısmi güncelleme (ad/aktif/roller/firma) — pasifleştirme koltuk açar (S16). */
export function useKullaniciGuncelle() {
  const qc = useQueryClient();
  const { message } = App.useApp();
  const { t } = useTranslation();
  const hataGoster = useHataGoster();
  return useMutation({
    mutationFn: ({ id, govde }: { id: number; govde: KullaniciGuncelle }) =>
      istek<Kullanici>('PATCH', `${PREFIX}/kullanicilar/${id}`, govde),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KULLANICI_ANAHTAR.kullanicilar });
      void qc.invalidateQueries({ queryKey: KULLANICI_ANAHTAR.ozet });
      message.success(t('kullanici.guncellendi'));
    },
    onError: hataGoster,
  });
}
