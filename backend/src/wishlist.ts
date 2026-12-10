import { BadRequestException, Controller, Delete, Get, NotFoundException, Param, Post, Req, UseGuards } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model } from 'mongoose';
import { AuthGuard } from './guards';
import { Product, User } from './schemas';

@Controller('wishlist')
@UseGuards(AuthGuard)
export class WishlistController {
  constructor(@InjectModel(User.name) private users: Model<User>, @InjectModel(Product.name) private products: Model<Product>) {}

  @Get() list(@Req() req: any) {
    return this.products.find({ _id: { $in: req.user.wishlist ?? [] }, active: true }).lean();
  }
  @Post(':id') async add(@Req() req: any, @Param('id') id: string) {
    if (!isValidObjectId(id) || !(await this.products.exists({ _id: id, active: true }))) throw new NotFoundException();
    const r = await this.users.updateOne(
      { _id: req.user._id, $expr: { $lt: [{ $size: { $ifNull: ['$wishlist', []] } }, 100] } },
      { $addToSet: { wishlist: id } });
    if (!r.matchedCount) throw new BadRequestException('فهرست علاقه‌مندی‌ها پر است');
    return { ok: true };
  }
  @Delete(':id') async remove(@Req() req: any, @Param('id') id: string) {
    await this.users.updateOne({ _id: req.user._id }, { $pull: { wishlist: id } });
    return { ok: true };
  }
}
