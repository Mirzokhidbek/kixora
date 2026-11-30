import "dotenv/config";
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import ProductModel from "../models/Product.model";
import { ProductCollection, ProductStatus } from "../libs/enums/product.enum";
import { env } from "../libs/config";

interface SizeStockItem {
  size: number;
  count: number;
}

interface CatalogSeedEntry {
  productName: string;
  productCollection: ProductCollection;
  productPrice: number;
  productColors: string[];
  productSizeStock: SizeStockItem[];
  productImages: string[];
  productMaterial: string;
  productMidsole: string;
  productOutsole: string;
  productWeight: string;
  productDesc: string;
  ratingAvg: number;
  reviewCount: number;
  productViews: number;
}

const SEED_CATALOG: CatalogSeedEntry[] = [
  // SNEAKERS (3)
  {
    productName: "Kixora Aero Street Low",
    productCollection: ProductCollection.SNEAKERS,
    productPrice: 118,
    productColors: ["White", "Grey"],
    productSizeStock: [
      { size: 39, count: 3 },
      { size: 40, count: 5 },
      { size: 41, count: 4 },
      { size: 42, count: 7 },
      { size: 43, count: 4 },
      { size: 44, count: 2 },
    ],
    productImages: ["/img/kixora/sneakers.jpg", "public/uploads/products/1787951019511_908344863.png"],
    productMaterial: "Perforated Full-Grain Italian Leather & Padded Mesh Collar",
    productMidsole: "Dual-Density Cushioned EVA Foam",
    productOutsole: "High-Abrasion Herringbone Gum Rubber",
    productWeight: "340g (EU 42)",
    productDesc: "Crisp minimalist low-top everyday street sneaker engineered for breathable comfort and all-day urban walking.",
    ratingAvg: 4.8,
    reviewCount: 42,
    productViews: 310,
  },
  {
    productName: "Kixora Obsidian Court",
    productCollection: ProductCollection.SNEAKERS,
    productPrice: 132,
    productColors: ["Black", "Grey"],
    productSizeStock: [
      { size: 40, count: 4 },
      { size: 41, count: 6 },
      { size: 42, count: 8 },
      { size: 43, count: 5 },
      { size: 44, count: 3 },
      { size: 45, count: 2 },
    ],
    productImages: ["/img/kixora/slide1.jpg", "public/uploads/products/1788831320967_627408807.png"],
    productMaterial: "Matte Nubuck & Water-Resistant Microfiber Trim",
    productMidsole: "Nitrogen-Infused Responsive Core",
    productOutsole: "Low-Profile Pivot Cup Rubber",
    productWeight: "365g (EU 42)",
    productDesc: "Sleek triple-dark court sneaker offering structured ankle support and all-day cushioned commuting durability.",
    ratingAvg: 4.7,
    reviewCount: 29,
    productViews: 265,
  },
  {
    productName: "Kixora Velocity Retro 88",
    productCollection: ProductCollection.SNEAKERS,
    productPrice: 145,
    productColors: ["Red", "White", "Black"],
    productSizeStock: [
      { size: 38, count: 2 },
      { size: 40, count: 4 },
      { size: 41, count: 5 },
      { size: 42, count: 6 },
      { size: 43, count: 3 },
    ],
    productImages: ["/img/kixora/slide2.jpg", "public/uploads/products/1788833823511_636167760.png"],
    productMaterial: "Brushed Suede Overlays & Open-Cell Breathable Mesh",
    productMidsole: "Visible Heel Air Chamber Polyurethane",
    productOutsole: "Heritage Waffle Traction Rubber",
    productWeight: "380g (EU 42)",
    productDesc: "Chunky 80s court runner silhouette pairing vibrant suede paneling with impact-absorbing heel cushioning.",
    ratingAvg: 4.6,
    reviewCount: 37,
    productViews: 224,
  },

  // RUNNING (3)
  {
    productName: "Kixora Breeze Knit Summer",
    productCollection: ProductCollection.RUNNING,
    productPrice: 98,
    productColors: ["White", "Sand"],
    productSizeStock: [
      { size: 38, count: 4 },
      { size: 39, count: 5 },
      { size: 40, count: 6 },
      { size: 41, count: 4 },
      { size: 42, count: 8 },
      { size: 43, count: 5 },
    ],
    productImages: ["/img/kixora/running.jpg", "/img/kixora/hero_light1.jpg"],
    productMaterial: "360-Degree Airflow Engineered Open-Weave Knit Mesh",
    productMidsole: "Plush Marshmallow EVA All-Day Cushion",
    productOutsole: "Segmented Flex-Groove Street Rubber",
    productWeight: "235g (EU 42)",
    productDesc: "Featherlight breathable shoes built for long summer walks, hot-weather travel, and standing all day with maximum ventilation.",
    ratingAvg: 4.9,
    reviewCount: 64,
    productViews: 420,
  },
  {
    productName: "Kixora Carbon Tempo Pro",
    productCollection: ProductCollection.RUNNING,
    productPrice: 185,
    productColors: ["Black", "Red"],
    productSizeStock: [
      { size: 40, count: 3 },
      { size: 41, count: 5 },
      { size: 42, count: 6 },
      { size: 43, count: 4 },
      { size: 44, count: 2 },
    ],
    productImages: ["/img/kixora/hero_shoe1.png", "/img/kixora/slide3.jpg"],
    productMaterial: "Monofilament Racing Vapor Mesh",
    productMidsole: "Full-Length Carbon Fiber Plate + Dual PEBAX Superfoam",
    productOutsole: "High-Grip Micro-Textured Wet-Road Rubber",
    productWeight: "205g (EU 42)",
    productDesc: "High-stack marathon speed trainer designed for maximum energy return, tempo workouts, and responsive road racing.",
    ratingAvg: 4.9,
    reviewCount: 51,
    productViews: 395,
  },
  {
    productName: "Kixora TrailGrip GTX Runner",
    productCollection: ProductCollection.RUNNING,
    productPrice: 165,
    productColors: ["Olive", "Black"],
    productSizeStock: [
      { size: 40, count: 3 },
      { size: 41, count: 4 },
      { size: 42, count: 5 },
      { size: 43, count: 5 },
      { size: 44, count: 3 },
      { size: 45, count: 2 },
    ],
    productImages: ["/img/kixora/hero_light2.jpg", "public/uploads/products/1788833873211_229478835.png"],
    productMaterial: "Waterproof Ripstop Textile with Breathable GTX Membrane Lining",
    productMidsole: "Rock-Plate Shielded Compression Foam",
    productOutsole: "Multi-Directional 5mm All-Terrain Trail Lugs",
    productWeight: "310g (EU 42)",
    productDesc: "Waterproof trail running shoe with aggressive wet-rock traction, mud protection, and stable mountain cushioning.",
    ratingAvg: 4.7,
    reviewCount: 33,
    productViews: 248,
  },

  // BOOTS (3)
  {
    productName: "Kixora Alpine Storm Boot",
    productCollection: ProductCollection.BOOTS,
    productPrice: 210,
    productColors: ["Black"],
    productSizeStock: [
      { size: 40, count: 2 },
      { size: 41, count: 4 },
      { size: 42, count: 6 },
      { size: 43, count: 5 },
      { size: 44, count: 3 },
      { size: 45, count: 2 },
    ],
    productImages: ["/img/kixora/boots.jpg", "public/uploads/products/1788833905438_100150646.png"],
    productMaterial: "Weatherproof Waxed Full-Grain Leather & Thermal Wool Collar",
    productMidsole: "Shock-Absorbing Polyurethane Wedge",
    productOutsole: "Storm-Welted Deep-Lug Winter Ice Rubber",
    productWeight: "590g (EU 42)",
    productDesc: "Insulated waterproof leather winter boot built for snow, rain, slippery city sidewalks, and rugged alpine grip.",
    ratingAvg: 4.8,
    reviewCount: 47,
    productViews: 290,
  },
  {
    productName: "Kixora Mojave Desert Chelsea",
    productCollection: ProductCollection.BOOTS,
    productPrice: 158,
    productColors: ["Sand", "Grey"],
    productSizeStock: [
      { size: 39, count: 2 },
      { size: 40, count: 3 },
      { size: 41, count: 4 },
      { size: 42, count: 5 },
      { size: 43, count: 4 },
      { size: 44, count: 2 },
    ],
    productImages: ["/img/kixora/slide4.jpg", "public/uploads/products/1788833942287_248638794.png"],
    productMaterial: "Hydrophobic Italian Roughout Suede & Twin Elastic Gussets",
    productMidsole: "Arch-Contoured Latex Comfort Layer",
    productOutsole: "Supple Natural Crepe-Textured Rubber",
    productWeight: "445g (EU 42)",
    productDesc: "Refined slip-on suede Chelsea ankle boot balancing smart tailoring with effortless pull-on weekday comfort.",
    ratingAvg: 4.5,
    reviewCount: 22,
    productViews: 175,
  },
  {
    productName: "Kixora Nomad Field Boot",
    productCollection: ProductCollection.BOOTS,
    productPrice: 195,
    productColors: ["Olive", "Black"],
    productSizeStock: [
      { size: 40, count: 2 },
      { size: 41, count: 3 },
      { size: 42, count: 4 },
      { size: 43, count: 4 },
      { size: 44, count: 3 },
    ],
    productImages: ["public/uploads/products/1788833987938_161308335.png", "/img/kixora/boots.jpg"],
    productMaterial: "Oiled Pull-Up Leather & Abrasion-Proof Ballistic Nylon",
    productMidsole: "360-Degree Protective Mudguard Cushion",
    productOutsole: "High-Traction Tactical Commando Lug Sole",
    productWeight: "540g (EU 42)",
    productDesc: "Durable hybrid field boot engineered for rugged wet-weather hiking, trail durability, and architectural street styling.",
    ratingAvg: 4.6,
    reviewCount: 19,
    productViews: 162,
  },

  // CASUAL (3)
  {
    productName: "Kixora Riviera Walk Loafer",
    productCollection: ProductCollection.CASUAL,
    productPrice: 112,
    productColors: ["Navy", "White"],
    productSizeStock: [
      { size: 39, count: 3 },
      { size: 40, count: 5 },
      { size: 41, count: 6 },
      { size: 42, count: 6 },
      { size: 43, count: 4 },
      { size: 44, count: 3 },
    ],
    productImages: ["/img/kixora/slide5.jpg", "/img/kixora/hero_shoe2.png"],
    productMaterial: "Soft Unlined Nubuck & Breathable Organic Linen Footbed",
    productMidsole: "Cork-Infused Memory Foam Ergonomic Cushion",
    productOutsole: "Featherweight Siped Deck Grip",
    productWeight: "270g (EU 42)",
    productDesc: "Breathable smart-casual slip-on loafer crafted for summer vacations, airport travel, and standing comfortably from morning to dinner.",
    ratingAvg: 4.7,
    reviewCount: 31,
    productViews: 205,
  },
  {
    productName: "Kixora Stride Cloud Slip-On",
    productCollection: ProductCollection.CASUAL,
    productPrice: 75,
    productColors: ["Grey", "Black"],
    productSizeStock: [
      { size: 38, count: 5 },
      { size: 39, count: 6 },
      { size: 40, count: 7 },
      { size: 41, count: 6 },
      { size: 42, count: 9 },
      { size: 43, count: 5 },
      { size: 44, count: 4 },
    ],
    productImages: ["/img/kixora/hero_shoe4.png", "/img/kixora/sneakers.jpg"],
    productMaterial: "Seamless Stretch Flyknit & Ventilated Spacer Mesh",
    productMidsole: "Zero-Gravity High-Stack Cloud Foam",
    productOutsole: "Quiet Cushion Pod Rubber",
    productWeight: "215g (EU 42)",
    productDesc: "Affordable breathable knit slip-on trainer engineered specifically for nurses, commuters, and standing all day without foot fatigue.",
    ratingAvg: 4.4,
    reviewCount: 54,
    productViews: 335,
  },
  {
    productName: "Kixora Milan Minimalist Trainer",
    productCollection: ProductCollection.CASUAL,
    productPrice: 128,
    productColors: ["White", "Navy"],
    productSizeStock: [
      { size: 39, count: 2 },
      { size: 40, count: 4 },
      { size: 41, count: 5 },
      { size: 42, count: 6 },
      { size: 43, count: 4 },
      { size: 44, count: 2 },
    ],
    productImages: ["public/uploads/products/1788834024922_428970037.png", "/img/kixora/slide1.jpg"],
    productMaterial: "Supple Full-Grain Calfskin & Vegetable-Tanned Lining",
    productMidsole: "Stitched Ortholite All-Day Insole",
    productOutsole: "Clean Low-Profile Italian Margom Rubber",
    productWeight: "330g (EU 42)",
    productDesc: "Tailored Italian court trainer blending clean office-ready versatility with plush leather cushioning for all-day walking.",
    ratingAvg: 4.3,
    reviewCount: 18,
    productViews: 150,
  },

  // LIMITED_DROP (2)
  {
    productName: "Kixora Jordan Obsidian Vault",
    productCollection: ProductCollection.LIMITED_DROP,
    productPrice: 245,
    productColors: ["Navy", "Black", "White"],
    productSizeStock: [
      { size: 40, count: 1 },
      { size: 41, count: 2 },
      { size: 42, count: 3 },
      { size: 43, count: 2 },
      { size: 44, count: 1 },
    ],
    productImages: ["/img/kixora/limited.jpg", "/img/kixora/hero_shoe1.png"],
    productMaterial: "Collector Aniline Leather, Waxed Laces & 3M Reflective Piping",
    productMidsole: "Full-Length Encapsulated Air Zoom Cushioning",
    productOutsole: "Translucent Concentric Heritage Tread",
    productWeight: "410g (EU 42)",
    productDesc: "Individually numbered Limited Drop collector edition featuring premium leather craft and signature court heritage.",
    ratingAvg: 4.9,
    reviewCount: 68,
    productViews: 520,
  },
  {
    productName: "Kixora Solaris Metallic Drop",
    productCollection: ProductCollection.LIMITED_DROP,
    productPrice: 230,
    productColors: ["Red", "Grey", "Black"],
    productSizeStock: [
      { size: 40, count: 2 },
      { size: 41, count: 2 },
      { size: 42, count: 4 },
      { size: 43, count: 2 },
    ],
    productImages: ["/img/kixora/hero_shoe2.png", "/img/kixora/limited.jpg"],
    productMaterial: "Ripstop Ballistic Cage & Anodized Chrome Heel Stabilizer",
    productMidsole: "Kinetic Sculpted Dual-Chamber Foam",
    productOutsole: "Translucent Diamond Ice Rubber",
    productWeight: "385g (EU 42)",
    productDesc: "Avant-garde futuristic Limited Drop sneaker uniting sculptural metallic hardware with responsive street comfort.",
    ratingAvg: 4.8,
    reviewCount: 41,
    productViews: 470,
  },
];

