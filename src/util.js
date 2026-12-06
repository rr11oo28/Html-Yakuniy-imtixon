const ERR = {
  name_taken: 'Bu ism-familiya bilan test allaqachon boshlangan yoki topshirilgan.',
  invalid_name: 'Ism va familiya kamida 2 ta belgidan iborat bo‘lishi kerak.',
  auth_required: 'Sessiya topilmadi. Sahifani yangilang.',
  invalid_answer: 'Javob noto‘g‘ri tanlangan.',
  no_attempt: 'Test urinishi topilmadi.',
  forbidden: 'Ruxsat yo‘q.',
  bad_login: 'Login yoki parol noto‘g‘ri.',
  too_many: 'Juda ko‘p urinish. 10 daqiqadan keyin qayta urinib ko‘ring.',
  unauthorized: 'Sessiya tugagan. Qaytadan kiring.',
  network: 'Server bilan aloqa yo‘q. Server ishlayotganini tekshiring.',
};
export function errMsg(e) {
  const m = (e && e.message) || '';
  for (const k in ERR) if (m.includes(k)) return ERR[k];
  return 'Xatolik yuz berdi. Internetni tekshirib, qayta urinib ko‘ring.';
}
export const fmt = (iso) => (iso ? new Date(iso).toLocaleString('en-GB') : '—');
export const mmss = (s) =>
  `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
