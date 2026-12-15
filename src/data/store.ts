export type CategorySlug =
  | "sparklers"
  | "flower-pots"
  | "ground-chakkars"
  | "fountains"
  | "assorted"
  | "gift-boxes"
  | (string & {});

export interface StoreSliderBanner {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  imageUrl: string;
  ctaText: string;
  ctaLink: string;
  active: boolean;
  sortOrder: number;
}

export interface Category {
  slug: CategorySlug;
  name: string;
  shortName: string;
  ctaLabel: string;
  description: string;
  productCount: number;
  startingPrice: number;
  accentBg: string;
  accentBadge: string;
  imageUrl?: string;
  sortOrder?: number;
  active?: boolean;
}

export interface BulkTier {
  minQty: number;
  label: string;
  unitPrice: number;
}

export interface ProductReview {
  id: string;
  author: string;
  city: string;
  rating: number;
  date: string;
  comment: string;
  verified: boolean;
}

export interface Product {
  id: string;
  slug: string;
  sku: string;
  name: string;
  shortDesc: string;
  categorySlug: CategorySlug;
  categoryName: string;
  manufacturer: string;
  mrp: number;
  price: number;
  stock: number;
  packContents: string;
  burnDuration: string;
  soundProfile: string;
  recommendedAge: string;
  pesoCompliant: boolean;
  greenCracker: boolean;
  pesoBatchRef: string;
  safetyInstruction: string;
  overviewTitle: string;
  overviewBody: string;
  featured: boolean;
  status: "Published" | "Draft" | "Internal";
  rating: number;
  reviewCount: number;
  bulkTiers: BulkTier[];
  specs: { label: string; value: string }[];
  reviews: ProductReview[];
  artVariant: "gold" | "crimson" | "emerald" | "indigo" | "amber" | "terracotta";
  imageUrl?: string;
  galleryImages?: string[];
  subCategory?: string;
  videoUrl?: string;
  highlightBadge?: string;
  sortOrder?: number;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface OrderRecord {
  id: string;
  userId?: string | null;
  date: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  city: string;
  address: string;
  pincode: string;
  paymentMethod: "UPI" | "Card" | "Net Banking" | "Cash on Delivery";
  paymentStatus: "Paid" | "Partial" | "COD Pending" | "Awaiting Gateway" | "Failed" | "Refunded";
  paidAmount?: number;
  status: "Pending" | "Confirmed" | "Packed" | "Dispatched" | "Delivered" | "Cancelled";
  cancellationReason?: string;
  trackingNumber?: string;
  deliverySlot?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  gatewayMode?: string;
  items: {
    sku: string;
    name: string;
    category: string;
    qty: number;
    unitPrice: number;
  }[];
  subtotal: number;
  discount: number;
  gst: number;
  shipping: number;
  total: number;
  createdAtMs?: number;
}

export interface EnquiryRecord {
  id: string;
  date: string;
  customerName: string;
  phone: string;
  city: string;
  channel: "Web Form" | "WhatsApp";
  status: "New" | "Under Review" | "Responded" | "Closed";
  itemsSummary: string;
  itemNames: string[];
  notes: string;
  staffNote?: string;
  createdAtMs?: number;
}

export interface CustomerRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  ordersCount: number;
  enquiriesCount: number;
  totalSpent: number;
  joinedDate: string;
  whatsappConsent: boolean;
  active?: boolean;
}

export interface CouponRecord {
  code: string;
  title: string;
  discountType: "percent" | "flat";
  value: number;
  minOrder: number;
  status: "Active" | "Scheduled" | "Expired";
  uses: number;
  maxUses?: number | null;
  expiresAt?: string | null;
  applicableProductIds?: string[];
  applicableCategorySlugs?: string[];
}

export const SHOWROOM = {
  brandName: "SRIVETRIVINAYAKA CRACKERS",
  shortName: "Sri Vetri Vinayaka Crackers",
  address: "42 Festival Bazaar Road, Sivakasi, Tamil Nadu 626123",
  phone: "+91 98765 43210",
  whatsappNumber: "919876543210",
  email: "info@srivetrivinayakacrackers.in",
  hours: "Mon–Sun, 9:00 AM – 9:00 PM",
  gstin: "33AABCS8421K1Z9",
  pesoLicense: "PESO/TN/SVK/2026/0841",
  specialOfferEnabled: false,
  specialOfferBadge: "Limited Festive Offer",
  specialOfferTitle: "Diwali Mega Combo Offer",
  specialOfferSubtitle: "Save up to 40% on Sivakasi Family Gift Boxes & Sparkler Combos.",
  specialOfferImageUrl: "",
  specialOfferCtaText: "Shop Offer Now",
  specialOfferCtaLink: "/shop",
  minParcelOrder: 500,
  freeShippingThreshold: 2000,
  gstRatePercent: 18,
  tnShippingFee: 120,
  southIndiaShippingFee: 180,
  showPrices: true,
  sliders: [] as StoreSliderBanner[],
};

