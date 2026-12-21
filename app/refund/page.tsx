import { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, XCircle, Clock, ArrowRight } from 'lucide-react';
import LegalLayout, { LegalSection, LegalAlert } from '@/components/LegalLayout';

export const metadata: Metadata = {
  title: 'Kebijakan Refund — BloxFi',
  description: 'Kebijakan pengembalian dana BloxFi yang jelas dan transparan. Pelajari kondisi refund, proses pengajuan, dan estimasi waktu.',
};

export default function RefundPage() {
  return (
    <LegalLayout
      badge="Kebijakan Refund"
      title="Kebijakan Pengembalian Dana"
      subtitle="Kepuasan kamu adalah prioritas kami. Kebijakan ini dirancang untuk memastikan proses refund yang adil, cepat, dan transparan bagi semua pihak."
      lastUpdated="Desember 2026"
    >
      <LegalAlert type="info">
        <strong>Ringkasan:</strong> Refund tersedia untuk pesanan yang gagal dikirim karena kesalahan sistem kami. Refund tidak tersedia untuk pesanan yang sudah berhasil dikirim atau kesalahan data dari pengguna.
      </LegalAlert>

      <div className="my-8">
        <LegalSection number={1} title="Kondisi Refund DISETUJUI">
          <div className="space-y-3">
            {[
              {
                title: 'Robux Tidak Terkirim',
                desc: 'Robux tidak masuk ke akun tujuan dalam waktu 24 jam setelah pembayaran dikonfirmasi oleh Tripay.',
              },
              {
                title: 'Kesalahan Teknis BloxFi',
                desc: 'Terjadi error dari sistem kami, misalnya Robux terkirim ke akun yang salah akibat bug sistem.',
              },
              {
                title: 'Pembatalan Sebelum Diproses',
                desc: 'Pesanan dibatalkan ketika status masih "Menunggu Bayar" atau baru "Dibayar" dan belum masuk proses pengiriman.',
              },
              {
                title: 'Layanan Tidak Tersedia',
                desc: 'Layanan yang dipesan ternyata tidak dapat diproses karena keterbatasan teknis dari pihak kami.',
              },
            ].map((item) => (
              <div key={item.title} className="flex items-start gap-3 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-4">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#16A34A]" />
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">{item.title}</p>
                  <p className="mt-0.5 text-xs text-[#526075]">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </LegalSection>
      </div>

      <LegalSection number={2} title="Kondisi Refund TIDAK Disetujui">
        <div className="space-y-3">
          {[
            {
              title: 'Username Roblox Salah',
              desc: 'Pengguna memasukkan username Roblox yang salah saat checkout. Selalu verifikasi username sebelum pembayaran.',
            },
            {
              title: 'Akun Dibanned Setelah Pengiriman',
              desc: 'Akun Roblox tujuan dibanned, dinonaktifkan, atau dibatasi oleh Roblox setelah Robux berhasil terkirim.',
            },
            {
              title: 'Berubah Pikiran',
              desc: 'Pengguna tidak lagi menginginkan Robux setelah pengiriman berhasil dilakukan.',
            },
            {
              title: 'Keterlambatan Server Roblox',
              desc: 'Keterlambatan pengiriman yang disebabkan gangguan server Roblox di luar kendali kami.',
            },
            {
              title: 'Item Game & Gamepass Terkonfirmasi',
              desc: 'Pembelian item game, Gamepass, atau aksesoris yang sudah berhasil dikonfirmasi oleh pihak Roblox.',
            },
            {
              title: 'Penyalahgunaan Layanan',
              desc: 'Refund tidak berlaku jika akun terdeteksi melakukan aktivitas penipuan atau pelanggaran ketentuan.',
            },
          ].map((item) => (
            <div key={item.title} className="flex items-start gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4">
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">{item.title}</p>
                <p className="mt-0.5 text-xs text-[#526075]">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </LegalSection>

      <LegalSection number={3} title="Proses Pengajuan Refund">
        <p>Jika kamu memenuhi kondisi refund di atas, ikuti langkah berikut:</p>
        <div className="mt-4 space-y-3">
          {[
            {
              step: '01',
              title: 'Hubungi CS via WhatsApp',
              desc: 'Ajukan refund dalam waktu maksimal 24 jam setelah batas estimasi pengiriman terlewati.',
            },
            {
              step: '02',
              title: 'Siapkan Dokumen Pendukung',
              desc: 'Sertakan: Nomor Invoice (contoh: BF261220-XXXXXX), bukti pembayaran dari Tripay, dan keterangan masalah secara jelas.',
            },
            {
              step: '03',
              title: 'Proses Review',
              desc: 'Tim kami akan meninjau pengajuan dalam 1×24 jam hari kerja. Kami mungkin menghubungi kamu untuk klarifikasi tambahan.',
            },
            {
              step: '04',
              title: 'Pengembalian Dana',
              desc: 'Jika disetujui, dana dikembalikan dalam 3–5 hari kerja melalui metode pembayaran asli (via Tripay).',
            },
          ].map((item, i) => (
            <div key={item.step} className="flex items-start gap-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#002EB8] to-[#0052D4] font-display text-sm font-bold text-white">
                {item.step}
              </span>
              <div className="flex-1 pt-1">
                <p className="font-semibold text-[#0F172A]">{item.title}</p>
                <p className="mt-0.5 text-xs text-[#526075]">{item.desc}</p>
              </div>
              {i < 3 && <div className="absolute left-4.5 mt-9 h-4 w-px bg-[#DCE4F0]" />}
            </div>
          ))}
        </div>
      </LegalSection>

      <LegalSection number={4} title="Metode & Estimasi Pengembalian Dana">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#DCE4F0] bg-[#F8FAFD] p-4">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="h-4 w-4 text-[#0047FF]" />
              <p className="font-semibold text-[#0F172A]">Estimasi Waktu</p>
            </div>
            <p className="text-xs text-[#526075]">3–5 hari kerja setelah refund disetujui</p>
          </div>
          <div className="rounded-xl border border-[#DCE4F0] bg-[#F8FAFD] p-4">
            <div className="flex items-center gap-2 mb-2">
              <ArrowRight className="h-4 w-4 text-[#16A34A]" />
              <p className="font-semibold text-[#0F172A]">Metode Pengembalian</p>
            </div>
            <p className="text-xs text-[#526075]">Dikembalikan melalui metode pembayaran yang sama dengan saat transaksi (via Tripay)</p>
          </div>
        </div>
        <LegalAlert type="warning">
          <strong>Perhatian:</strong> Biaya administrasi gateway (biaya Tripay) yang sudah dibayarkan pada saat transaksi tidak dapat dikembalikan. Hanya nominal Robux/produk yang di-refund.
        </LegalAlert>
      </LegalSection>

      <LegalSection number={5} title="Kontak untuk Pengajuan Refund">
        <p>
          Untuk mengajukan refund atau pertanyaan terkait, hubungi tim kami melalui:{' '}
          <Link href="/contact" className="font-semibold text-[#0047FF] hover:underline">
            Halaman Kontak Support
          </Link>{' '}
          atau WhatsApp CS kami yang aktif setiap hari pukul 08.00–23.00 WIB.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
