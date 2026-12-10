# راهنمای production (قارچینه)

## ۱. سرور
- لینوکس (اوبونتو) با Node 20+، Nginx، PM2 و MongoDB. بدون Docker.
- فقط پورت‌های ۸۰، ۴۴۳ و SSH باز باشد. MongoDB و پورت‌های ۳۰۰۰ و ۴۰۰۰ فقط روی 127.0.0.1.
- ورود SSH فقط با کلید، بدون رمز.

## ۲. MongoDB
1. احراز هویت (`security.authorization: enabled`) و `bindIp: 127.0.0.1`.
2. replica set تک‌گره‌ای (برای تراکنش‌ها). با فعال‌بودن احراز هویت به keyFile نیاز است.
3. کاربر مخصوص برنامه (فقط روی دیتابیس gharchineh). آدرس نمونه:
   `mongodb://USER:PASS@127.0.0.1:27017/gharchineh?replicaSet=rs0&authSource=admin`

## ۳. متغیرهای محیطی
- backend/.env: `NODE_ENV=production`، `CLIENT_ORIGIN=https://دامنه`، `TRUST_PROXY=1`، `JWT_SECRET` و `OTP_SECRET` (هر کدام ۶۴ کاراکتر هگز تصادفی و متفاوت)، `SMSIR_API_KEY`، `SMSIR_TEMPLATE_ID`.
- frontend/.env.local (قبل از build): `NEXT_PUBLIC_API=https://دامنه/api` و `NEXT_PUBLIC_SITE_URL=https://دامنه`.
- هیچ‌کدام از فایل‌های env نباید وارد git شوند.

## ۴. build و اجرا
```
cd backend && npm ci && npm run build
cd ../frontend && npm ci && npm run build
cd .. && pm2 start deploy/ecosystem.config.js && pm2 save && pm2 startup
```
Nginx: `deploy/nginx.conf` را شخصی‌سازی کنید، گواهی را با certbot بگیرید و `nginx -t && systemctl reload nginx` بزنید.

## ۵. بکاپ (ضروری)
- `backend/scripts/backup.sh` را با cron روزانه اجرا کنید و فایل‌ها را بیرون از همین سرور هم کپی کنید.
- حتماً یک بار بازیابی را روی سرور آزمایشی تست کنید (`mongorestore`).

## ۶. تست قبل از انتشار
- `cd backend && npm run smoke https://دامنه/api` باید «all passed» بدهد.
- تست بار خواندن: `npx autocannon -c 100 -d 20 https://دامنه/api/products`
- یک سفارش واقعی را از ثبت‌نام تا «تحویل شد» و ثبت نظر دستی بروید.
- پایش: یک سرویس پایش بیرونی روی `https://دامنه/api/health` بگذارید.

## ۷. موانع انتشار
- **درگاه پرداخت واقعی.** تا وقتی نیست، «پرداخت آزمایشی» فقط در حالت development کار می‌کند و در production سفارش پرداخت‌پذیر نیست.
- اینماد، الگوی تأییدشده‌ی sms.ir، تکمیل شماره‌ی پشتیبانی در صفحه‌ی قوانین و تأیید متن قوانین.
- ساخت ادمین: `npm run make-admin -- نام_کاربری` (یک بار، روی سرور).

## ۸. مقیاس
- برنامه بدون وضعیت است (سشن در JWT، OTP در MongoDB، موجودی اتمیک)، پس چند نمونه‌ی API پشت Nginx امن است.
- محدودیت درخواست داخل هر نمونه جداست؛ محدودیت Nginx لایه‌ی مشترک است.
- برای ترافیک خیلی بالا: CDN برای `/uploads` و صفحات، دیتابیس مدیریت‌شده یا replica set سه‌گره‌ای، و ذخیره‌ی عکس‌ها خارج از سرور.