export const CATEGORIES: Category[] = [
  {
    slug: "sparklers",
    name: "Sparklers",
    shortName: "Sparklers",
    ctaLabel: "Explore Sparklers",
    description: "Handheld golden, silver, and multi-colour sparklers.",
    productCount: 28,
    startingPrice: 95,
    accentBg: "bg-[#FEF3C7]",
    accentBadge: "bg-[#FEF3C7] text-[#92400E]",
  },
  {
    slug: "flower-pots",
    name: "Flower Pots",
    shortName: "Flower Pots",
    ctaLabel: "Explore Flower Pots",
    description: "Traditional anaar cones in crimson and gold foil.",
    productCount: 22,
    startingPrice: 180,
    accentBg: "bg-[#FEE2E2]",
    accentBadge: "bg-[#FEE2E2] text-[#991B1B]",
  },
  {
    slug: "ground-chakkars",
    name: "Ground Chakkars",
    shortName: "Chakkars",
    ctaLabel: "Explore Chakkars",
    description: "High-speed spinning wheels with vibrant rings.",
    productCount: 18,
    startingPrice: 145,
    accentBg: "bg-[#FEECE2]",
    accentBadge: "bg-[#FEECE2] text-[#C8430A]",
  },
  {
    slug: "fountains",
    name: "Fountains",
    shortName: "Fountains",
    ctaLabel: "Explore Fountains",
    description: "Multi-stage vertical light fountains.",
    productCount: 24,
    startingPrice: 240,
    accentBg: "bg-[#FEF3C7]",
    accentBadge: "bg-[#FEF3C7] text-[#92400E]",
  },
  {
    slug: "assorted",
    name: "Assorted Collections",
    shortName: "Assorted",
    ctaLabel: "Explore Assorted",
    description: "Family packs combining classic favourites.",
    productCount: 16,
    startingPrice: 799,
    accentBg: "bg-[#DCFCE7]",
    accentBadge: "bg-[#DCFCE7] text-[#15803D]",
  },
  {
    slug: "gift-boxes",
    name: "Gift Collections",
    shortName: "Gift Boxes",
    ctaLabel: "Explore Gift Boxes",
    description: "Gold-foil presentation boxes for festive gifting.",
    productCount: 16,
    startingPrice: 1290,
    accentBg: "bg-[#FEF3C7]",
    accentBadge: "bg-[#FEF3C7] text-[#92400E]",
  },
];

