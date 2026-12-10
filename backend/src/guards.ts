import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User } from './schemas';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private jwt: JwtService, @InjectModel(User.name) private users: Model<User>) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    try {
      const { sub, v } = await this.jwt.verifyAsync(req.cookies?.token);
      const user = await this.users.findById(sub).lean();
      if (!user || user.tokenVersion !== v) throw new Error();
      req.user = user;
      return true;
    } catch {
      throw new UnauthorizedException('ابتدا وارد شوید');
    }
  }
}

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(ctx: ExecutionContext) {
    if (ctx.switchToHttp().getRequest().user?.role !== 'admin') throw new ForbiddenException();
    return true;
  }
}
