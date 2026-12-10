import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { SkipThrottle } from '@nestjs/throttler';
import { Connection } from 'mongoose';

@Controller('health')
@SkipThrottle()
export class HealthController {
  constructor(@InjectConnection() private db: Connection) {}
  @Get() async check() {
    try { await this.db.db!.command({ ping: 1 }); return { ok: true }; }
    catch { throw new ServiceUnavailableException(); }
  }
}
