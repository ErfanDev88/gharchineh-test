import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthController, AuthService } from './auth';
import { AuthGuard, AdminGuard } from './guards';
import { ProductsController } from './products';
import { UploadsController } from './uploads';
import { OrdersController, OrdersService } from './orders';
import { DiscountsController } from './discounts';
import { WishlistController } from './wishlist';
import { ReviewsController } from './reviews';
import { StatsController } from './stats';
import { HealthController } from './health';
import { Review, ReviewSchema, Discount, DiscountSchema, Order, OrderSchema, Setting, SettingSchema, Otp, OtpSchema, Product, ProductSchema, User, UserSchema } from './schemas';

@Module({
  imports: [
    MongooseModule.forRootAsync({ useFactory: () => ({ uri: process.env.MONGO_URI, maxPoolSize: 50, serverSelectionTimeoutMS: 5000 }) }),
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Order.name, schema: OrderSchema },
      { name: Discount.name, schema: DiscountSchema },
      { name: Review.name, schema: ReviewSchema },
      { name: Setting.name, schema: SettingSchema },
      { name: Otp.name, schema: OtpSchema },
      { name: Product.name, schema: ProductSchema },
    ]),
    JwtModule.registerAsync({ useFactory: () => ({ secret: process.env.JWT_SECRET, signOptions: { expiresIn: '7d' } }) }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
  ],
  controllers: [AuthController, ProductsController, OrdersController, UploadsController, DiscountsController, WishlistController, ReviewsController, StatsController, HealthController],
  providers: [AuthService, OrdersService, AuthGuard, AdminGuard, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