export const PRODUCTS: Product[] = [
  {
    id: "prod-1",
    slug: "golden-star-sparklers-30cm",
    sku: "SVV-SPK-030",
    name: "Golden Star Sparklers 30cm",
    shortDesc: "30cm golden sparklers with low-smoke composition.",
    categorySlug: "sparklers",
    categoryName: "Sparklers",
    manufacturer: "Sri Kaliswari Fireworks, Sivakasi",
    mrp: 240,
    price: 145,
    stock: 180,
    packContents: "10 Sticks / Box",
    burnDuration: "~45 Seconds / Stick",
    soundProfile: "Silent / Low Sparkle",
    recommendedAge: "12+ (Adult Supervision)",
    pesoCompliant: true,
    greenCracker: true,
    pesoBatchRef: "PESO-TN-SVK-2026-441",
    safetyInstruction:
      "Outdoor Use Only: Hold at arm's length away from loose clothing. Keep a bucket of water nearby for spent wire disposal.",
    overviewTitle: "Festive Golden Sparkle for Family Evenings",
    overviewBody:
      "Golden Star Sparklers 30cm are a staple for Diwali, weddings, and family gatherings. Each steel wire is coated with a uniform pyrotechnic mix that ignites smoothly and produces a steady shower of warm gold sparks without loud bangs.",
    featured: true,
    status: "Published",
    rating: 4.9,
    reviewCount: 64,
    artVariant: "gold",
    bulkTiers: [
      { minQty: 1, label: "1–9 Boxes", unitPrice: 145 },
      { minQty: 10, label: "10–24 Boxes (10% Off)", unitPrice: 130 },
      { minQty: 25, label: "25+ Boxes (Wholesale)", unitPrice: 118 },
    ],
    specs: [
      { label: "Length", value: "30 cm Steel Wire" },
      { label: "Pack Quantity", value: "10 Sticks per Inner Box" },
      { label: "Effect Colour", value: "Warm Gold Star Shower" },
      { label: "Smoke Emission", value: "NEERI Green Cracker Low-Smoke" },
      { label: "Moisture Seal", value: "Triple-layered Kraft & Foil" },
    ],
    reviews: [
      {
        id: "r1",
        author: "Karthik Subramanian",
        city: "Madurai",
        rating: 5,
        date: "10 Oct 2026",
        comment: "Very smooth ignition and noticeably less smoke for kids. Genuine Sivakasi packing.",
        verified: true,
      },
      {
        id: "r2",
        author: "Meenakshi Sundaram",
        city: "Chennai",
        rating: 5,
        date: "06 Oct 2026",
        comment: "Ordered 20 boxes for our apartment Diwali event. Every single stick lit cleanly.",
        verified: true,
      },
    ],
  },
  {
    id: "prod-2",
    slug: "royal-anaar-special-giant",
    sku: "SVV-FLP-112",
    name: "Royal Anaar Special Giant",
    shortDesc: "Tall silver-gold cones reaching up to 10 feet.",
    categorySlug: "flower-pots",
    categoryName: "Flower Pots",
    manufacturer: "Standard Fireworks, Sivakasi",
    mrp: 480,
    price: 295,
    stock: 92,
    packContents: "10 Pieces / Box",
    burnDuration: "~35 Seconds / Cone",
    soundProfile: "Silent Visual Fountain",
    recommendedAge: "14+ (Adult Supervision)",
    pesoCompliant: true,
    greenCracker: true,
    pesoBatchRef: "PESO-TN-SVK-2026-218",
    safetyInstruction:
      "Place upright on flat concrete ground outdoors. Light the tip with an incense stick and step back at least 3 meters.",
    overviewTitle: "Towering Silver-Gold Anaar Plumes",
    overviewBody:
      "Hand-packed clay-base cones engineered to stay upright on flat surfaces while delivering an intense shimmering cascade of silver and champagne gold sparks.",
    featured: true,
    status: "Published",
    rating: 4.8,
    reviewCount: 51,
    artVariant: "crimson",
    bulkTiers: [
      { minQty: 1, label: "1–9 Boxes", unitPrice: 295 },
      { minQty: 10, label: "10–24 Boxes (10% Off)", unitPrice: 265 },
      { minQty: 25, label: "25+ Boxes (Wholesale)", unitPrice: 240 },
    ],
    specs: [
      { label: "Cone Height", value: "14 cm Heavy Clay Base" },
      { label: "Plume Height", value: "8 to 10 Feet" },
      { label: "Pack Quantity", value: "10 Giant Cones / Box" },
      { label: "Effect", value: "Silver & Gold Crackling Shower" },
    ],
    reviews: [
      {
        id: "r3",
        author: "Priya Natarajan",
        city: "Chennai",
        rating: 5,
        date: "08 Oct 2026",
        comment: "Brilliant height and steady base. Zero toppling.",
        verified: true,
      },
    ],
  },
  {
    id: "prod-3",
    slug: "deluxe-ground-chakkar-big",
    sku: "SVV-CHK-045",
    name: "Deluxe Ground Chakkar Big",
    shortDesc: "Vibrant multi-colour spinning wheels for courtyards.",
    categorySlug: "ground-chakkars",
    categoryName: "Ground Chakkars",
    manufacturer: "Ayyan Fireworks, Sivakasi",
    mrp: 320,
    price: 190,
    stock: 140,
    packContents: "10 Wheels / Box",
    burnDuration: "~25 Seconds / Wheel",
    soundProfile: "Soft Whirring",
    recommendedAge: "12+ (Adult Supervision)",
    pesoCompliant: true,
    greenCracker: true,
    pesoBatchRef: "PESO-TN-SVK-2026-309",
    safetyInstruction:
      "Use strictly on smooth paved ground outdoors. Never hold a spinning chakkar in hand.",
    overviewTitle: "Balanced High-RPM Ground Spinners",
    overviewBody:
      "Precision-wound spiral wheels offering a crisp crimson, emerald, and gold ring swirl with consistent spin balance.",
    featured: true,
    status: "Published",
    rating: 4.7,
    reviewCount: 38,
    artVariant: "terracotta",
    bulkTiers: [
      { minQty: 1, label: "1–9 Boxes", unitPrice: 190 },
      { minQty: 10, label: "10–24 Boxes (10% Off)", unitPrice: 170 },
      { minQty: 25, label: "25+ Boxes (Wholesale)", unitPrice: 155 },
    ],
    specs: [
      { label: "Diameter", value: "65 mm Spiral Wheel" },
      { label: "Pack Quantity", value: "10 Wheels / Box" },
      { label: "Colour Sequence", value: "Gold → Red → Green" },
    ],
    reviews: [],
  },
  {
    id: "prod-4",
    slug: "gold-star-fountain",
    sku: "SVV-FNT-021",
    name: "Gold Star Fountain",
    shortDesc: "45-second multi-stage gold cascade fountain.",
    categorySlug: "fountains",
    categoryName: "Fountains",
    manufacturer: "Coronation Fireworks, Sivakasi",
    mrp: 450,
    price: 275,
    stock: 64,
    packContents: "4 Fountains / Box",
    burnDuration: "~45 Seconds / Unit",
    soundProfile: "Gentle Crackle",
    recommendedAge: "14+ (Adult Supervision)",
    pesoCompliant: true,
    greenCracker: true,
    pesoBatchRef: "PESO-TN-SVK-2026-512",
    safetyInstruction:
      "Place on flat level ground away from dry leaves and vehicles. Maintain 4 meters clearance.",
    overviewTitle: "Three-Stage Vertical Light Show",
    overviewBody:
      "Opens with a soft golden ember, transitions into bright emerald stars, and finishes with a sparkling titanium chrysanthemum plume.",
    featured: true,
    status: "Published",
    rating: 4.9,
    reviewCount: 29,
    artVariant: "amber",
    bulkTiers: [
      { minQty: 1, label: "1–9 Boxes", unitPrice: 275 },
      { minQty: 10, label: "10–24 Boxes (10% Off)", unitPrice: 248 },
      { minQty: 25, label: "25+ Boxes (Wholesale)", unitPrice: 225 },
    ],
    specs: [
      { label: "Stages", value: "3-Stage Multi-Effect" },
      { label: "Pack Quantity", value: "4 Cylinders / Box" },
      { label: "Spray Height", value: "Up to 12 Feet" },
    ],
    reviews: [],
  },
  {
    id: "prod-5",
    slug: "family-celebration-gift-box",
    sku: "SVV-GFT-025",
    name: "Family Celebration Gift Box",
    shortDesc: "25 assorted PESO-approved items in gold-foil gift box.",
    categorySlug: "gift-boxes",
    categoryName: "Gift Collections",
    manufacturer: "Coronation Fireworks, Sivakasi",
    mrp: 2499,
    price: 1490,
    stock: 35,
    packContents: "25 Assorted Items / Box",
    burnDuration: "Full Evening Pack",
    soundProfile: "Mixed Family Selection",
    recommendedAge: "Family Pack (12+ Supervised)",
    pesoCompliant: true,
    greenCracker: true,
    pesoBatchRef: "PESO-TN-SVK-2026-770",
    safetyInstruction:
      "Store in a cool, dry place away from open flames. Follow individual item safety instructions inside.",
    overviewTitle: "Curated Festive Gifting & Family Box",
    overviewBody:
      "Thoughtfully balanced assortment of sparklers, flower pots, chakkars, fountains, and twinklers packed in a sturdy carry-handle gold-foil presentation box.",
    featured: true,
    status: "Published",
    rating: 5.0,
    reviewCount: 44,
    artVariant: "gold",
    bulkTiers: [
      { minQty: 1, label: "1–4 Boxes", unitPrice: 1490 },
      { minQty: 5, label: "5–14 Boxes (Corporate)", unitPrice: 1360 },
      { minQty: 15, label: "15+ Boxes (Wholesale)", unitPrice: 1250 },
    ],
    specs: [
      { label: "Total Varieties", value: "25 Individual Boxes/Packs" },
      { label: "Packaging", value: "Gold-Foil Hardboard Gift Box" },
      { label: "Weight", value: "3.4 kg Approx." },
    ],
    reviews: [],
  },
  {
    id: "prod-6",
    slug: "electric-silver-sparklers-15cm",
    sku: "SVV-SPK-015",
    name: "Electric Silver Sparklers 15cm",
    shortDesc: "Bright white electric sparkle — 10 sticks per box.",
    categorySlug: "sparklers",
    categoryName: "Sparklers",
    manufacturer: "Sri Kaliswari Fireworks, Sivakasi",
    mrp: 150,
    price: 95,
    stock: 220,
    packContents: "10 Sticks / Box",
    burnDuration: "~25 Seconds / Stick",
    soundProfile: "Silent",
    recommendedAge: "10+ (Adult Supervision)",
    pesoCompliant: true,
    greenCracker: true,
    pesoBatchRef: "PESO-TN-SVK-2026-102",
    safetyInstruction:
      "Hold straight outward; keep spent hot wires in a water container immediately after burn.",
    overviewTitle: "Crisp White Electric Sparkles",
    overviewBody:
      "Classic 15cm silver electric sparklers ideal for quick evening celebrations and photography.",
    featured: false,
    status: "Published",
    rating: 4.7,
    reviewCount: 22,
    artVariant: "indigo",
    bulkTiers: [
      { minQty: 1, label: "1–9 Boxes", unitPrice: 95 },
      { minQty: 10, label: "10+ Boxes", unitPrice: 85 },
    ],
    specs: [
      { label: "Length", value: "15 cm" },
      { label: "Pack Quantity", value: "10 Sticks / Box" },
    ],
    reviews: [],
  },
  {
    id: "prod-7",
    slug: "colour-koti-flower-pots",
    sku: "SVV-FLP-124",
    name: "Colour Koti Flower Pots",
    shortDesc: "Vibrant tri-colour fountain cones (Red, Green, Gold).",
    categorySlug: "flower-pots",
    categoryName: "Flower Pots",
    manufacturer: "Standard Fireworks, Sivakasi",
    mrp: 360,
    price: 215,
    stock: 11,
    packContents: "10 Pieces / Box",
    burnDuration: "~30 Seconds / Cone",
    soundProfile: "Silent",
    recommendedAge: "12+ (Adult Supervision)",
    pesoCompliant: true,
    greenCracker: true,
    pesoBatchRef: "PESO-TN-SVK-2026-240",
    safetyInstruction: "Light outdoors on flat cement surface; step back 3m.",
    overviewTitle: "Tri-Colour Festive Cones",
    overviewBody:
      "Delivers shifting emerald green, ruby red, and champagne gold sparks in a compact cone.",
    featured: false,
    status: "Published",
    rating: 4.8,
    reviewCount: 19,
    artVariant: "emerald",
    bulkTiers: [
      { minQty: 1, label: "1–9 Boxes", unitPrice: 215 },
      { minQty: 10, label: "10+ Boxes", unitPrice: 195 },
    ],
    specs: [
      { label: "Pack Quantity", value: "10 Pieces / Box" },
      { label: "Plume Height", value: "6–8 Feet" },
    ],
    reviews: [],
  },
  {
    id: "prod-8",
    slug: "disco-spinner-chakkar-deluxe",
    sku: "SVV-CHK-062",
    name: "Disco Spinner Chakkar",
    shortDesc: "Strobe flashing ground wheels — 10 wheels per box.",
    categorySlug: "ground-chakkars",
    categoryName: "Ground Chakkars",
    manufacturer: "Ayyan Fireworks, Sivakasi",
    mrp: 245,
    price: 145,
    stock: 85,
    packContents: "10 Wheels / Box",
    burnDuration: "~20 Seconds / Wheel",
    soundProfile: "Low Whir",
    recommendedAge: "12+ (Adult Supervision)",
    pesoCompliant: true,
    greenCracker: true,
    pesoBatchRef: "PESO-TN-SVK-2026-331",
    safetyInstruction: "Use on hard flat outdoor surface only.",
    overviewTitle: "Flashing Strobe Ground Rings",
    overviewBody: "Creates rhythmic bright white strobe flashes while spinning rapidly across the courtyard.",
    featured: false,
    status: "Published",
    rating: 4.6,
    reviewCount: 15,
    artVariant: "indigo",
    bulkTiers: [
      { minQty: 1, label: "1–9 Boxes", unitPrice: 145 },
      { minQty: 10, label: "10+ Boxes", unitPrice: 130 },
    ],
    specs: [{ label: "Pack Quantity", value: "10 Wheels / Box" }],
    reviews: [],
  },
  {
    id: "prod-9",
    slug: "peacock-5-face-fountain",
    sku: "SVV-FNT-088",
    name: "Peacock 5-Face Fountain",
    shortDesc: "Fan-shaped 5-nozzle multi-colour peacock display.",
    categorySlug: "fountains",
    categoryName: "Fountains",
    manufacturer: "Sri Kaliswari Fireworks, Sivakasi",
    mrp: 540,
    price: 340,
    stock: 42,
    packContents: "1 Unit / Box",
    burnDuration: "~50 Seconds",
    soundProfile: "Gentle Crackle",
    recommendedAge: "14+ (Adult Supervision)",
    pesoCompliant: true,
    greenCracker: true,
    pesoBatchRef: "PESO-TN-SVK-2026-590",
    safetyInstruction: "Place firmly on level ground; keep 5 meters clearance on all sides.",
    overviewTitle: "Signature 5-Plume Peacock Fan",
    overviewBody:
      "Five angled pyrotechnic tubes fire simultaneously to create a wide peacock tail fan of red, green, and gold sparks.",
    featured: true,
    status: "Published",
    rating: 4.9,
    reviewCount: 41,
    artVariant: "emerald",
    bulkTiers: [
      { minQty: 1, label: "1–9 Units", unitPrice: 340 },
      { minQty: 10, label: "10+ Units", unitPrice: 305 },
    ],
    specs: [
      { label: "Nozzles", value: "5 Simultaneous Angled Tubes" },
      { label: "Spread Width", value: "Up to 10 Feet Wide" },
    ],
    reviews: [],
  },
  {
    id: "prod-10",
    slug: "kids-joy-assorted-pack",
    sku: "SVV-AST-014",
    name: "Kids Joy Assorted Pack",
    shortDesc: "14 low-noise, child-friendly sparklers & mini fountains.",
    categorySlug: "assorted",
    categoryName: "Assorted Collections",
    manufacturer: "Standard Fireworks, Sivakasi",
    mrp: 1299,
    price: 799,
    stock: 50,
    packContents: "14 Assorted Boxes",
    burnDuration: "1+ Hour Celebration",
    soundProfile: "Zero-Bang Silent Selection",
    recommendedAge: "8+ (Adult Supervision)",
    pesoCompliant: true,
    greenCracker: true,
    pesoBatchRef: "PESO-TN-SVK-2026-615",
    safetyInstruction: "All items must be lit under direct adult supervision outdoors.",
    overviewTitle: "Silent & Low-Smoke Kids Festive Bundle",
    overviewBody:
      "Specially curated without loud crackers — includes coloured sparklers, butterfly spinners, mini anaars, and magic pencils.",
    featured: false,
    status: "Published",
    rating: 4.9,
    reviewCount: 33,
    artVariant: "terracotta",
    bulkTiers: [
      { minQty: 1, label: "1–4 Packs", unitPrice: 799 },
      { minQty: 5, label: "5+ Packs", unitPrice: 720 },
    ],
    specs: [{ label: "Items Included", value: "14 Distinct Silent Varieties" }],
    reviews: [],
  },
  {
    id: "prod-11",
    slug: "grand-sivakasi-heritage-assorted",
    sku: "SVV-AST-036",
    name: "Grand Sivakasi Heritage Pack",
    shortDesc: "36-variety mega family assortment with night displays.",
    categorySlug: "assorted",
    categoryName: "Assorted Collections",
    manufacturer: "Sri Kaliswari Fireworks, Sivakasi",
    mrp: 3800,
    price: 2290,
    stock: 18,
    packContents: "36 Assorted Items",
    burnDuration: "Full Festival Night",
    soundProfile: "Balanced Visual & Crackle",
    recommendedAge: "Family Pack",
    pesoCompliant: true,
    greenCracker: true,
    pesoBatchRef: "PESO-TN-SVK-2026-699",
    safetyInstruction: "Keep closed box indoors away from heat; open items one by one outdoors.",
    overviewTitle: "Complete Family Diwali Master Box",
    overviewBody:
      "Our bestselling 36-item family pack spanning sparklers, cones, chakkars, multi-fountains, and sky shots.",
    featured: false,
    status: "Published",
    rating: 5.0,
    reviewCount: 27,
    artVariant: "amber",
    bulkTiers: [
      { minQty: 1, label: "1–4 Packs", unitPrice: 2290 },
      { minQty: 5, label: "5+ Packs", unitPrice: 2050 },
    ],
    specs: [{ label: "Items Included", value: "36 Varieties" }],
    reviews: [],
  },
  {
    id: "prod-12",
    slug: "corporate-royal-diwali-hamper",
    sku: "SVV-GFT-040",
    name: "Corporate Diwali Royal Hamper",
    shortDesc: "40-item luxury gold-embossed box for corporate gifting.",
    categorySlug: "gift-boxes",
    categoryName: "Gift Collections",
    manufacturer: "Coronation Fireworks, Sivakasi",
    mrp: 4200,
    price: 2590,
    stock: 9,
    packContents: "40 Items / Luxury Box",
    burnDuration: "Full Evening Show",
    soundProfile: "Premium Visual Focus",
    recommendedAge: "Family / Corporate Gift",
    pesoCompliant: true,
    greenCracker: true,
    pesoBatchRef: "PESO-TN-SVK-2026-812",
    safetyInstruction: "PESO compliant festive gift box with individual safety leaflet.",
    overviewTitle: "Executive Festive Gifting Hamper",
    overviewBody:
      "Designed for corporate Diwali gifting and VIP family celebrations, featuring gold-embossed packaging and 40 green-cracker items.",
    featured: false,
    status: "Draft",
    rating: 4.9,
    reviewCount: 14,
    artVariant: "crimson",
    bulkTiers: [
      { minQty: 1, label: "1–9 Boxes", unitPrice: 2590 },
      { minQty: 10, label: "10+ Corporate", unitPrice: 2350 },
    ],
    specs: [{ label: "Items Included", value: "40 Premium Assorted Packs" }],
    reviews: [],
  },
];

