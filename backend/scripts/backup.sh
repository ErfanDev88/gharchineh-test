#!/bin/sh
# بکاپ روزانه دیتابیس و عکس‌ها؛ با cron اجرا شود و فایل‌ها را بیرون از سرور کپی کنید
set -e
cd "$(dirname "$0")/.."
set -a; . ./.env; set +a
D=/var/backups/gharchineh; mkdir -p "$D"
mongodump --uri="$MONGO_URI" --archive="$D/db-$(date +%F).gz" --gzip
[ -d uploads ] && tar czf "$D/uploads-$(date +%F).tgz" uploads
find "$D" -type f -mtime +14 -delete
