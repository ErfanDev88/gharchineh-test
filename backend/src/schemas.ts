import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true, lowercase: true }) username: string;
  @Prop({ required: true, unique: true }) phone: string;
  @Prop({ required: true, select: false }) passwordHash: string;
  @Prop({ type: String, enum: ['user', 'admin'], default: 'user' }) role: string;
  @Prop({ default: 0 }) tokenVersion: number;
  @Prop({ default: 0 }) failedLogins: number;
  @Prop() lockUntil: Date;
  @Prop({ type: [String], default: [] }) wishlist: string[];
}
export const UserSchema = SchemaFactory.createForClass(User);

@Schema()
export class Otp {
  @Prop({ required: true }) phone: string;
  @Prop({ required: true }) purpose: string;
  @Prop({ required: true }) hash: string;
  @Prop({ default: 0 }) attempts: number;
  @Prop({ required: true }) sentAt: Date;
  @Prop({ required: true, expires: 0 }) expiresAt: Date;
}
export const OtpSchema = SchemaFactory.createForClass(Otp);
OtpSchema.index({ phone: 1, purpose: 1 }, { unique: true });

@Schema({ timestamps: true })
export class Product {
  @Prop({ required: true }) name: string;
  @Prop({ required: true }) mushroomType: string;
  @Prop({ type: String, enum: ['fresh', 'dried'], required: true }) form: string;
  @Prop({ required: true }) weightGrams: number;
  @Prop({ required: true }) priceToman: number;
  @Prop({ required: true }) stock: number;
  @Prop({ required: true }) shelfLifeDays: number;
  @Prop({ required: true }) storage: string;
  @Prop({ default: '' }) description: string;
  @Prop({ default: true }) active: boolean;
  @Prop({ type: [String], default: [] }) allowedProvinces: string[];
  @Prop({ type: [String], default: [] }) images: string[];
}
export const ProductSchema = SchemaFactory.createForClass(Product);
ProductSchema.index({ active: 1, form: 1, createdAt: -1 });

@Schema({ timestamps: true })
export class Order {
  @Prop({ required: true, index: true }) user: string;
  @Prop({ required: true }) idempotencyKey: string;
  @Prop({ type: [Object], required: true }) items: any[];
  @Prop({ type: Object, required: true }) address: Record<string, string>;
  @Prop({ required: true }) subtotal: number;
  @Prop({ default: 0 }) discountToman: number;
  @Prop() discountCode: string;
  @Prop({ required: true }) shippingToman: number;
  @Prop({ required: true }) total: number;
  @Prop({ default: 'pending' }) status: string;
  @Prop() trackingCode: string;
  @Prop({ required: true }) expiresAt: Date;
}
export const OrderSchema = SchemaFactory.createForClass(Order);
OrderSchema.index({ user: 1, idempotencyKey: 1 }, { unique: true });
OrderSchema.index({ status: 1, expiresAt: 1 });
OrderSchema.index({ createdAt: -1 });

@Schema()
export class Setting {
  @Prop({ required: true, unique: true }) key: string;
  @Prop({ type: Object }) value: any;
}
export const SettingSchema = SchemaFactory.createForClass(Setting);

@Schema({ timestamps: true })
export class Discount {
  @Prop({ required: true, unique: true, uppercase: true }) code: string;
  @Prop({ type: String, enum: ['percent', 'fixed'], required: true }) type: string;
  @Prop({ required: true }) value: number;
  @Prop({ default: 0 }) minSubtotal: number;
  @Prop({ default: 0 }) maxUses: number;
  @Prop({ default: 0 }) usedCount: number;
  @Prop() expiresAt: Date;
  @Prop({ default: true }) active: boolean;
}
export const DiscountSchema = SchemaFactory.createForClass(Discount);

@Schema({ timestamps: true })
export class Review {
  @Prop({ type: Types.ObjectId, ref: 'Product', required: true }) product: Types.ObjectId;
  @Prop({ required: true }) user: string;
  @Prop({ required: true }) username: string;
  @Prop({ required: true, min: 1, max: 5 }) rating: number;
  @Prop({ required: true }) comment: string;
  @Prop({ type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' }) status: string;
}
export const ReviewSchema = SchemaFactory.createForClass(Review);
ReviewSchema.index({ product: 1, user: 1 }, { unique: true });
ReviewSchema.index({ product: 1, status: 1, createdAt: -1 });
