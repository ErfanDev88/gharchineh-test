import { BadRequestException, Body, ConflictException, Controller, Get, HttpException, Injectable, Logger, Post, Req, Res, ServiceUnavailableException, UnauthorizedException, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Throttle } from '@nestjs/throttler';
import * as bcrypt from 'bcryptjs';
import { IsIn, IsString, Matches } from 'class-validator';
import { createHmac, randomInt, timingSafeEqual } from 'crypto';
import type { Response } from 'express';
import { Model } from 'mongoose';
import { AuthGuard } from './guards';
import { Otp, User } from './schemas';

const PHONE = /^09\d{9}$/;
const PASSWORD = /^(?=.*[A-Za-z])(?=.*\d)[!-~]{8,64}$/;
const PURPOSES = ['register', 'login', 'reset'];

class OtpRequestDto {
  @Matches(PHONE) phone: string;
  @IsIn(PURPOSES) purpose: string;
}
class OtpLoginDto {
  @Matches(PHONE) phone: string;
  @Matches(/^\d{6}$/) code: string;
}
class ResetDto extends OtpLoginDto {
  @Matches(PASSWORD) password: string;
}
class RegisterDto extends ResetDto {
  @Matches(/^[A-Za-z][A-Za-z0-9_]{2,29}$/) username: string;
}
class LoginDto {
  @IsString() username: string;
  @IsString() password: string;
}

@Injectable()
export class AuthService {
  private dummyHash = bcrypt.hashSync('dummy-password', 12);
  constructor(
    @InjectModel(User.name) private users: Model<User>,
    @InjectModel(Otp.name) private otps: Model<Otp>,
  ) {}

  private hash(phone: string, purpose: string, code: string) {
    return createHmac('sha256', process.env.OTP_SECRET!).update(`${phone}:${purpose}:${code}`).digest('hex');
  }

  async sendOtp(phone: string, purpose: string) {
    const code = String(randomInt(100000, 1000000));
    const now = Date.now();
    try {
      // فاصله‌ی ۲ دقیقه‌ای به صورت اتمیک
      await this.otps.updateOne(
        { phone, purpose, sentAt: { $lt: new Date(now - 120_000) } },
        { hash: this.hash(phone, purpose, code), attempts: 0, sentAt: new Date(now), expiresAt: new Date(now + 120_000) },
        { upsert: true },
      );
    } catch (e: any) {
      if (e.code === 11000) throw new HttpException('کمی بعد دوباره تلاش کنید', 429);
      throw e;
    }
    const exists = await this.users.exists({ phone });
    if (purpose === 'register' ? !exists : exists) await this.sms(phone, code);
    return { message: 'اگر امکان‌پذیر باشد، کد ارسال می‌شود' };
  }

