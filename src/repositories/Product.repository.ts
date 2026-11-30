import ProductModel from "../models/Product.model";
import { Product, ProductInquiry } from "../libs/types/product";
import { ProductStatus } from "../libs/enums/product.enum";
import { escapeRegex, shapeIntoMongooseObjectId } from "../libs/config";

export class ProductRepository {
  private readonly model = ProductModel;

  public async findProducts(
    inquiry: ProductInquiry
  ): Promise<{ products: Product[]; total: number }> {
    const match: Record<string, any> = { productStatus: ProductStatus.PROCESS };

    if (inquiry.productCollection) match.productCollection = inquiry.productCollection;
    if (inquiry.search) match.productName = { $regex: escapeRegex(inquiry.search), $options: "i" };
    if (inquiry.color) match.productColors = { $regex: new RegExp(`^${escapeRegex(inquiry.color)}$`, "i") };
    if (inquiry.size) match.productSizes = inquiry.size;

    if (inquiry.minPrice !== undefined || inquiry.maxPrice !== undefined) {
      match.productPrice = {};
      if (inquiry.minPrice !== undefined) match.productPrice.$gte = inquiry.minPrice;
      if (inquiry.maxPrice !== undefined) match.productPrice.$lte = inquiry.maxPrice;
    }

    const sortField = inquiry.order || "createdAt";
    const sortOrder = sortField === "productPrice" ? 1 : -1;
    const skip = (inquiry.page - 1) * inquiry.limit;

    const [products, total] = await Promise.all([
      this.model
        .find(match)
        .sort({ [sortField]: sortOrder, _id: -1 })
        .skip(skip)
        .limit(inquiry.limit)
        .lean<Product[]>()
        .exec(),
      this.model.countDocuments(match),
    ]);

    return { products, total };
  }

  public async findById(id: string): Promise<Product | null> {
    return this.model
      .findById(shapeIntoMongooseObjectId(id))
      .lean<Product>()
      .exec();
  }

  public async findByIds(ids: string[]): Promise<Product[]> {
    return this.model
      .find({
        _id: { $in: ids.map(shapeIntoMongooseObjectId) },
        productStatus: ProductStatus.PROCESS,
      })
      .lean<Product[]>()
      .exec();
  }

  public async incrementViews(id: string): Promise<void> {
    await this.model
      .updateOne({ _id: shapeIntoMongooseObjectId(id) }, { $inc: { productViews: 1 } })
      .exec();
  }

  public async create(data: Partial<Product>): Promise<Product> {
    return (await this.model.create(data)).toObject() as unknown as Product;
  }

  public async updateOne(
    id: string,
    data: Partial<Product>
  ): Promise<Product | null> {
    return this.model
      .findByIdAndUpdate(shapeIntoMongooseObjectId(id), { $set: data }, { new: true })
      .lean<Product>()
      .exec();
  }

  public async getDashboardMetrics(): Promise<{ totalProducts: number; outOfStock: number }> {
    const [totalProducts, outOfStock] = await Promise.all([
      this.model.countDocuments({ productStatus: { $ne: ProductStatus.DELETE } }),
      this.model.countDocuments({ productStatus: ProductStatus.PROCESS, productLeftCount: { $lte: 0 } }),
    ]);
    return { totalProducts, outOfStock };
  }
}

export default new ProductRepository();
