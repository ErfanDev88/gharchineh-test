import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { IsBoolean, IsDateString, IsIn, IsInt, IsOptional, Matches, Min } from 'class-validator';
import { isValidObjectId, Model } from 'mongoose';
import { AdminGuard, AuthGuard } from './guards';
import { Discount } from './schemas';

class DiscountDto {
  @Matches(/^[A-Za-z0-9]{3,20}$/) code: string;
  @IsIn(['percent', 'fixed']) type: string;
  @IsInt() @Min(1) value: number;
  @IsInt() @Min(0) minSubtotal: number;
  @IsInt() @Min(0) maxUses: number;
  @IsOptional() @IsDateString() expiresAt?: string;
}
class ToggleDto { @IsBoolean() active: boolean; }

@Controller('discounts')
@UseGuards(AuthGuard, AdminGuard)
export class DiscountsController {
  constructor(@InjectModel(Discount.name) private discounts: Model<Discount>) {}
  @Get() list() { return this.discounts.find().sort({ createdAt: -1 }).limit(200).lean(); }
  @Post() async create(@Body() d: DiscountDto) {
    if (d.type === 'percent' && d.value > 90) throw new BadRequestException('درصد تخفیف حداکثر ۹۰ است');
    try { return await this.discounts.create(d); }
    catch (e: any) { if (e.code === 11000) throw new BadRequestException('این کد قبلاً ساخته شده'); throw e; }
  }
  @Patch(':id') async toggle(@Param('id') id: string, @Body() d: ToggleDto) {
    const x = isValidObjectId(id) && (await this.discounts.findByIdAndUpdate(id, { active: d.active }, { new: true }));
    if (!x) throw new NotFoundException();
    return x;
  }
}