export const INITIAL_ORDERS: OrderRecord[] = [
  {
    id: "SVV-ORD-2026-1048",
    date: "14 Oct 2026",
    customerName: "Karthik Subramanian",
    customerEmail: "karthik@example.com",
    customerPhone: "+91 98765 43210",
    city: "Madurai",
    address: "18 West Masi Street, Madurai, Tamil Nadu",
    pincode: "625001",
    paymentMethod: "UPI",
    paymentStatus: "Paid",
    status: "Packed",
    trackingNumber: "ST-SVK-884120",
    items: [
      { sku: "SVV-SPK-030", name: "Golden Star Sparklers 30cm", category: "Sparklers", qty: 4, unitPrice: 145 },
      { sku: "SVV-FLP-112", name: "Royal Anaar Special Giant", category: "Flower Pots", qty: 2, unitPrice: 295 },
      { sku: "SVV-GFT-025", name: "Family Celebration Gift Box", category: "Gift Collections", qty: 1, unitPrice: 1490 },
    ],
    subtotal: 2660,
    discount: 266,
    gst: 431,
    shipping: 0,
    total: 2825,
  },
  {
    id: "SVV-ORD-2026-1047",
    date: "12 Oct 2026",
    customerName: "Priya Natarajan",
    customerEmail: "priya.n@example.com",
    customerPhone: "+91 98401 22310",
    city: "Chennai",
    address: "45 Anna Nagar East, Chennai, Tamil Nadu",
    pincode: "600102",
    paymentMethod: "Card",
    paymentStatus: "Paid",
    status: "Dispatched",
    trackingNumber: "KPN-TN-441209",
    items: [
      { sku: "SVV-GFT-025", name: "Family Celebration Gift Box", category: "Gift Collections", qty: 2, unitPrice: 1490 },
      { sku: "SVV-FNT-088", name: "Peacock 5-Face Fountain", category: "Fountains", qty: 2, unitPrice: 340 },
    ],
    subtotal: 3660,
    discount: 0,
    gst: 659,
    shipping: 0,
    total: 4319,
  },
  {
    id: "SVV-ORD-2026-1046",
    date: "09 Oct 2026",
    customerName: "Arun Kumar",
    customerEmail: "arun.k@example.com",
    customerPhone: "+91 94430 11890",
    city: "Coimbatore",
    address: "102 Race Course Road, Coimbatore, Tamil Nadu",
    pincode: "641018",
    paymentMethod: "Cash on Delivery",
    paymentStatus: "COD Pending",
    status: "Delivered",
    trackingNumber: "KPN-TN-330912",
    items: [
      { sku: "SVV-AST-036", name: "Grand Sivakasi Heritage Pack", category: "Assorted Collections", qty: 1, unitPrice: 2290 },
      { sku: "SVV-CHK-045", name: "Deluxe Ground Chakkar Big", category: "Ground Chakkars", qty: 3, unitPrice: 190 },
    ],
    subtotal: 2860,
    discount: 0,
    gst: 515,
    shipping: 0,
    total: 3375,
  },
  {
    id: "SVV-ORD-2026-1045",
    date: "07 Oct 2026",
    customerName: "Deepa Krishnan",
    customerEmail: "deepa.k@example.com",
    customerPhone: "+91 97900 44123",
    city: "Trichy",
    address: "14 Thillai Nagar, Tiruchirappalli, Tamil Nadu",
    pincode: "620018",
    paymentMethod: "Net Banking",
    paymentStatus: "Paid",
    status: "Pending",
    items: [
      { sku: "SVV-AST-014", name: "Kids Joy Assorted Pack", category: "Assorted Collections", qty: 2, unitPrice: 799 },
    ],
    subtotal: 1598,
    discount: 0,
    gst: 288,
    shipping: 120,
    total: 2006,
  },
];

