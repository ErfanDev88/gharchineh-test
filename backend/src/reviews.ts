import { Body, ConflictException, Controller, ForbiddenException, Get, NotFoundException, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Throttle } from '@nestjs/throttler';
import { IsIn, IsInt, IsMongoId, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { isValidObjectId, Model, Types } from 'mongoose';
import { AdminGuard, AuthGuard } from './guards';
import { Order, Review } from './schemas';

class ReviewDto {
  @IsMongoId() productId: string;
  @IsInt() @Min(1) @Max(5) rating: number;
  @IsString() @MinLength(3) @MaxLength(1000) comment: string;
}
class ModerateDto { @IsIn(['approved', 'rejected']) status: string; }

@Controller('reviews')
export class ReviewsController {
  constructor(@InjectModel(Review.name) private reviews: Model<Review>, @InjectModel(Order.name) private orders: Model<Order>) {}

  @Get('product/:id') async forProduct(@Param('id') id: string) {
    if (!isValidObjectId(id)) throw new NotFoundException();
    const [items, agg] = await Promise.all([
      this.reviews.find({ product: id, status: 'approved' }).sort({ createdAt: -1 }).limit(50).select('username rating comment createdAt').lean(),
      this.reviews.aggregate([
        { $match: { product: new Types.ObjectId(id), status: 'approved' } },
        { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
      ]),
    ]);
    return { items, avg: agg[0]?.avg ?? 0, count: agg[0]?.count ?? 0 };
  }

  // فقط خریدار سفارش تحویل‌شده؛ نمایش پس از تأیید ادمین
  @Post() @UseGuards(AuthGuard) @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async create(@Req() req: any, @Body() d: ReviewDto) {
    const bought = await this.orders.exists({ user: req.user._id, status: 'delivered', 'items.productId': new Types.ObjectId(d.productId) });
    if (!bought) throw new ForbiddenException('فقط خریدارانی که سفارششان تحویل شده می‌توانند نظر بدهند');
    try {
      await this.reviews.create({ product: d.productId, user: String(req.user._id), username: req.user.username, rating: d.rating, comment: d.comment.trim() });
    } catch (e: any) {
      if (e.code === 11000) throw new ConflictException('قبلاً برای این محصول نظر داده‌اید');
      throw e;
    }
    return { message: 'نظر شما پس از تأیید نمایش داده می‌شود' };
  }

  @Get('admin') @UseGuards(AuthGuard, AdminGuard) pending() {
    return this.reviews.find({ status: 'pending' }).sort({ createdAt: 1 }).limit(100).populate('product', 'name').lean();
  }

  @Patch('admin/:id') @UseGuards(AuthGuard, AdminGuard) async moderate(@Param('id') id: string, @Body() d: ModerateDto) {
    const r = isValidObjectId(id) && (await this.reviews.findByIdAndUpdate(id, { status: d.status }, { new: true }));
    if (!r) throw new NotFoundException();
    return { ok: true };
  }
}
