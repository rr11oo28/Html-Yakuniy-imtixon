# HTML Yakuniy Imtihon (Supabase'siz)

React + Vite + Node (Express). 30 ta savol, 30 daqiqa, bitta urinish, server tomonda tekshiruv, `/admin` panel (real vaqt, qidiruv, saralash, CSV).
Hech qanday tashqi xizmat kerak emas: ma’lumotlar `server/data.json` faylida saqlanadi.

## Ishga tushirish (Node.js 18+ kerak)

```bash
npm install
cp .env.example .env      # Windows: copy .env.example .env
npm run dev
```

`.env` ichida admin login va parolni o‘zgartiring. Fayl yo‘q bo‘lsa: login `admin`, parol `admin12345`.

- O‘quvchi: http://localhost:5173/
- Admin: http://localhost:5173/admin

Bir tarmoqdagi boshqa qurilmalar (telefon, boshqa kompyuter) `http://KOMPYUTER-IP:5173/` orqali kira oladi.

## Haqiqiy imtihon uchun (bitta port)

```bash
npm run build
npm start
```

Sayt `http://localhost:3001/` da ochiladi (o‘quvchi) va `/admin` (admin). Server ishlab turgan kompyuter imtihon davomida o‘chmasligi kerak.

## Xavfsizlik

- To‘g‘ri javoblar `server/questions.js` da, faqat serverda. Brauzerga faqat savol matni va variantlar boradi.
- Javob serverda tekshiriladi, faqat joriy savolga va faqat bir marta qabul qilinadi. O‘tgan savolga javob rad etiladi.
- Taymer serverdagi vaqtga bog‘langan: sahifani yangilash yoki qayta ochish vaqtni tiklamaydi, vaqt tugasa test avtomatik topshiriladi.
- Admin paroli faqat serverning `.env` faylida; frontend kodida yo‘q. Admin API'si token bilan himoyalangan, noto‘g‘ri parolga urinishlar cheklangan.
- Brauzer "orqaga" tugmasi interfeysda bloklanadi, lekin 100% kafolat yo‘q; asosiy himoya serverda.

## Cheklovlar

- O‘quvchi shu brauzerga bog‘lanadi (localStorage). Bir ism-familiya bilan faqat bitta urinish bor, lekin brauzer ma’lumotlarini tozalab boshqacha imlo bilan kirgan odam yangi urinish olishi mumkin.
- Yangi imtihon boshlash uchun `server/data.json` ni o‘chiring (server to‘xtatilgan holda).
- Admin sessiyasi server qayta ishga tushsa tugaydi (qaytadan kirasiz); o‘quvchilar natijalari saqlanib qoladi.
