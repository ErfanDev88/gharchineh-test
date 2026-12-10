import { BadRequestException, Controller, Post, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { randomBytes } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import { memoryStorage } from 'multer';
import { join } from 'path';
import { AdminGuard, AuthGuard } from './guards';

export const UPLOAD_DIR = join(process.cwd(), 'uploads');

// نوع فایل از روی محتوا تشخیص داده می‌شود، نه نام یا هدر کاربر
function detect(b: Buffer): string | null {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg';
  if (b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return 'png';
  if (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return 'webp';
  return null;
}

@Controller('uploads')
@UseGuards(AuthGuard, AdminGuard)
export class UploadsController {
  @Post()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } }))
  async upload(@UploadedFile() file?: Express.Multer.File) {
    const ext = file && detect(file.buffer);
    if (!file || !ext) throw new BadRequestException('فقط تصویر JPG، PNG یا WebP تا ۲ مگابایت');
    const name = `${randomBytes(16).toString('hex')}.${ext}`;
    await mkdir(UPLOAD_DIR, { recursive: true });
    await writeFile(join(UPLOAD_DIR, name), file.buffer);
    return { name };
  }
}
