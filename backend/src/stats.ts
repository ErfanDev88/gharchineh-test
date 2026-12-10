import { Controller, Get, UseGuards } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AdminGuard, AuthGuard } from './guards';
import { Order, Product, User } from './schemas';

const PAID = ['paid', 'processing', 'shipped', 'delivered'];
const LOW_STOCK = 5;

@Controller('admin/stats')
@UseGuards(AuthGuard, AdminGuard)
export class StatsController {
  constructor(
    @InjectModel(Order.name) private orders: Model<Order>,
    @InjectModel(User.name) private users: Model<User>,
    @InjectModel(Product.name) private products: Model<Product>,
  ) {}

  @Get() async stats() {
    const since = new Date(Date.now() - 30 * 86_400_000);
    const paid = { status: { $in: PAID } };
    const [totals, byStatus, daily, top, customers, products, low] = await Promise.all([
      this.orders.aggregate([{ $match: paid }, { $group: { _id: null, revenue: { $sum: '$total' }, count: { $sum: 1 } } }]),
      this.orders.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
      this.orders.aggregate([
        { $match: { ...paid, createdAt: { $gte: since } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Tehran' } }, revenue: { $sum: '$total' }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      this.orders.aggregate([
        { $match: paid }, { $unwind: '$items' },
        { $group: { _id: '$items.productId', name: { $first: '$items.name' }, qty: { $sum: '$items.qty' }, revenue: { $sum: { $multiply: ['$items.qty', '$items.priceToman'] } } } },
        { $sort: { qty: -1 } }, { $limit: 5 },
      ]),
      this.users.countDocuments({ role: 'user' }),
      this.products.countDocuments({ active: true }),
      this.products.find({ active: true, stock: { $lte: LOW_STOCK } }).sort({ stock: 1 }).limit(20).select('name stock').lean(),
    ]);
    return {
      revenue: totals[0]?.revenue ?? 0, orders: totals[0]?.count ?? 0, customers, products, lowStockLimit: LOW_STOCK,
      byStatus: Object.fromEntries(byStatus.map((s: any) => [s._id, s.n])), daily, top, low,
    };
  }
}