export const INITIAL_ENQUIRIES: EnquiryRecord[] = [
  {
    id: "SVV-ENQ-2048",
    date: "12 Oct 2026",
    customerName: "Karthik Subramanian",
    phone: "+91 98765 43210",
    city: "Madurai",
    channel: "Web Form",
    status: "New",
    itemsSummary: "3 Items (Sparklers, Flower Pots, Gift Collections)",
    itemNames: ["Golden Star Sparklers 30cm", "Royal Anaar Special Giant", "Family Celebration Gift Box"],
    notes: "Looking for wholesale carton pricing for apartment association Diwali celebration (30 families).",
    staffNote: "",
  },
  {
    id: "SVV-ENQ-2047",
    date: "11 Oct 2026",
    customerName: "Priya Natarajan",
    phone: "+91 98401 22310",
    city: "Chennai",
    channel: "WhatsApp",
    status: "Under Review",
    itemsSummary: "5 Items (Gift Collections)",
    itemNames: ["Family Celebration Gift Box", "Corporate Diwali Royal Hamper"],
    notes: "Need 25 gift boxes delivered to Anna Nagar corporate office by Oct 24.",
    staffNote: "Shared wholesale tier quote on WhatsApp; awaiting final GST billing details.",
  },
  {
    id: "SVV-ENQ-2046",
    date: "04 Oct 2026",
    customerName: "Arun Kumar",
    phone: "+91 94430 11890",
    city: "Coimbatore",
    channel: "WhatsApp",
    status: "Responded",
    itemsSummary: "2 Items (Fountains, Chakkars)",
    itemNames: ["Peacock 5-Face Fountain", "Deluxe Ground Chakkar Big"],
    notes: "Asked for PESO batch certificate and transport lead time to Coimbatore.",
    staffNote: "Sent PESO compliance PDF and KPN parcel delivery timeline.",
  },
];

