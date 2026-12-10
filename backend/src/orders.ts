import { BadRequestException, Body, ConflictException, Controller, Get, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit, Param, ParseIntPipe, Patch, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsIn, IsInt, IsMongoId, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { ClientSession, Connection, isValidObjectId, Model } from 'mongoose';
import { AdminGuard, AuthGuard } from './guards';
import { PROVINCES } from './provinces';
import { Discount, Order, Product, Setting } from './schemas';

class ItemDto {
  @IsMongoId() productId: string;
  @IsInt() @Min(1) @Max(20) qty: number;
}
class QuoteDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(20) @ArrayUnique((i: ItemDto) => i?.productId)
  @ValidateNested({ each: true }) @Type(() => ItemDto) items: ItemDto[];
  @IsIn(PROVINCES) province: string;
  @IsOptional() @IsString() @MaxLength(30) code?: string;
}
class CheckoutDto extends QuoteDto {
  @IsUUID() idempotencyKey: string;
  @IsString() @MinLength(3) @MaxLength(80) receiver: string;
  @Matches(/^09\d{9}$/) phone: string;
  @IsString() @MinLength(2) @MaxLength(60) city: string;
  @IsString() @MinLength(10) @MaxLength(300) address: string;
  @Matches(/^\d{10}$/) postalCode: string;
}
class ShippingDto {
  @IsInt() @Min(0) baseToman: number;
  @IsInt() @Min(0) perExtraKgToman: number;
  @IsInt() @Min(0) freeAboveToman: number;
}
class StatusDto {
  @IsIn(['processing', 'shipped', 'delivered', 'cancelled']) status: string;
  @IsOptional() @Matches(/^\d{10,30}$/) trackingCode?: string;
}
const NEXT: Record<string, string[]> = {
  processing: ['paid'], shipped: ['processing'], delivered: ['shipped'],
  cancelled: ['pending', 'paid', 'processing'],
};

