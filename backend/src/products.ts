import { Body, Controller, Delete, Get, Header, NotFoundException, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayUnique, IsArray, Matches, IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { isValidObjectId, Model } from 'mongoose';
import { AdminGuard, AuthGuard } from './guards';
import { Product } from './schemas';
import { PROVINCES } from './provinces';

class ProductDto {
  @IsString() @MinLength(2) @MaxLength(120) name: string;
  @IsString() @MaxLength(60) mushroomType: string;
  @IsIn(['fresh', 'dried']) form: string;
  @IsInt() @Min(1) weightGrams: number;
  @IsInt() @Min(1000) priceToman: number;
  @IsInt() @Min(0) stock: number;
  @IsInt() @Min(1) shelfLifeDays: number;
  @IsString() @MaxLength(300) storage: string;
  @IsOptional() @IsString() @MaxLength(3000) description?: string;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsArray() @ArrayMaxSize(5) @ArrayUnique() @Matches(/^[a-f0-9]{32}\.(jpg|png|webp)$/, { each: true }) images?: string[];
  @IsOptional() @IsArray() @ArrayUnique() @IsIn(PROVINCES, { each: true }) allowedProvinces?: string[];
}
class UpdateProductDto extends PartialType(ProductDto, { skipNullProperties: false }) {}
class ListDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1000) page = 1;
  @IsOptional() @IsIn(['fresh', 'dried']) form?: string;
  @IsOptional() @IsString() @MaxLength(50) q?: string;
}

@Controller('products')
export class ProductsController {
  constructor(@InjectModel(Product.name) private products: Model<Product>) {}

  @Get() @Header('Cache-Control', 'public, max-age=30, stale-while-revalidate=60') async list(@Query() q: ListDto) {
    const filter: any = { active: true, ...(q.form && { form: q.form }) };
    if (q.q) {
      const re = new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: re }, { mushroomType: re }];
    }
    const [items, total] = await Promise.all([
      this.products.find(filter).sort({ createdAt: -1 }).skip((q.page - 1) * 12).limit(12).lean(),
      this.products.countDocuments(filter),
    ]);
    return { items, total, page: q.page };
  }

  @Get('sitemap') sitemap() { return this.products.find({ active: true }).select('updatedAt').limit(5000).lean(); }

  @Get('admin/all') @UseGuards(AuthGuard, AdminGuard) adminList(@Query('page') page = '1') {
    const n = Math.max(1, parseInt(page) || 1);
    return this.products.find().sort({ createdAt: -1 }).skip((n - 1) * 20).limit(20).lean();
  }

  @Get(':id') @Header('Cache-Control', 'public, max-age=30, stale-while-revalidate=60') async one(@Param('id') id: string) {
    const p = isValidObjectId(id) && (await this.products.findOne({ _id: id, active: true }).lean());
    if (!p) throw new NotFoundException('محصول پیدا نشد');
    return p;
  }

  @Post() @UseGuards(AuthGuard, AdminGuard) create(@Body() d: ProductDto) {
    return this.products.create(d);
  }

  @Patch(':id') @UseGuards(AuthGuard, AdminGuard) async update(@Param('id') id: string, @Body() d: UpdateProductDto) {
    const p = isValidObjectId(id) && (await this.products.findByIdAndUpdate(id, d, { new: true, runValidators: true }));
    if (!p) throw new NotFoundException();
    return p;
  }

  @Delete(':id') @UseGuards(AuthGuard, AdminGuard) remove(@Param('id') id: string) {
    return this.update(id, { active: false });
  }
}