export const INITIAL_CUSTOMERS: CustomerRecord[] = [
  {
    id: "CUS-101",
    name: "Karthik Subramanian",
    email: "karthik@example.com",
    phone: "+91 98765 43210",
    city: "Madurai",
    ordersCount: 3,
    enquiriesCount: 4,
    totalSpent: 7450,
    joinedDate: "14 Sep 2026",
    whatsappConsent: true,
  },
  {
    id: "CUS-102",
    name: "Priya Natarajan",
    email: "priya.n@example.com",
    phone: "+91 98401 22310",
    city: "Chennai",
    ordersCount: 2,
    enquiriesCount: 2,
    totalSpent: 8190,
    joinedDate: "18 Sep 2026",
    whatsappConsent: true,
  },
  {
    id: "CUS-103",
    name: "Arun Kumar",
    email: "arun.k@example.com",
    phone: "+91 94430 11890",
    city: "Coimbatore",
    ordersCount: 1,
    enquiriesCount: 2,
    totalSpent: 3375,
    joinedDate: "22 Sep 2026",
    whatsappConsent: true,
  },
  {
    id: "CUS-104",
    name: "Deepa Krishnan",
    email: "deepa.k@example.com",
    phone: "+91 97900 44123",
    city: "Trichy",
    ordersCount: 1,
    enquiriesCount: 1,
    totalSpent: 2006,
    joinedDate: "05 Oct 2026",
    whatsappConsent: false,
  },
];

