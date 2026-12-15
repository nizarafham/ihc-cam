// E2E berjalan di DB dev, jadi data yang dibuatnya harus tampak seperti data sungguhan.
// Nama tidak dipakai mock MCU (BUDI SANTOSO, AHMAD FAUZI, dll.) supaya pencarian test tetap tepat.
const FEMALE_NAMES = ['AYU', 'MAYA', 'PUTRI', 'INDAH', 'WULAN', 'SARI', 'FITRI', 'YULIA', 'ANISA'];
const MALE_NAMES = ['AGUS', 'DEDI', 'EKO', 'FAJAR', 'IWAN', 'JOKO', 'RUDI', 'YUSUF', 'BAYU'];
const FAMILY_NAMES = ['WIJAYA', 'PRATAMA', 'SAPUTRA', 'HIDAYAT', 'KUSUMA', 'NUGROHO', 'SETIAWAN'];
const PROCEDURE_NAMES = [
	'Rawat luka',
	'Cabut jahitan',
	'Irigasi telinga',
	'Pasang bidai',
	'Cek asam urat'
];
const MEDICATION_NAMES = [
	'Vitamin C 500 mg',
	'Cetirizine 10 mg',
	'Ibuprofen 400 mg',
	'Omeprazole 20 mg'
];

const DAY_MS = 86_400_000;
const BIRTH_FROM = Date.UTC(1970, 0, 1);
const BIRTH_DAYS = 12_000;

export type Patient = { name: string; employeeNumber: string; birthDate: string; sex: string };

function pick(list: readonly string[]): string {
	return list[Math.floor(Math.random() * list.length)] ?? '';
}

// Kode dari jam supaya unik antar-run; lebarnya tetap supaya satu kode tidak memuat kode lain.
function uniqueDigits(width: number): string {
	return String(Date.now() % 10 ** width).padStart(width, '0');
}

// Nama dan tanggal lahir diacak: pasangan yang sama memicu konfirmasi pasien ganda.
export function dummyPatient(): Patient {
	const female = Math.random() < 0.5;
	const birth = new Date(BIRTH_FROM + Math.floor(Math.random() * BIRTH_DAYS) * DAY_MS);
	return {
		name: `${pick(female ? FEMALE_NAMES : MALE_NAMES)} ${pick(FAMILY_NAMES)}`,
		employeeNumber: `EMP-${uniqueDigits(7)}`,
		birthDate: birth.toISOString().slice(0, 10),
		sex: female ? 'Perempuan' : 'Laki-laki'
	};
}

// Nama tindakan harus unik, jadi diberi angka; kodenya dibuat aplikasi.
export function dummyProcedure() {
	return { name: `${pick(PROCEDURE_NAMES)} ${uniqueDigits(6)}` };
}

export function dummyPhone(): string {
	return `021-${uniqueDigits(8)}`;
}

export function dummyMedication() {
	return { code: `OBT-${uniqueDigits(6)}`, name: pick(MEDICATION_NAMES) };
}