  private async sms(mobile: string, code: string) {
    if (!process.env.SMSIR_API_KEY) {
      if (process.env.NODE_ENV !== 'development') throw new ServiceUnavailableException('پیامک تنظیم نشده');
      Logger.warn(`OTP ${mobile}: ${code}`);
      return;
    }
    const res = await fetch('https://api.sms.ir/v1/send/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.SMSIR_API_KEY },
      body: JSON.stringify({ mobile, templateId: Number(process.env.SMSIR_TEMPLATE_ID), parameters: [{ name: 'CODE', value: code }] }),
      signal: AbortSignal.timeout(8000),
    });
    const data: any = await res.json().catch(() => null);
    if (!res.ok || data?.status !== 1) throw new ServiceUnavailableException('ارسال پیامک ناموفق بود');
  }

  async consumeOtp(phone: string, purpose: string, code: string) {
    const otp = await this.otps.findOneAndUpdate(
      { phone, purpose, expiresAt: { $gt: new Date() }, attempts: { $lt: 5 } },
      { $inc: { attempts: 1 } },
    );
    const ok = otp && timingSafeEqual(Buffer.from(otp.hash), Buffer.from(this.hash(phone, purpose, code)));
    // یک‌بارمصرف
    if (!ok || !(await this.otps.deleteOne({ _id: otp._id, hash: otp.hash })).deletedCount)
      throw new BadRequestException('کد نامعتبر یا منقضی است');
  }

  async register(d: RegisterDto) {
    await this.consumeOtp(d.phone, 'register', d.code);
    try {
      return await this.users.create({ username: d.username, phone: d.phone, passwordHash: await bcrypt.hash(d.password, 12) });
    } catch (e: any) {
      if (e.code === 11000) throw new ConflictException('نام کاربری یا شماره قبلاً ثبت شده');
      throw e;
    }
  }

  async login(d: LoginDto) {
    const user = await this.users.findOne({ username: d.username.toLowerCase() }).select('+passwordHash');
    if (user?.lockUntil && user.lockUntil > new Date()) throw new HttpException('تلاش‌های ناموفق زیاد بود. ۱۵ دقیقه بعد یا با کد پیامکی وارد شوید', 429);
    const ok = await bcrypt.compare(d.password, user?.passwordHash ?? this.dummyHash);
    if (!user || !ok) {
      if (user) {
        const u = await this.users.findOneAndUpdate({ _id: user._id }, { $inc: { failedLogins: 1 } }, { new: true });
        if (u && u.failedLogins >= 5) await this.users.updateOne({ _id: user._id }, { failedLogins: 0, lockUntil: new Date(Date.now() + 15 * 60_000) });
      }
      throw new UnauthorizedException('نام کاربری یا رمز اشتباه است');
    }
    if (user.failedLogins) await this.users.updateOne({ _id: user._id }, { failedLogins: 0 });
    return user;
  }

  async otpLogin(d: OtpLoginDto) {
    await this.consumeOtp(d.phone, 'login', d.code);
    const user = await this.users.findOne({ phone: d.phone });
    if (!user) throw new UnauthorizedException();
    return user;
  }

  async reset(d: ResetDto) {
    await this.consumeOtp(d.phone, 'reset', d.code);
    await this.users.updateOne({ phone: d.phone }, { passwordHash: await bcrypt.hash(d.password, 12), $inc: { tokenVersion: 1 } });
    return { message: 'رمز تغییر کرد' };
  }
}

@Controller('auth')
@Throttle({ default: { limit: 8, ttl: 60_000 } })
export class AuthController {
  constructor(private auth: AuthService, private jwt: JwtService) {}

  private cookie = { httpOnly: true, sameSite: 'strict' as const, secure: process.env.NODE_ENV === 'production' };

  private async session(res: Response, u: any) {
    const token = await this.jwt.signAsync({ sub: String(u._id), v: u.tokenVersion });
    res.cookie('token', token, { ...this.cookie, maxAge: 7 * 86_400_000 });
    return { username: u.username, role: u.role };
  }

  @Post('otp') otp(@Body() d: OtpRequestDto) { return this.auth.sendOtp(d.phone, d.purpose); }
  @Post('register') async register(@Body() d: RegisterDto, @Res({ passthrough: true }) res: Response) {
    return this.session(res, await this.auth.register(d));
  }
  @Post('login') async login(@Body() d: LoginDto, @Res({ passthrough: true }) res: Response) {
    return this.session(res, await this.auth.login(d));
  }
  @Post('login-otp') async loginOtp(@Body() d: OtpLoginDto, @Res({ passthrough: true }) res: Response) {
    return this.session(res, await this.auth.otpLogin(d));
  }
  @Post('reset') reset(@Body() d: ResetDto) { return this.auth.reset(d); }
  @Post('logout') logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie('token', this.cookie);
    return { ok: true };
  }
  @Get('me') @UseGuards(AuthGuard) me(@Req() req: any) {
    const { username, phone, role } = req.user;
    return { username, phone, role };
  }
}