@Injectable()
export class OrdersService implements OnModuleInit, OnModuleDestroy {
  private timer: NodeJS.Timeout;
  constructor(
    @InjectConnection() private db: Connection,
    @InjectModel(Order.name) private orders: Model<Order>,
    @InjectModel(Product.name) private products: Model<Product>,
    @InjectModel(Setting.name) private settings: Model<Setting>,
    @InjectModel(Discount.name) private discounts: Model<Discount>,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => this.expire().catch((e) => Logger.error(e)), 60_000);
  }
  onModuleDestroy() { clearInterval(this.timer); }

  async shipping() {
    const s = await this.settings.findOne({ key: 'shipping' }).lean();
    return s?.value ?? { baseToman: 60000, perExtraKgToman: 20000, freeAboveToman: 1500000 };
  }
  saveShipping(value: ShippingDto) {
    return this.settings.updateOne({ key: 'shipping' }, { value: { ...value } }, { upsert: true });
  }

  // قیمت و وزن فقط از دیتابیس خوانده می‌شود
  async quote(d: QuoteDto, session: ClientSession | null = null) {
    const found = await this.products.find({ _id: { $in: d.items.map((i) => i.productId) }, active: true }).session(session).lean();
    let subtotal = 0, grams = 0;
    const items = d.items.map(({ productId, qty }) => {
      const p = found.find((x) => String(x._id) === productId.toLowerCase());
      if (!p) throw new BadRequestException('محصولی در سبد دیگر موجود نیست');
      if (p.stock < qty) throw new ConflictException(`موجودی «${p.name}» کافی نیست`);
      if (p.allowedProvinces?.length && !p.allowedProvinces.includes(d.province))
        throw new BadRequestException(`«${p.name}» به این استان ارسال نمی‌شود`);
      subtotal += p.priceToman * qty;
      grams += p.weightGrams * qty;
      return { productId: p._id, name: p.name, qty, priceToman: p.priceToman };
    });
    let discountToman = 0;
    let discountCode: string | undefined;
    if (d.code?.trim()) {
      const c = await this.discounts.findOne({ code: d.code.trim().toUpperCase(), active: true }).session(session).lean();
      if (!c || (c.expiresAt && c.expiresAt < new Date()) || (c.maxUses && c.usedCount >= c.maxUses) || subtotal < c.minSubtotal)
        throw new BadRequestException('کد تخفیف معتبر نیست');
      discountToman = Math.min(subtotal, c.type === 'percent' ? Math.floor((subtotal * c.value) / 100) : c.value);
      discountCode = c.code;
    }
    const s = await this.shipping();
    const free = s.freeAboveToman > 0 && subtotal - discountToman >= s.freeAboveToman;
    const shippingToman = free ? 0 : s.baseToman + Math.max(0, Math.ceil(grams / 1000) - 1) * s.perExtraKgToman;
    return { items, subtotal, discountToman, discountCode, shippingToman, total: subtotal - discountToman + shippingToman };
  }

  async checkout(user: any, d: CheckoutDto) {
    const key = { user: user._id, idempotencyKey: d.idempotencyKey };
    const old = await this.orders.findOne(key);
    if (old) return old;
    if ((await this.orders.countDocuments({ user: user._id, status: 'pending' })) >= 3)
      throw new ConflictException('ابتدا سفارش‌های پرداخت‌نشده را تعیین تکلیف کنید');
    let order: any;
    try {
      await this.db.transaction(async (session) => {
        const q = await this.quote(d, session);
        if (q.discountCode) {
          const r = await this.discounts.updateOne(
            { code: q.discountCode, active: true, $expr: { $or: [{ $eq: ['$maxUses', 0] }, { $lt: ['$usedCount', '$maxUses'] }] } },
            { $inc: { usedCount: 1 } }, { session });
          if (!r.modifiedCount) throw new ConflictException('کد تخفیف دیگر معتبر نیست');
        }
        for (const i of q.items) {
          const r = await this.products.updateOne({ _id: i.productId, stock: { $gte: i.qty } }, { $inc: { stock: -i.qty } }, { session });
          if (!r.modifiedCount) throw new ConflictException(`موجودی «${i.name}» کافی نیست`);
        }
        const { receiver, phone, province, city, address, postalCode } = d;
        [order] = await this.orders.create([{ ...key, ...q, address: { receiver, phone, province, city, address, postalCode }, expiresAt: new Date(Date.now() + 15 * 60_000) }], { session });
      });
    } catch (e: any) {
      const same = await this.orders.findOne(key);
      if (same) return same;
      throw e;
    }
    return order;
  }

  async setStatus(id: string, status: string, from: string[], extra: object = {}, filter: object = {}) {
    if (!isValidObjectId(id)) throw new NotFoundException();
    let order: any;
    await this.db.transaction(async (session) => {
      order = await this.orders.findOneAndUpdate({ ...filter, _id: id, status: { $in: from } }, { ...extra, status }, { new: true, session });
      if (!order) throw new ConflictException('تغییر وضعیت مجاز نیست');
      if (status === 'cancelled') {
        for (const i of order.items) await this.products.updateOne({ _id: i.productId }, { $inc: { stock: i.qty } }, { session });
        if (order.discountCode) await this.discounts.updateOne({ code: order.discountCode }, { $inc: { usedCount: -1 } }, { session });
      }
    });
    return order;
  }

  async expire() {
    const filter = { status: 'pending', expiresAt: { $lte: new Date() } };
    for (const o of await this.orders.find(filter).limit(100).select('_id'))
      await this.setStatus(String(o._id), 'cancelled', ['pending'], {}, filter).catch((e) => Logger.warn(e.message));
  }

  mine(user: any, page: number) { return this.list({ user: user._id }, page); }
  list(filter: object, page: number) {
    return this.orders.find(filter).sort({ createdAt: -1 }).skip((Math.max(1, page) - 1) * 20).limit(20).lean();
  }
}

@Controller('orders')
export class OrdersController {
  constructor(private s: OrdersService) {}

  @Post('quote') quote(@Body() d: QuoteDto) { return this.s.quote(d); }
  @Post() @UseGuards(AuthGuard) checkout(@Req() req: any, @Body() d: CheckoutDto) { return this.s.checkout(req.user, d); }
  @Get() @UseGuards(AuthGuard) mine(@Req() req: any, @Query('page', new ParseIntPipe({ optional: true })) page = 1) {
    return this.s.mine(req.user, page);
  }
  // پرداخت آزمایشی؛ بیرون از محیط توسعه وجود ندارد
  @Post(':id/mock-pay') @UseGuards(AuthGuard) pay(@Req() req: any, @Param('id') id: string) {
    if (process.env.NODE_ENV !== 'development') throw new NotFoundException();
    return this.s.setStatus(id, 'paid', ['pending'], {}, { user: req.user._id, expiresAt: { $gt: new Date() } });
  }
  @Get('admin') @UseGuards(AuthGuard, AdminGuard) all(@Query('page', new ParseIntPipe({ optional: true })) page = 1) {
    return this.s.list({}, page);
  }
  @Patch('admin/:id') @UseGuards(AuthGuard, AdminGuard) status(@Param('id') id: string, @Body() d: StatusDto) {
    if (d.status === 'shipped' && !d.trackingCode) throw new BadRequestException('کد رهگیری لازم است');
    return this.s.setStatus(id, d.status, NEXT[d.status], d.trackingCode ? { trackingCode: d.trackingCode } : {});
  }
  @Get('admin/shipping') @UseGuards(AuthGuard, AdminGuard) getShipping() { return this.s.shipping(); }
  @Put('admin/shipping') @UseGuards(AuthGuard, AdminGuard) shipping(@Body() d: ShippingDto) { return this.s.saveShipping(d); }
}