function assetExistsOnDisk(imgPath: string): boolean {
  const cleaned = imgPath.replace(/^\/+/, "");
  const expressRoot = path.resolve(process.cwd(), "public");
  const cleanRel = cleaned.startsWith("public/") ? cleaned.slice("public/".length) : cleaned;
  const candidateExpress = path.join(expressRoot, cleanRel);
  const candidateClient = path.resolve(process.cwd(), "kixora-client/public", cleanRel);
  return fs.existsSync(candidateExpress) || fs.existsSync(candidateClient);
}

async function main() {
  for (const item of SEED_CATALOG) {
    for (const img of item.productImages) {
      if (!assetExistsOnDisk(img)) {
        throw new Error(`Missing verified image asset on disk for ${item.productName}: ${img}`);
      }
    }
  }

  mongoose.set("strictQuery", true);
  await mongoose.connect(env.mongoUrl);
  console.log("Connected to MongoDB for Kixora catalog seed.");

  let upsertedCount = 0;
  for (const item of SEED_CATALOG) {
    const sortedStock = [...item.productSizeStock].sort((a, b) => a.size - b.size);
    const productSizes = sortedStock.map((s) => s.size);
    const productLeftCount = sortedStock.reduce((sum, s) => sum + s.count, 0);

    await ProductModel.findOneAndUpdate(
      { productName: item.productName },
      {
        $set: {
          productStatus: ProductStatus.PROCESS,
          productCollection: item.productCollection,
          productPrice: item.productPrice,
          productColors: item.productColors,
          productSizeStock: sortedStock,
          productSizes,
          productLeftCount,
          productImages: item.productImages,
          productMaterial: item.productMaterial,
          productMidsole: item.productMidsole,
          productOutsole: item.productOutsole,
          productWeight: item.productWeight,
          productDesc: item.productDesc,
          ratingAvg: item.ratingAvg,
          reviewCount: item.reviewCount,
          productViews: item.productViews,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).exec();
    upsertedCount += 1;
  }

  // Repair broken local upload image paths on existing legacy products (e.g., "Nike Dunk Low.")
  let repairedCount = 0;
  const allProducts = await ProductModel.find({ productStatus: { $ne: ProductStatus.DELETE } }).exec();
  for (const prod of allProducts) {
    const currentImages = Array.isArray(prod.productImages) ? prod.productImages : [];
    const validImages = currentImages.filter(
      (img) =>
        typeof img === "string" &&
        (img.startsWith("http://") || img.startsWith("https://") || assetExistsOnDisk(img))
    );
    if (validImages.length === 0) {
      const replacement =
        prod.productName.toLowerCase().includes("dunk")
          ? "/img/kixora/sneakers.jpg"
          : "/img/kixora/hero_shoe1.png";
      prod.productImages = [replacement];
      await prod.save();
      repairedCount += 1;
      console.log(`Repaired broken image path on existing product: ${prod.productName} -> ${replacement}`);
    }
  }

  console.log(`Idempotent catalog seed complete: ${upsertedCount} models upserted, ${repairedCount} legacy image paths repaired.`);

  // Attempt non-fatal live ChromaDB reindex via FastAPI gateway if running
  try {
    const resp = await fetch(`${env.aiAgentUrl}/internal/ai/catalog/reindex`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Internal-Secret": env.internalApiSecret,
      },
    });
    if (resp.ok) {
      const data = await resp.json();
      console.log(`ChromaDB kixora_catalog reindex succeeded: indexed_count=${data.indexed_count}, total_count=${data.total_count}`);
    } else {
      console.warn(`ChromaDB reindex returned HTTP ${resp.status}`);
    }
  } catch (err: any) {
    console.warn(`Skipping live FastAPI reindex (service offline): ${err?.message || err}`);
  }

  await mongoose.connection.close();
}

main().catch((err) => {
  console.error("Catalog seed failed:", err);
  mongoose.connection.close().finally(() => process.exit(1));
});