export const INITIAL_COUPONS: CouponRecord[] = [
  {
    code: "DIWALI10",
    title: "10% Off Festive Orders above ₹1,500",
    discountType: "percent",
    value: 10,
    minOrder: 1500,
    status: "Active",
    uses: 142,
  },
  {
    code: "FESTIVE500",
    title: "Flat ₹500 Off Bulk Orders above ₹5,000",
    discountType: "flat",
    value: 500,
    minOrder: 5000,
    status: "Active",
    uses: 48,
  },
  {
    code: "SIVAKASI5",
    title: "5% Early Bird Showroom Pickup",
    discountType: "percent",
    value: 5,
    minOrder: 1000,
    status: "Scheduled",
    uses: 0,
  },
];

export const ADMIN_TREND_DATA = [
  { week: "Wk 1", orders: 24, enquiries: 42, revenue: 64 },
  { week: "Wk 2", orders: 31, enquiries: 51, revenue: 82 },
  { week: "Wk 3", orders: 38, enquiries: 58, revenue: 98 },
  { week: "Wk 4", orders: 44, enquiries: 63, revenue: 118 },
  { week: "Wk 5", orders: 56, enquiries: 74, revenue: 146 },
  { week: "Wk 6", orders: 68, enquiries: 89, revenue: 184 },
];
