import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Restaurant SaaS demo menu and admin account...');

  // 1. Seed Admin User
  await prisma.user.upsert({
    where: { email: process.env.DEFAULT_ADMIN_EMAIL || 'admin@restaurant.local' },
    update: {},
    create: {
      name: 'Platform Admin',
      email: process.env.DEFAULT_ADMIN_EMAIL || 'admin@restaurant.local',
      password: process.env.DEFAULT_ADMIN_PASSWORD || 'admin123',
      role: 'SUPER_ADMIN',
    },
  });

  // 2. Clean existing database
  await prisma.orderItem.deleteMany({});
  await prisma.order.deleteMany({});
  await prisma.product.deleteMany({});
  await prisma.category.deleteMany({});
  await prisma.cuisine.deleteMany({});

  // 3. Level 1: Seed Cuisines (Korean, Chinese, Thai, Malaysian, Japanese)
  const cuisinesData = [
  {
    "name": "Korean",
    "slug": "korean",
    "imageUrl": "/images/korean-kitchen.png",
    "displayOrder": 1
  },
  {
    "name": "Chinese",
    "slug": "chinese",
    "imageUrl": "https://images.unsplash.com/photo-1541696432-82c6da8ce7bf?w=500",
    "displayOrder": 2
  },
  {
    "name": "Thai",
    "slug": "thai",
    "imageUrl": "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=500",
    "displayOrder": 3
  },
  {
    "name": "Malaysian",
    "slug": "malaysian",
    "imageUrl": "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=500",
    "displayOrder": 4
  },
  {
    "name": "Japanese",
    "slug": "japanese",
    "imageUrl": "https://images.unsplash.com/photo-1569058242253-92a9c755a0ec?w=500",
    "displayOrder": 5
  }
];

  const cuisinesMap: Record<string, string> = {};
  for (const c of cuisinesData) {
    const record = await prisma.cuisine.create({
      data: {
        name: c.name,
        slug: c.slug,
        imageUrl: c.imageUrl,
        displayOrder: c.displayOrder,
        isActive: true,
      },
    });
    cuisinesMap[c.slug] = record.id;
    console.log(`✅ Cuisine Created: ${c.name} (${c.slug}) -> ${record.id}`);
  }

  // 4. Level 2: Seed Categories linked to Parent Cuisines
  const categoriesData = [
  {
    "cuisineSlug": "korean",
    "name": "Korean Appetizers",
    "slug": "korean-appetizers",
    "description": "Authentic Korean kimchi, mandu dumplings, prawn tempura, and rice cakes",
    "imageUrl": "https://images.unsplash.com/photo-1541696432-82c6da8ce7bf?w=500",
    "displayOrder": 1
  },
  {
    "cuisineSlug": "korean",
    "name": "Corn Dogs",
    "slug": "korean-corn-dogs",
    "description": "Famous Korean street food corn dogs coated with cheese and crispy potato bites",
    "imageUrl": "https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?w=500",
    "displayOrder": 2
  },
  {
    "cuisineSlug": "korean",
    "name": "Crispy Chicken (Dakganjeong)",
    "slug": "korean-crispy-chicken",
    "description": "Dakganjeong double-fried crispy chicken chunks tossed in Gochujang, BBQ, and soy garlic glaze",
    "imageUrl": "https://images.unsplash.com/photo-1562967914-608f82629710?w=500",
    "displayOrder": 3
  },
  {
    "cuisineSlug": "korean",
    "name": "Crispy Wings",
    "slug": "korean-crispy-wings",
    "description": "Double-fried wings tossed in signature Korean glazed sauces",
    "imageUrl": "https://images.unsplash.com/photo-1527477396000-e27163b481c2?w=500",
    "displayOrder": 4
  },
  {
    "cuisineSlug": "korean",
    "name": "Korean Street Noodles & Rice",
    "slug": "korean-street-noodles-rice",
    "description": "Udon noodles, Chow Mein, and authentic wok-tossed Kimchi fried rice",
    "imageUrl": "https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=500",
    "displayOrder": 5
  },
  {
    "cuisineSlug": "korean",
    "name": "Cup Bap Meals",
    "slug": "korean-cup-bap-meals",
    "description": "Complete customizable Korean rice/noodle cup meal with sides and kimchi",
    "imageUrl": "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500",
    "displayOrder": 6
  },
  {
    "cuisineSlug": "korean",
    "name": "Box Meals",
    "slug": "korean-box-meals",
    "description": "Combo meals served with Rice/Noodles/Chips & Drink",
    "imageUrl": "https://images.unsplash.com/photo-1569058242253-92a9c755a0ec?w=500",
    "displayOrder": 7
  },
  {
    "cuisineSlug": "korean",
    "name": "Fries & Sides",
    "slug": "fries-and-sides",
    "description": "Normal, cheesy & sweet potato fries, loaded fries, cheese bites, and coleslaw",
    "imageUrl": "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=500",
    "displayOrder": 8
  },
  {
    "cuisineSlug": "korean",
    "name": "Cakes & Ice Cream",
    "slug": "cakes-and-ice-cream",
    "description": "Cakes, churros, and Ben & Jerrys ice cream",
    "imageUrl": "https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=500",
    "displayOrder": 9
  },
  {
    "cuisineSlug": "korean",
    "name": "Soft Drinks",
    "slug": "soft-drinks",
    "description": "Chilled soft drink cans (330ml) and pure mineral water",
    "imageUrl": "https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=500",
    "displayOrder": 10
  },
  {
    "cuisineSlug": "korean",
    "name": "Spice Bags",
    "slug": "korean-spice-bags",
    "description": "Wok-tossed crispy chicken, prawns, chips, and salt & pepper spiced vegetables in a bag",
    "imageUrl": "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=500",
    "displayOrder": 11
  },
  {
    "cuisineSlug": "chinese",
    "name": "Classic Appetizers",
    "slug": "classic-appetizers",
    "description": "Crispy platters, aromatic duck, spring rolls, ribs, and salt & pepper specialties",
    "imageUrl": "https://images.unsplash.com/photo-1541696432-82c6da8ce7bf?w=500",
    "displayOrder": 1
  },
  {
    "cuisineSlug": "chinese",
    "name": "Soups",
    "slug": "chinese-soups",
    "description": "Won Ton, Hot & Sour, Chicken Noodle, and Sweetcorn soups",
    "imageUrl": "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=500",
    "displayOrder": 2
  },
  {
    "cuisineSlug": "chinese",
    "name": "Chinese Curries",
    "slug": "chinese-curries",
    "description": "Traditional Chinese curry simmered with onions, green peas, and meats",
    "imageUrl": "https://images.unsplash.com/photo-1455619452474-d2be8b1e70cd?w=500",
    "displayOrder": 3
  },
  {
    "cuisineSlug": "chinese",
    "name": "Stir Fried Dishes",
    "slug": "chinese-stir-fried-dishes",
    "description": "Black bean, Szechuan, Oyster, Kung Po, Chop Suey, Sweet & Sour, Lemon Chicken, and Egg Foo Yong",
    "imageUrl": "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=500",
    "displayOrder": 4
  },
  {
    "cuisineSlug": "chinese",
    "name": "Vegetables",
    "slug": "chinese-vegetables",
    "description": "Stir fried vegetables, crunchy beansprouts, mushrooms in oyster sauce, and mange tout",
    "imageUrl": "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=500",
    "displayOrder": 5
  },
  {
    "cuisineSlug": "chinese",
    "name": "Chow Mein & Noodles",
    "slug": "chinese-chow-mein-noodles",
    "description": "Egg chow mein noodles and Singapore spicy vermicelli rice noodles",
    "imageUrl": "https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=500",
    "displayOrder": 6
  },
  {
    "cuisineSlug": "chinese",
    "name": "Fried Rice",
    "slug": "chinese-fried-rice",
    "description": "House Special, Singapore, King Prawn, Egg fried, and Roast Duck wok fried rice",
    "imageUrl": "https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=500",
    "displayOrder": 7
  },
  {
    "cuisineSlug": "chinese",
    "name": "Special Set Dinners",
    "slug": "special-set-dinners",
    "description": "Complete multi-course set dinner banquets for 1, 2, or 3+ persons",
    "imageUrl": "https://images.unsplash.com/photo-1541696432-82c6da8ce7bf?w=500",
    "displayOrder": 8
  },
  {
    "cuisineSlug": "thai",
    "name": "Thai Soups",
    "slug": "thai-soups",
    "description": "Hot & sour lemongrass and galangal Tom Yum broths",
    "imageUrl": "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=500",
    "displayOrder": 1
  },
  {
    "cuisineSlug": "thai",
    "name": "Thai Curries",
    "slug": "thai-curries",
    "description": "Authentic Thai Green and Red curries simmered with coconut milk and bamboo shoots",
    "imageUrl": "https://images.unsplash.com/photo-1455619452474-d2be8b1e70cd?w=500",
    "displayOrder": 2
  },
  {
    "cuisineSlug": "thai",
    "name": "Thai Noodles",
    "slug": "thai-noodles",
    "description": "Pad Thai flat rice noodles with egg, tamarind lime, beansprouts, and crushed peanuts",
    "imageUrl": "https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=500",
    "displayOrder": 3
  },
  {
    "cuisineSlug": "malaysian",
    "name": "Malaysian Satay & Skewers",
    "slug": "malaysian-satay",
    "description": "Grilled chicken skewers and wok stir-fry dishes in aromatic peanut satay sauce",
    "imageUrl": "https://images.unsplash.com/photo-1541696432-82c6da8ce7bf?w=500",
    "displayOrder": 1
  },
  {
    "cuisineSlug": "malaysian",
    "name": "Malaysian Noodles",
    "slug": "malaysian-noodles",
    "description": "Spicy Malaysian wok-fried Mee Goreng yellow noodles",
    "imageUrl": "https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=500",
    "displayOrder": 2
  },
  {
    "cuisineSlug": "japanese",
    "name": "Japanese Appetizers",
    "slug": "japanese-appetizers",
    "description": "Crispy chicken & vegetable gyozas, prawn tempura with spicy mayo, and tiger prawn rolls",
    "imageUrl": "https://images.unsplash.com/photo-1541696432-82c6da8ce7bf?w=500",
    "displayOrder": 1
  },
  {
    "cuisineSlug": "japanese",
    "name": "Japanese Curries",
    "slug": "japanese-curries",
    "description": "Panko crumbed chicken katsu curry with homemade curry sauce and steamed rice",
    "imageUrl": "https://images.unsplash.com/photo-1455619452474-d2be8b1e70cd?w=500",
    "displayOrder": 2
  }
];

  const categoriesMap: Record<string, string> = {};
  for (const c of categoriesData) {
    const cuisineId = cuisinesMap[c.cuisineSlug];
    if (!cuisineId) {
      console.warn(`⚠️ Missing cuisine for category: ${c.name} (cuisine: ${c.cuisineSlug})`);
      continue;
    }
    const record = await prisma.category.create({
      data: {
        cuisineId,
        name: c.name,
        slug: c.slug,
        description: c.description,
        imageUrl: c.imageUrl,
        displayOrder: c.displayOrder,
        isActive: true,
      },
    });
    categoriesMap[c.slug] = record.id;
  }
  console.log(`✅ ${categoriesData.length} Categories created across all cuisines!`);

  // 5. Level 3: Seed ALL Menu Items
  const productsData = [
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-appetizers",
    "name": "Kimchi",
    "slug": "kimchi",
    "description": "Authentic Korean kimchi cabbage",
    "price": 4.95,
    "allergens": [
      "Soy"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-appetizers",
    "name": "Gim",
    "slug": "gim",
    "description": "Crisp made from seaweed",
    "price": 3.5,
    "allergens": [
      "Sesame"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-appetizers",
    "name": "Prawn Tempura",
    "slug": "prawn-tempura",
    "description": "4 long battered prawns with sauce",
    "price": 7.25,
    "allergens": [
      "Crustaceans",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-appetizers",
    "name": "Mandu (Veg)",
    "slug": "mandu-veg",
    "description": "Steamed soft mandu with vegetable filling",
    "price": 5.95,
    "allergens": [
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-appetizers",
    "name": "Mandu (Chicken)",
    "slug": "mandu-chicken",
    "description": "Steamed soft mandu with chicken filling",
    "price": 6.95,
    "allergens": [
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-appetizers",
    "name": "Mandu (Prawn)",
    "slug": "mandu-prawn",
    "description": "Steamed soft mandu with prawn filling",
    "price": 7.5,
    "allergens": [
      "Crustaceans",
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-appetizers",
    "name": "Korean Loaded Fries",
    "slug": "korean-loaded-fries",
    "description": "Fries with Korean sauce and chicken topped with melted cheese",
    "price": 5.95,
    "allergens": [
      "Dairy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-appetizers",
    "name": "Tteokbokki",
    "slug": "tteokbokki",
    "description": "Korean soft rice cakes in wok with in-house tteokbokki sauce",
    "price": 5.95,
    "allergens": [
      "Soy",
      "Sesame"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-appetizers",
    "name": "Boiled Rice (Korean)",
    "slug": "boiled-rice-korean",
    "description": "Steamed fluffy white rice",
    "price": 3.95,
    "allergens": []
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-corn-dogs",
    "name": "Cheese Dog",
    "slug": "cheese-dog",
    "description": "Mozzarella cheese on stick deep fried with batter",
    "price": 5.95,
    "allergens": [
      "Dairy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-corn-dogs",
    "name": "Cheese and Hot Dog",
    "slug": "cheese-and-hot-dog",
    "description": "Half cheese and half hot dog in batter",
    "price": 5.95,
    "allergens": [
      "Dairy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-corn-dogs",
    "name": "Hot Corn Dog",
    "slug": "hot-corn-dog",
    "description": "Full hot dog with crispy golden batter",
    "price": 5.95,
    "allergens": [
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-corn-dogs",
    "name": "Melted Cheese Dog",
    "slug": "melted-cheese-dog",
    "description": "Corn hot dog with batter topped with hot melted cheese",
    "price": 5.95,
    "allergens": [
      "Dairy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-corn-dogs",
    "name": "Potato Dog",
    "slug": "potato-dog",
    "description": "Corn dog coated with crispy potato bites",
    "price": 5.95,
    "allergens": [
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-corn-dogs",
    "name": "Potato Cheese Dog",
    "slug": "potato-cheese-dog",
    "description": "Cheese dog coated with crispy potato bites",
    "price": 5.95,
    "allergens": [
      "Dairy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-crispy-chicken",
    "name": "Korean Crispy Chicken",
    "slug": "korean-crispy-chicken",
    "description": "The Original Korean chicken with signature sauce, sesame seeds and side",
    "price": 7.95,
    "allergens": [
      "Gluten",
      "Soy",
      "Sesame"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-crispy-chicken",
    "name": "Crispy Chicken with Gochujang Sauce",
    "slug": "crispy-chicken-gochujang-sauce",
    "description": "Crispy chicken chunks with Gochujang sauce and side",
    "price": 7.95,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-crispy-chicken",
    "name": "BBQ Crispy Chicken",
    "slug": "bbq-crispy-chicken",
    "description": "Crispy chicken chunks with smoky BBQ sauce and side",
    "price": 7.95,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-crispy-chicken",
    "name": "Cheesy Jalapeno Chicken",
    "slug": "cheesy-jalapeno-chicken",
    "description": "Crispy chicken chunks with cheese sauce and jalapeno and side",
    "price": 7.95,
    "allergens": [
      "Dairy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-crispy-chicken",
    "name": "Sweet and Sour Crispy Chicken",
    "slug": "sweet-and-sour-crispy-chicken",
    "description": "Crispy chicken chunks with famous Hong Kong style sweet & sour sauce and side",
    "price": 7.95,
    "allergens": [
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-crispy-chicken",
    "name": "Garlic Soya Chicken",
    "slug": "garlic-soya-chicken",
    "description": "Crispy chicken chunks with sweet, savory and sticky soy garlic sauce and side",
    "price": 7.95,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-crispy-wings",
    "name": "Crispy Wings Original Korean Sauce",
    "slug": "crispy-wings-original-korean-sauce",
    "description": "Chicken wings in wok with our original Korean sauce",
    "price": 6.95,
    "allergens": [
      "Soy",
      "Gluten",
      "Sesame"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-crispy-wings",
    "name": "BBQ Wings Crispy",
    "slug": "bbq-wings-crispy",
    "description": "Smoky BBQ sauce with our chicken wings and sesame and spring onion garnish",
    "price": 6.95,
    "allergens": [
      "Soy",
      "Sesame",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-crispy-wings",
    "name": "Garlic Soya Wings",
    "slug": "garlic-soya-wings",
    "description": "Sweet, savory and sticky garlic sauce with our crispy chicken",
    "price": 6.95,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-crispy-wings",
    "name": "Hong Kong Sweet and Sour Wings",
    "slug": "hong-kong-sweet-and-sour-wings",
    "description": "Hong Kong style sweet and sour sauce chicken wings",
    "price": 7.5,
    "allergens": [
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-street-noodles-rice",
    "name": "Udon Noodles",
    "slug": "korean-udon-noodles",
    "description": "Wok soft noodles with veg",
    "price": 6.95,
    "allergens": [
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-street-noodles-rice",
    "name": "Street Chow Mein",
    "slug": "street-chow-mein",
    "description": "Chow mein noodle in wok with veg and secret sauce",
    "price": 7.5,
    "allergens": [
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-street-noodles-rice",
    "name": "Kimchi Fried Rice",
    "slug": "kimchi-fried-rice",
    "description": "Kimchi in wok with rice and egg, sweet and tangy taste with a Korean twist",
    "price": 5.95,
    "allergens": [
      "Soy",
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-street-noodles-rice",
    "name": "Kimchi Chicken Fried Rice",
    "slug": "kimchi-chicken-fried-rice",
    "description": "Kimchi fried rice wok tossed with chicken",
    "price": 7.95,
    "allergens": [
      "Soy",
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-street-noodles-rice",
    "name": "Kimchi Beef Fried Rice",
    "slug": "kimchi-beef-fried-rice",
    "description": "Kimchi fried rice wok tossed with tender beef",
    "price": 7.95,
    "allergens": [
      "Soy",
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-street-noodles-rice",
    "name": "Kimchi King Prawn Fried Rice",
    "slug": "kimchi-king-prawn-fried-rice",
    "description": "Kimchi fried rice wok tossed with king prawns",
    "price": 8.95,
    "allergens": [
      "Crustaceans",
      "Soy",
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-cup-bap-meals",
    "name": "Crispy Chicken Cup Bap",
    "slug": "crispy-chicken-cup-bap",
    "description": "Crispy chicken with Korean sauce and veg, rice or noodles and side choice",
    "price": 14.95,
    "allergens": [
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-cup-bap-meals",
    "name": "Garlic Chicken Cup Bap",
    "slug": "garlic-chicken-cup-bap",
    "description": "Garlic chicken with veg, rice or noodles and side choice",
    "price": 14.95,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-cup-bap-meals",
    "name": "Shredded Beef Cup Bap",
    "slug": "shredded-beef-cup-bap",
    "description": "Szechuan shredded beef with veg, rice or noodles and side choice",
    "price": 14.95,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-cup-bap-meals",
    "name": "Katsu Curry Chicken Cup Bap",
    "slug": "katsu-curry-chicken-cup-bap",
    "description": "Katsu curry chicken with veg, rice or noodles and side choice",
    "price": 14.95,
    "allergens": [
      "Gluten",
      "Mustard"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-cup-bap-meals",
    "name": "Black Bean Beef Cup Bap",
    "slug": "black-bean-beef-cup-bap",
    "description": "Famous black bean beef with veg, rice or noodles and side choice",
    "price": 14.95,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-cup-bap-meals",
    "name": "Prawn Kung Po Cup Bap",
    "slug": "prawn-kung-po-cup-bap",
    "description": "Battered prawns in Kung Po with rice or noodles and side choice",
    "price": 14.95,
    "allergens": [
      "Crustaceans",
      "Gluten",
      "Peanuts"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-box-meals",
    "name": "Korean Chicken Box Meal",
    "slug": "korean-chicken-box-meal",
    "description": "Served with Rice/Noodles/Chips & Drink",
    "price": 8.95,
    "allergens": [
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-box-meals",
    "name": "Garlic Chicken Box Meal",
    "slug": "garlic-chicken-box-meal",
    "description": "Served with Rice/Noodles/Chips & Drink",
    "price": 8.95,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-box-meals",
    "name": "Katsu Curry Box Meal",
    "slug": "katsu-curry-box-meal",
    "description": "Served with Rice/Noodles/Chips & Drink",
    "price": 8.95,
    "allergens": [
      "Gluten",
      "Mustard"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-box-meals",
    "name": "Beef Bulgogi Box Meal",
    "slug": "beef-bulgogi-box-meal",
    "description": "Served with Rice/Noodles/Chips & Drink",
    "price": 10.95,
    "allergens": [
      "Soy",
      "Sesame",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-box-meals",
    "name": "BBQ Chicken Box Meal",
    "slug": "bbq-chicken-box-meal",
    "description": "Served with Rice/Noodles/Chips & Drink",
    "price": 8.95,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-box-meals",
    "name": "Korean King Prawn Box Meal",
    "slug": "korean-king-prawn-box-meal",
    "description": "Served with Rice/Noodles/Chips & Drink",
    "price": 9.95,
    "allergens": [
      "Crustaceans",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-box-meals",
    "name": "Spicy King Prawn Box Meal",
    "slug": "spicy-king-prawn-box-meal",
    "description": "Served with Rice/Noodles/Chips & Drink",
    "price": 9.95,
    "allergens": [
      "Crustaceans",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "fries-and-sides",
    "name": "Normal Fries",
    "slug": "normal-fries",
    "description": "Golden crispy french fries",
    "price": 2.95,
    "allergens": []
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "fries-and-sides",
    "name": "Cheesy Fries",
    "slug": "cheesy-fries",
    "description": "Golden french fries with cheese topping",
    "price": 3.95,
    "allergens": [
      "Dairy"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "fries-and-sides",
    "name": "Sweet Potato Fries",
    "slug": "sweet-potato-fries",
    "description": "Crispy sweet potato fries",
    "price": 2.95,
    "allergens": []
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "fries-and-sides",
    "name": "Loaded Fries (Beef or Chicken)",
    "slug": "loaded-fries-beef-chicken",
    "description": "Beef or chicken loaded fries topped with melted cheese and garnish",
    "price": 5.95,
    "allergens": [
      "Dairy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "fries-and-sides",
    "name": "Coleslaw (200ml)",
    "slug": "coleslaw-200ml",
    "description": "House coleslaw side",
    "price": 2.95,
    "allergens": [
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "fries-and-sides",
    "name": "Cheese Bites",
    "slug": "cheese-bites",
    "description": "Fried cheese bites",
    "price": 4.95,
    "allergens": [
      "Dairy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "cakes-and-ice-cream",
    "name": "Chocolate Cake (Slice)",
    "slug": "chocolate-cake-slice",
    "description": "Slice of our rich chocolate cake",
    "price": 3.95,
    "allergens": [
      "Dairy",
      "Eggs",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "cakes-and-ice-cream",
    "name": "Strawberry Cheesecake (Slice)",
    "slug": "strawberry-cheesecake-slice",
    "description": "Slice of creamy strawberry cheesecake",
    "price": 3.95,
    "allergens": [
      "Dairy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "cakes-and-ice-cream",
    "name": "Orange Cake (Slice)",
    "slug": "orange-cake-slice",
    "description": "Slice of our sticky chocolate orange cake",
    "price": 3.95,
    "allergens": [
      "Dairy",
      "Eggs",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "cakes-and-ice-cream",
    "name": "Classic Churros",
    "slug": "classic-churros",
    "description": "Fried crispy churros with your choice of cinnamon sugar or sauce",
    "price": 5.95,
    "allergens": [
      "Gluten",
      "Dairy"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "cakes-and-ice-cream",
    "name": "Ben & Jerry's Cookie Dough (473ml)",
    "slug": "ben-jerrys-cookie-dough",
    "description": "Vanilla ice cream with chunks of chocolate chip cookie dough",
    "price": 7.5,
    "allergens": [
      "Dairy",
      "Gluten",
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "soft-drinks",
    "name": "Soft Drink Cans (330ml)",
    "slug": "soft-drink-cans-330ml",
    "description": "Coca Cola, Diet Coke, Coke Zero, Fanta, Dr Pepper, Rio",
    "price": 1.7,
    "allergens": []
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "soft-drinks",
    "name": "Bottled Water (330ml)",
    "slug": "bottled-water-330ml",
    "description": "Pure still mineral water",
    "price": 1.5,
    "allergens": []
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-spice-bags",
    "name": "Korean Sauce Chicken & Chips Bag",
    "slug": "korean-sauce-chicken-chips-bag",
    "description": "Our Korean sauce chicken mixed with chips and spiced veg",
    "price": 7.95,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-spice-bags",
    "name": "Salt & Pepper Chicken and Chips Mix Bag",
    "slug": "salt-pepper-chicken-chips-mix-bag",
    "description": "(Hot) Fried crispy chicken in wok with chips, salt, pepper and veg with spice",
    "price": 8.95,
    "allergens": [
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-spice-bags",
    "name": "Szechuan Shredded Chicken and Chips Mix Bag",
    "slug": "szechuan-shredded-chicken-chips-mix-bag",
    "description": "Crispy chilli chicken and chips in wok with veg, served in a bag",
    "price": 8.95,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-spice-bags",
    "name": "Smokey Chicken and Chips Bag",
    "slug": "smokey-chicken-chips-bag",
    "description": "Smoky crispy chicken and chips with veg all in one bag",
    "price": 8.95,
    "allergens": [
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-spice-bags",
    "name": "Salt & Pepper King Prawn and Chips Mix Bag",
    "slug": "salt-pepper-king-prawn-chips-mix-bag",
    "description": "(Hot) King prawns and chips in wok with salt, pepper and veg with spice",
    "price": 10.95,
    "allergens": [
      "Crustaceans",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "korean",
    "categorySlug": "korean-spice-bags",
    "name": "Szechuan Shredded Beef Bag",
    "slug": "szechuan-shredded-beef-chips-mix-bag",
    "description": "Crispy chilli beef and chips with veg all in one bag",
    "price": 9.95,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "classic-appetizers",
    "name": "Mixed Platters (Mini 2)",
    "slug": "mixed-platters-mini-2",
    "description": "Sesame prawn on toast, seaweed, vegetable spring rolls and spare ribs",
    "price": 12.6,
    "allergens": [
      "Sesame",
      "Crustaceans",
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "classic-appetizers",
    "name": "Crispy Seaweed",
    "slug": "crispy-seaweed-classic",
    "description": "Crispy seaweed topped with grated fish powder",
    "price": 5.1,
    "allergens": [
      "Fish"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "classic-appetizers",
    "name": "Sesame Prawn on Toast (6pcs)",
    "slug": "sesame-prawn-on-toast-6pcs",
    "description": "Minced prawn paste spread on toast topped with white sesame seeds",
    "price": 6.95,
    "allergens": [
      "Sesame",
      "Crustaceans",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "classic-appetizers",
    "name": "Vegetarian Spring Rolls (10pcs)",
    "slug": "vegetarian-spring-rolls-10pcs",
    "description": "Crispy mini spring rolls filled with seasoned shredded vegetables",
    "price": 4.5,
    "allergens": [
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "classic-appetizers",
    "name": "Crispy Spring Roll (2pcs)",
    "slug": "crispy-spring-roll-2pcs",
    "description": "Large crispy spring rolls stuffed with pork and vegetables",
    "price": 3.95,
    "allergens": [
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "classic-appetizers",
    "name": "Crispy Smoked Chicken",
    "slug": "crispy-smoked-chicken",
    "description": "Shredded crispy chicken tossed with smoked chili and garlic",
    "price": 6.95,
    "allergens": [
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "classic-appetizers",
    "name": "Lamb Ribs (BBQ / Capital Fruity / Honey / Curry / Black Bean)",
    "slug": "lamb-ribs-flavors",
    "description": "Tender lamb ribs in your choice of sauce",
    "price": 8.5,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "classic-appetizers",
    "name": "Salt & Pepper Chicken",
    "slug": "salt-pepper-chicken",
    "description": "Crispy fried chicken tossed with salt, pepper, garlic and chilies",
    "price": 6.95,
    "allergens": [
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "classic-appetizers",
    "name": "Salt & Pepper Squid",
    "slug": "salt-pepper-squid",
    "description": "Crispy tender squid tossed with salt and pepper spice mix",
    "price": 7.5,
    "allergens": [
      "Molluscs",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "classic-appetizers",
    "name": "Salt & Pepper King Prawns",
    "slug": "salt-pepper-king-prawns",
    "description": "Jumbo king prawns fried with salt, pepper, and fresh chili",
    "price": 7.95,
    "allergens": [
      "Crustaceans",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "classic-appetizers",
    "name": "Salt & Pepper Lamb Ribs",
    "slug": "salt-pepper-lamb-ribs",
    "description": "Crispy lamb ribs tossed with salt and pepper spice mix",
    "price": 8.95,
    "allergens": [
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "classic-appetizers",
    "name": "Salt & Pepper Chicken Wings",
    "slug": "salt-pepper-chicken-wings",
    "description": "Double fried chicken wings tossed with garlic, salt and pepper",
    "price": 6.95,
    "allergens": [
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "classic-appetizers",
    "name": "Salt & Pepper Chips",
    "slug": "salt-pepper-chips",
    "description": "Crispy french fries tossed in wok with salt and pepper spices",
    "price": 4.95,
    "allergens": []
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "classic-appetizers",
    "name": "Chicken Wings (BBQ / Capital Fruity / Honey / Curry)",
    "slug": "chicken-wings-flavors",
    "description": "Crispy chicken wings tossed in your choice of sauce",
    "price": 6.95,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "classic-appetizers",
    "name": "Crispy Aromatic Duck (Quarter)",
    "slug": "crispy-aromatic-duck-quarter",
    "description": "Served with pancakes, cucumbers, spring onions, hoi sin sauce",
    "price": 12.5,
    "allergens": [
      "Gluten",
      "Soy",
      "Sesame"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "classic-appetizers",
    "name": "Crispy Aromatic Duck (Half)",
    "slug": "crispy-aromatic-duck-half",
    "description": "Served with pancakes, cucumbers, spring onions, hoi sin sauce",
    "price": 22.5,
    "allergens": [
      "Gluten",
      "Soy",
      "Sesame"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-soups",
    "name": "Won Ton Soup",
    "slug": "won-ton-soup",
    "description": "Pork and prawn won ton dumplings in clear chicken stock broth",
    "price": 4,
    "allergens": [
      "Crustaceans",
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-soups",
    "name": "Hot & Sour Soup",
    "slug": "hot-sour-soup",
    "description": "Spicy pepper broth with shredded bamboo, wood ear fungus, and tofu",
    "price": 4,
    "allergens": [
      "Soy",
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-soups",
    "name": "Chicken Mushroom Soup",
    "slug": "chicken-mushroom-soup",
    "description": "Clear chicken broth with fresh sliced mushrooms",
    "price": 3.6,
    "allergens": []
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-soups",
    "name": "Chicken Noodle Soup",
    "slug": "chicken-noodle-soup",
    "description": "Soft noodles with chicken in rich savory broth",
    "price": 3.6,
    "allergens": [
      "Gluten",
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-soups",
    "name": "Chicken & Sweetcorn Soup",
    "slug": "chicken-sweetcorn-soup",
    "description": "Creamy sweetcorn broth with shredded chicken breast",
    "price": 3.6,
    "allergens": [
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-soups",
    "name": "Crab Meat & Sweetcorn Soup",
    "slug": "crab-meat-sweetcorn-soup",
    "description": "Real crab meat with sweetcorn in velvety soup broth",
    "price": 3.8,
    "allergens": [
      "Crustaceans",
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-curries",
    "name": "Chinese Curry (Chicken)",
    "slug": "chinese-curry-chicken",
    "description": "Traditional aromatic curry cooked with onions, peas and chicken",
    "price": 6.8,
    "allergens": [
      "Mustard",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-curries",
    "name": "Chinese Curry (King Prawn)",
    "slug": "chinese-curry-king-prawn",
    "description": "Traditional curry with jumbo king prawns",
    "price": 7.95,
    "allergens": [
      "Crustaceans",
      "Mustard",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-curries",
    "name": "Chinese Curry (Beef)",
    "slug": "chinese-curry-beef",
    "description": "Traditional curry cooked with tender sliced beef",
    "price": 6.95,
    "allergens": [
      "Mustard",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-curries",
    "name": "Chinese Curry (Mixed Veg)",
    "slug": "chinese-curry-mixed-veg",
    "description": "Traditional curry cooked with fresh mixed vegetables",
    "price": 6.2,
    "allergens": [
      "Mustard",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-curries",
    "name": "Chinese Curry (Special)",
    "slug": "chinese-curry-special",
    "description": "Traditional curry with king prawns, chicken, and beef",
    "price": 8.4,
    "allergens": [
      "Crustaceans",
      "Mustard",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Oyster Sauce (Chicken)",
    "slug": "oyster-sauce-chicken",
    "description": "Chicken wok fried with onions and bamboo in oyster sauce",
    "price": 6.95,
    "allergens": [
      "Molluscs",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Oyster Sauce (King Prawn)",
    "slug": "oyster-sauce-king-prawn",
    "description": "King prawns wok fried in savory oyster sauce",
    "price": 7.95,
    "allergens": [
      "Crustaceans",
      "Molluscs",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Oyster Sauce (Beef)",
    "slug": "oyster-sauce-beef",
    "description": "Sliced beef wok fried in rich oyster sauce",
    "price": 6.95,
    "allergens": [
      "Molluscs",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Oyster Sauce (Roast Duck)",
    "slug": "oyster-sauce-roast-duck",
    "description": "Sliced roast duck in rich oyster sauce reduction",
    "price": 7.95,
    "allergens": [
      "Molluscs",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Yellow Bean Sauce with Cashew Nuts (Chicken)",
    "slug": "yellow-bean-sauce-cashew-chicken",
    "description": "Chicken stir fried in yellow bean paste with roasted cashew nuts",
    "price": 7.2,
    "allergens": [
      "Nuts",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Yellow Bean Sauce with Cashew Nuts (King Prawn)",
    "slug": "yellow-bean-sauce-cashew-king-prawn",
    "description": "King prawns stir fried in yellow bean paste with cashew nuts",
    "price": 8.2,
    "allergens": [
      "Crustaceans",
      "Nuts",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Mixed Vegetables Stir Fried (Chicken)",
    "slug": "mixed-vegetables-stir-chicken",
    "description": "Chicken stir fried with fresh mixed vegetables in light garlic sauce",
    "price": 6.95,
    "allergens": [
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Mixed Vegetables Stir Fried (King Prawn)",
    "slug": "mixed-vegetables-stir-king-prawn",
    "description": "King prawns stir fried with fresh mixed vegetables",
    "price": 7.95,
    "allergens": [
      "Crustaceans",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Chop Suey (Chicken)",
    "slug": "chop-suey-chicken",
    "description": "Chicken cooked with crunchy beansprouts and fresh vegetables",
    "price": 6.8,
    "allergens": [
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Chop Suey (Shrimp)",
    "slug": "chop-suey-shrimp",
    "description": "Shrimps cooked with beansprouts and fresh vegetables",
    "price": 6.95,
    "allergens": [
      "Crustaceans",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Chop Suey (Beef)",
    "slug": "chop-suey-beef",
    "description": "Beef slices cooked with beansprouts and vegetables",
    "price": 7.5,
    "allergens": [
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Chop Suey (King Prawn)",
    "slug": "chop-suey-king-prawn",
    "description": "King prawns cooked with beansprouts and fresh vegetables",
    "price": 7.95,
    "allergens": [
      "Crustaceans",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Chop Suey (Special)",
    "slug": "chop-suey-special",
    "description": "King prawn, beef, chicken with beansprouts",
    "price": 8.4,
    "allergens": [
      "Crustaceans",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Sweet and Sour Chicken Balls (10pcs)",
    "slug": "sweet-and-sour-chicken-balls-10pcs",
    "description": "Crispy battered chicken spheres served with sweet & sour dip",
    "price": 6.95,
    "allergens": [
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Chicken Balls with Curry Sauce (10pcs)",
    "slug": "chicken-balls-with-curry-sauce-10pcs",
    "description": "Crispy battered chicken spheres served with curry dip",
    "price": 6.95,
    "allergens": [
      "Gluten",
      "Mustard"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Sweet & Sour Hong Kong Style (Chicken)",
    "slug": "sweet-sour-hong-kong-chicken",
    "description": "Crispy chicken breast with peppers, pineapple & sweet & sour sauce",
    "price": 6.95,
    "allergens": [
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Sweet & Sour Hong Kong Style (King Prawn)",
    "slug": "sweet-sour-hong-kong-king-prawn",
    "description": "Battered king prawns with pineapple & sweet & sour sauce",
    "price": 7.95,
    "allergens": [
      "Crustaceans",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Sweet & Sour Hong Kong Style (Mixed Veg)",
    "slug": "sweet-sour-hong-kong-mixed-veg",
    "description": "Fried mixed vegetables in Hong Kong sweet & sour sauce",
    "price": 6.2,
    "allergens": []
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Black Bean Sauce (Chicken)",
    "slug": "black-bean-sauce-chicken",
    "description": "Chicken stir fried with green peppers in black bean sauce",
    "price": 6.8,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Black Bean Sauce (King Prawn)",
    "slug": "black-bean-sauce-king-prawn",
    "description": "King prawns stir fried with peppers in black bean sauce",
    "price": 7.95,
    "allergens": [
      "Crustaceans",
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Black Bean Sauce (Beef)",
    "slug": "black-bean-sauce-beef",
    "description": "Tender beef stir fried with peppers in black bean sauce",
    "price": 7.5,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Black Bean Sauce (Roast Duck)",
    "slug": "black-bean-sauce-roast-duck",
    "description": "Roast duck stir fried in savory black bean sauce",
    "price": 7.8,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Black Bean Sauce (Mixed Veg)",
    "slug": "black-bean-sauce-mixed-veg",
    "description": "Fresh vegetables stir fried in black bean sauce",
    "price": 5.95,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Black Bean Sauce (Mushroom)",
    "slug": "black-bean-sauce-mushroom",
    "description": "Sliced mushrooms stir fried in black bean sauce",
    "price": 5.95,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Kung Po Sauce (Chicken)",
    "slug": "kung-po-sauce-chicken",
    "description": "Chili chicken cooked with water chestnuts and sweet spicy Kung Po sauce",
    "price": 7.95,
    "allergens": [
      "Nuts",
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Kung Po Sauce (King Prawn)",
    "slug": "kung-po-sauce-king-prawn",
    "description": "Battered king prawns in sweet spicy Kung Po sauce",
    "price": 7.95,
    "allergens": [
      "Crustaceans",
      "Nuts",
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Szechuan Sauce (Chicken)",
    "slug": "szechuan-sauce-chicken",
    "description": "Chicken stir fried in hot spicy Szechuan peppercorn sauce",
    "price": 6.95,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Szechuan Sauce (Beef)",
    "slug": "szechuan-sauce-beef",
    "description": "Beef strips stir fried in hot Szechuan sauce",
    "price": 7.5,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Szechuan Sauce (King Prawn)",
    "slug": "szechuan-sauce-king-prawn",
    "description": "King prawns stir fried in hot Szechuan sauce",
    "price": 7.95,
    "allergens": [
      "Crustaceans",
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Ginger & Spring Onions in Oyster Sauce (Chicken)",
    "slug": "ginger-spring-onions-chicken",
    "description": "Chicken wok tossed with fresh ginger roots and spring onions",
    "price": 6.95,
    "allergens": [
      "Molluscs",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Ginger & Spring Onions in Oyster Sauce (Beef)",
    "slug": "ginger-spring-onions-beef",
    "description": "Beef slices wok tossed with ginger and spring onions",
    "price": 7.5,
    "allergens": [
      "Molluscs",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Ginger & Spring Onions in Oyster Sauce (Roast Duck)",
    "slug": "ginger-spring-onions-roast-duck",
    "description": "Roast duck wok tossed with ginger and spring onions",
    "price": 7.8,
    "allergens": [
      "Molluscs",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Ginger & Spring Onions in Oyster Sauce (King Prawn)",
    "slug": "ginger-spring-onions-king-prawn",
    "description": "King prawns wok tossed with fresh ginger and spring onions",
    "price": 7.95,
    "allergens": [
      "Crustaceans",
      "Molluscs",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Chinese Style Roast Duck in Barbecue Sauce",
    "slug": "chinese-style-roast-duck-bbq",
    "description": "Roast duck slices served in savory barbecue sauce",
    "price": 7.8,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Lemon Chicken",
    "slug": "lemon-chicken",
    "description": "Crispy chicken breast with tangy citrus lemon sauce",
    "price": 6.95,
    "allergens": [
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Crispy Chilli Beef",
    "slug": "crispy-chilli-beef",
    "description": "Crispy shredded beef tossed with tangy chili glaze",
    "price": 7.5,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Crispy Chilli Chicken",
    "slug": "crispy-chilli-chicken",
    "description": "Crispy shredded chicken tossed with sweet chili glaze",
    "price": 7.3,
    "allergens": [
      "Soy",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Egg Foo Yong (Special)",
    "slug": "egg-foo-yong-special",
    "description": "Chinese omelette with king prawn, chicken and beef",
    "price": 7.95,
    "allergens": [
      "Eggs",
      "Crustaceans"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Egg Foo Yong (Chicken)",
    "slug": "egg-foo-yong-chicken",
    "description": "Chinese omelette cooked with chicken breast strips",
    "price": 6.95,
    "allergens": [
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Egg Foo Yong (Shrimp)",
    "slug": "egg-foo-yong-shrimp",
    "description": "Chinese omelette cooked with juicy shrimps",
    "price": 6.95,
    "allergens": [
      "Eggs",
      "Crustaceans"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Egg Foo Yong (King Prawn)",
    "slug": "egg-foo-yong-king-prawn",
    "description": "Chinese omelette cooked with king prawns",
    "price": 7.95,
    "allergens": [
      "Eggs",
      "Crustaceans"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-stir-fried-dishes",
    "name": "Egg Foo Yong (Mushroom)",
    "slug": "egg-foo-yong-mushroom",
    "description": "Chinese omelette cooked with sliced mushrooms",
    "price": 5.95,
    "allergens": [
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-vegetables",
    "name": "Fried Mixed Vegetables",
    "slug": "fried-mixed-vegetables",
    "description": "Fresh mixed vegetables wok fried in light garlic seasoning",
    "price": 5.6,
    "allergens": []
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-vegetables",
    "name": "Fried Beansprouts",
    "slug": "fried-beansprouts",
    "description": "Crunchy beansprouts wok fried with spring onions",
    "price": 4.9,
    "allergens": [
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-vegetables",
    "name": "Fried Mushrooms in Oyster Sauce",
    "slug": "fried-mushrooms-oyster-sauce",
    "description": "Button mushrooms wok fried in oyster sauce",
    "price": 5.6,
    "allergens": [
      "Molluscs",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-vegetables",
    "name": "Fried Bamboo Shoots & Water Chestnut in Garlic Sauce",
    "slug": "fried-bamboo-shoots-chestnut-garlic",
    "description": "Crunchy bamboo shoots and chestnuts in garlic sauce",
    "price": 5.6,
    "allergens": []
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-vegetables",
    "name": "Fried Mange Tout in Garlic Sauce",
    "slug": "fried-mange-tout-garlic",
    "description": "Fresh mange tout wok fried with minced garlic",
    "price": 5.8,
    "allergens": []
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-chow-mein-noodles",
    "name": "Beansprouts Chow Mein",
    "slug": "beansprouts-chow-mein",
    "description": "Soft noodles wok fried with crunchy beansprouts and dark soy",
    "price": 5.5,
    "allergens": [
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-chow-mein-noodles",
    "name": "Plain Chow Mein",
    "slug": "plain-chow-mein",
    "description": "Plain wok fried noodles in soy reduction",
    "price": 5.5,
    "allergens": [
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-chow-mein-noodles",
    "name": "Mushroom Chow Mein",
    "slug": "mushroom-chow-mein",
    "description": "Wok fried noodles tossed with sliced mushrooms",
    "price": 5.5,
    "allergens": [
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-chow-mein-noodles",
    "name": "Mixed Vegetables Chow Mein",
    "slug": "mixed-vegetables-chow-mein",
    "description": "Wok fried noodles tossed with fresh mixed vegetables",
    "price": 6.4,
    "allergens": [
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-chow-mein-noodles",
    "name": "Beef Chow Mein",
    "slug": "beef-chow-mein",
    "description": "Wok fried egg noodles with tender beef slices",
    "price": 6.95,
    "allergens": [
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-chow-mein-noodles",
    "name": "Chicken Chow Mein",
    "slug": "chicken-chow-mein",
    "description": "Wok fried egg noodles with chicken breast strips",
    "price": 6.95,
    "allergens": [
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-chow-mein-noodles",
    "name": "Special Chow Mein",
    "slug": "special-chow-mein",
    "description": "King prawn, beef, chicken with wok fried noodles",
    "price": 7.5,
    "allergens": [
      "Crustaceans",
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-chow-mein-noodles",
    "name": "Singapore Rice Noodles",
    "slug": "singapore-rice-noodles",
    "description": "Fine vermicelli rice noodles wok tossed with curry spices, egg, chicken, and prawns",
    "price": 7.5,
    "allergens": [
      "Crustaceans",
      "Eggs",
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-chow-mein-noodles",
    "name": "King Prawn Chow Mein",
    "slug": "king-prawn-chow-mein",
    "description": "Wok fried noodles with plump king prawns",
    "price": 7.95,
    "allergens": [
      "Crustaceans",
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-chow-mein-noodles",
    "name": "Roast Duck Chow Mein",
    "slug": "roast-duck-chow-mein",
    "description": "Wok fried noodles topped with roasted aromatic duck slices",
    "price": 7.95,
    "allergens": [
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-chow-mein-noodles",
    "name": "House Special Chow Mein",
    "slug": "house-special-chow-mein",
    "description": "King prawn, beef, chicken & veg in rich savory gravy over noodles",
    "price": 8.95,
    "allergens": [
      "Crustaceans",
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-fried-rice",
    "name": "House Special Fried Rice",
    "slug": "house-special-fried-rice",
    "description": "King prawns, chicken, beef and vegetables cooked in rich sauce over rice",
    "price": 8.2,
    "allergens": [
      "Crustaceans",
      "Soy",
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-fried-rice",
    "name": "Special Fried Rice",
    "slug": "special-fried-rice",
    "description": "Chicken, prawn and beef wok fried with rice and egg",
    "price": 6.2,
    "allergens": [
      "Crustaceans",
      "Soy",
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-fried-rice",
    "name": "Singapore Fried Rice",
    "slug": "singapore-fried-rice",
    "description": "Spicy wok fried rice seasoned with curry spices and meats",
    "price": 6.5,
    "allergens": [
      "Crustaceans",
      "Soy",
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-fried-rice",
    "name": "King Prawn Fried Rice",
    "slug": "king-prawn-fried-rice",
    "description": "Wok fried rice with juicy king prawns and egg",
    "price": 6.5,
    "allergens": [
      "Crustaceans",
      "Soy",
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-fried-rice",
    "name": "Beef Fried Rice",
    "slug": "beef-fried-rice",
    "description": "Wok fried rice with tender sliced beef and egg",
    "price": 6.2,
    "allergens": [
      "Soy",
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-fried-rice",
    "name": "Chicken Fried Rice",
    "slug": "chicken-fried-rice",
    "description": "Wok fried rice with tender chicken breast pieces and egg",
    "price": 6.2,
    "allergens": [
      "Soy",
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-fried-rice",
    "name": "Shrimp Fried Rice",
    "slug": "shrimp-fried-rice",
    "description": "Wok fried rice with shrimps and egg",
    "price": 6.5,
    "allergens": [
      "Crustaceans",
      "Soy",
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-fried-rice",
    "name": "Roast Duck Fried Rice",
    "slug": "roast-duck-fried-rice",
    "description": "Wok fried rice with aromatic roast duck slices",
    "price": 6.8,
    "allergens": [
      "Soy",
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-fried-rice",
    "name": "Mushroom Fried Rice",
    "slug": "mushroom-fried-rice",
    "description": "Wok fried rice with sliced button mushrooms and egg",
    "price": 5.4,
    "allergens": [
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-fried-rice",
    "name": "Egg Fried Rice",
    "slug": "egg-fried-rice",
    "description": "Jasmine rice wok fried with egg and light soy",
    "price": 4.2,
    "allergens": [
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-fried-rice",
    "name": "Boiled Rice (Chinese)",
    "slug": "boiled-rice-chinese",
    "description": "Steamed fluffy white jasmine rice",
    "price": 3.8,
    "allergens": []
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "chinese-fried-rice",
    "name": "Mixed Vegetables Fried Rice",
    "slug": "mixed-vegetables-fried-rice",
    "description": "Wok fried rice with fresh mixed vegetables and egg",
    "price": 5.5,
    "allergens": [
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "special-set-dinners",
    "name": "Special Set Dinner A (For 1 Person)",
    "slug": "special-set-dinner-a",
    "description": "Sweet and Sour Chicken Balls (6pcs), Beef Chop Suey, Special Fried Rice",
    "price": 14.95,
    "allergens": [
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "special-set-dinners",
    "name": "Special Set Dinner B (For 2 or More Persons)",
    "slug": "special-set-dinner-b",
    "description": "Mixed Platters, Sweet & Sour Chicken Hong Kong Style, Beef in Black Bean Sauce, Hot Fried Mixed Vegetables, Special Fried Rice",
    "price": 35,
    "allergens": [
      "Gluten",
      "Soy",
      "Sesame"
    ]
  },
  {
    "cuisineSlug": "chinese",
    "categorySlug": "special-set-dinners",
    "name": "Special Set Dinner C (For 2 or More Persons)",
    "slug": "special-set-dinner-c",
    "description": "Mixed Platters, Crispy Aromatic Duck, Chicken with Cashew Nut in Yellow Bean Sauce, Crispy Chilli Beef, King Prawn with Ginger & Spring Onion, Chicken Chow Mein, Special Fried Rice",
    "price": 47,
    "allergens": [
      "Gluten",
      "Soy",
      "Sesame",
      "Crustaceans"
    ]
  },
  {
    "cuisineSlug": "thai",
    "categorySlug": "thai-soups",
    "name": "Tom Yum Chicken Soup",
    "slug": "tom-yum-chicken-soup",
    "description": "Spicy lemongrass broth with galangal, kaffir lime and chicken",
    "price": 4,
    "allergens": [
      "Fish"
    ]
  },
  {
    "cuisineSlug": "thai",
    "categorySlug": "thai-soups",
    "name": "Tom Yum King Prawn Soup",
    "slug": "tom-yum-king-prawn-soup",
    "description": "Spicy lemongrass broth with king prawns",
    "price": 4.6,
    "allergens": [
      "Crustaceans",
      "Fish"
    ]
  },
  {
    "cuisineSlug": "thai",
    "categorySlug": "thai-curries",
    "name": "Thai Green Curry (Chicken)",
    "slug": "thai-green-curry-chicken",
    "description": "Bamboo shoots gently simmered with green chilli paste and coconut milk with chicken",
    "price": 6.95,
    "allergens": [
      "Fish"
    ]
  },
  {
    "cuisineSlug": "thai",
    "categorySlug": "thai-curries",
    "name": "Thai Green Curry (King Prawns)",
    "slug": "thai-green-curry-king-prawns",
    "description": "Bamboo shoots gently simmered with green chilli paste and coconut milk with king prawns",
    "price": 7.95,
    "allergens": [
      "Crustaceans",
      "Fish"
    ]
  },
  {
    "cuisineSlug": "thai",
    "categorySlug": "thai-curries",
    "name": "Thai Green Curry (Beef)",
    "slug": "thai-green-curry-beef",
    "description": "Bamboo shoots gently simmered with green chilli paste and coconut milk with beef",
    "price": 6.95,
    "allergens": [
      "Fish"
    ]
  },
  {
    "cuisineSlug": "thai",
    "categorySlug": "thai-curries",
    "name": "Thai Green Curry (Mixed Vegetables)",
    "slug": "thai-green-curry-mixed-vegetables",
    "description": "Bamboo shoots gently simmered with green chilli paste and coconut milk with mixed vegetables",
    "price": 6.2,
    "allergens": []
  },
  {
    "cuisineSlug": "thai",
    "categorySlug": "thai-curries",
    "name": "Thai Green Curry (Special)",
    "slug": "thai-green-curry-special",
    "description": "King prawn, beef and chicken gently simmered with green chilli paste and coconut milk",
    "price": 8.4,
    "allergens": [
      "Crustaceans",
      "Fish"
    ]
  },
  {
    "cuisineSlug": "thai",
    "categorySlug": "thai-curries",
    "name": "Thai Red Curry (Chicken)",
    "slug": "thai-red-curry-chicken",
    "description": "Bamboo shoots gently simmered with a red chilli paste and coconut milk with chicken",
    "price": 7.5,
    "allergens": [
      "Fish"
    ]
  },
  {
    "cuisineSlug": "thai",
    "categorySlug": "thai-curries",
    "name": "Thai Red Curry (King Prawns)",
    "slug": "thai-red-curry-king-prawns",
    "description": "Bamboo shoots gently simmered with a red chilli paste and coconut milk with king prawns",
    "price": 8.5,
    "allergens": [
      "Crustaceans",
      "Fish"
    ]
  },
  {
    "cuisineSlug": "thai",
    "categorySlug": "thai-curries",
    "name": "Thai Red Curry (Beef)",
    "slug": "thai-red-curry-beef",
    "description": "Bamboo shoots gently simmered with a red chilli paste and coconut milk with beef",
    "price": 7.5,
    "allergens": [
      "Fish"
    ]
  },
  {
    "cuisineSlug": "thai",
    "categorySlug": "thai-curries",
    "name": "Thai Red Curry (Mixed Vegetables)",
    "slug": "thai-red-curry-mixed-vegetables",
    "description": "Bamboo shoots gently simmered with a red chilli paste and coconut milk with mixed vegetables",
    "price": 6.2,
    "allergens": []
  },
  {
    "cuisineSlug": "thai",
    "categorySlug": "thai-curries",
    "name": "Thai Red Curry (Roast Duck)",
    "slug": "thai-red-curry-roast-duck",
    "description": "Bamboo shoots gently simmered with a red chilli paste and coconut milk with roast duck",
    "price": 7.8,
    "allergens": [
      "Fish"
    ]
  },
  {
    "cuisineSlug": "thai",
    "categorySlug": "thai-curries",
    "name": "Special Thai Red Curry",
    "slug": "special-thai-red-curry",
    "description": "King prawn, beef and chicken gently simmered with a red chilli paste and coconut milk",
    "price": 8.95,
    "allergens": [
      "Crustaceans",
      "Fish"
    ]
  },
  {
    "cuisineSlug": "thai",
    "categorySlug": "thai-noodles",
    "name": "Pad Thai (Chicken)",
    "slug": "pad-thai-chicken",
    "description": "Flat rice noodles tossed with egg, beansprouts, tamarind lime & spring onions with chicken",
    "price": 8.95,
    "allergens": [
      "Peanuts",
      "Eggs",
      "Fish"
    ]
  },
  {
    "cuisineSlug": "thai",
    "categorySlug": "thai-noodles",
    "name": "Pad Thai (Beef)",
    "slug": "pad-thai-beef",
    "description": "Flat rice noodles tossed with egg, beansprouts, tamarind lime & spring onions with beef",
    "price": 8.95,
    "allergens": [
      "Peanuts",
      "Eggs",
      "Fish"
    ]
  },
  {
    "cuisineSlug": "thai",
    "categorySlug": "thai-noodles",
    "name": "Pad Thai (Mixed Vegetable)",
    "slug": "pad-thai-mixed-vegetable",
    "description": "Flat rice noodles tossed with egg, beansprouts, tamarind lime & spring onions with vegetables",
    "price": 8.95,
    "allergens": [
      "Peanuts",
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "thai",
    "categorySlug": "thai-noodles",
    "name": "Pad Thai (King Prawns)",
    "slug": "pad-thai-king-prawns",
    "description": "Flat rice noodles tossed with egg, beansprouts, tamarind lime & spring onions with king prawns",
    "price": 8.95,
    "allergens": [
      "Crustaceans",
      "Peanuts",
      "Eggs",
      "Fish"
    ]
  },
  {
    "cuisineSlug": "malaysian",
    "categorySlug": "malaysian-satay",
    "name": "Malaysian Satay Chicken (4 skewers)",
    "slug": "malaysian-satay-chicken-4-skewers",
    "description": "Grilled chicken skewers served with rich aromatic peanut satay dip",
    "price": 7.95,
    "allergens": [
      "Peanuts",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "malaysian",
    "categorySlug": "malaysian-satay",
    "name": "Satay Sauce (Chicken)",
    "slug": "satay-sauce-chicken-stir",
    "description": "Wok fried chicken with green peppers, onions and pineapple in satay sauce",
    "price": 6.8,
    "allergens": [
      "Peanuts",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "malaysian",
    "categorySlug": "malaysian-satay",
    "name": "Satay Sauce (King Prawn)",
    "slug": "satay-sauce-king-prawn-stir",
    "description": "King prawns in rich peanut satay sauce with green peppers and pineapple",
    "price": 7.7,
    "allergens": [
      "Crustaceans",
      "Peanuts",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "malaysian",
    "categorySlug": "malaysian-satay",
    "name": "Satay Sauce (Beef)",
    "slug": "satay-sauce-beef-stir",
    "description": "Sliced beef in rich peanut satay sauce with peppers and pineapple",
    "price": 7.5,
    "allergens": [
      "Peanuts",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "malaysian",
    "categorySlug": "malaysian-noodles",
    "name": "Mee Goreng (Chicken)",
    "slug": "mee-goreng-chicken",
    "description": "Malaysian spicy fried noodles with chicken",
    "price": 8.5,
    "allergens": [
      "Gluten",
      "Soy",
      "Peanuts"
    ]
  },
  {
    "cuisineSlug": "malaysian",
    "categorySlug": "malaysian-noodles",
    "name": "Mee Goreng (Beef)",
    "slug": "mee-goreng-beef",
    "description": "Malaysian spicy fried noodles with beef",
    "price": 8.5,
    "allergens": [
      "Gluten",
      "Soy",
      "Peanuts"
    ]
  },
  {
    "cuisineSlug": "malaysian",
    "categorySlug": "malaysian-noodles",
    "name": "Mee Goreng (King Prawn)",
    "slug": "mee-goreng-king-prawn",
    "description": "Malaysian spicy fried noodles with king prawns",
    "price": 8.95,
    "allergens": [
      "Crustaceans",
      "Gluten",
      "Soy",
      "Peanuts"
    ]
  },
  {
    "cuisineSlug": "japanese",
    "categorySlug": "japanese-appetizers",
    "name": "Chicken Gyoza (8pcs)",
    "slug": "chicken-gyoza-8pcs",
    "description": "Japanese dumplings served with gyoza sauce",
    "price": 7.5,
    "allergens": [
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "japanese",
    "categorySlug": "japanese-appetizers",
    "name": "Vegetable Gyoza (8pcs)",
    "slug": "vegetable-gyoza-8pcs",
    "description": "Japanese dumplings served with gyoza sauce",
    "price": 6.95,
    "allergens": [
      "Gluten",
      "Soy"
    ]
  },
  {
    "cuisineSlug": "japanese",
    "categorySlug": "japanese-appetizers",
    "name": "Tempura (5pcs)",
    "slug": "tempura-5pcs",
    "description": "Lightly battered prawns served with spicy mayo",
    "price": 7.5,
    "allergens": [
      "Crustaceans",
      "Gluten",
      "Eggs"
    ]
  },
  {
    "cuisineSlug": "japanese",
    "categorySlug": "japanese-appetizers",
    "name": "Crispy Tiger Prawn Roll (6pcs)",
    "slug": "crispy-tiger-prawn-roll-6pcs",
    "description": "Crispy wrapped tiger prawns served with sweet chilli sauce",
    "price": 7.95,
    "allergens": [
      "Crustaceans",
      "Gluten"
    ]
  },
  {
    "cuisineSlug": "japanese",
    "categorySlug": "japanese-curries",
    "name": "Katsu Curry with Rice (Chicken)",
    "slug": "katsu-curry-with-rice-chicken",
    "description": "Panko crumbed crispy chicken marinated with our homemade rub, served with delicious homemade curry sauce and steamed rice",
    "price": 14.5,
    "allergens": [
      "Gluten",
      "Mustard"
    ]
  }
];

  for (const p of productsData) {
    const categoryId = categoriesMap[p.categorySlug];
    const cuisineId = cuisinesMap[p.cuisineSlug];
    if (!categoryId || !cuisineId) {
      console.warn(`Missing category or cuisine for product: ${p.name}`);
      continue;
    }

    await prisma.product.create({
      data: {
        cuisineId,
        categoryId,
        name: p.name,
        slug: p.slug,
        description: p.description,
        price: p.price,
        cuisine: p.cuisineSlug,
        imageUrl: 'https://images.unsplash.com/photo-1541696432-82c6da8ce7bf?w=800',
        images: JSON.stringify(['https://images.unsplash.com/photo-1541696432-82c6da8ce7bf?w=800']),
        isPopular: true,
        isBestSeller: true,
        isAvailable: true,
        stockQuantity: 50,
        lowStockThreshold: 10,
        dietaryTags: JSON.stringify(['Chef Special']),
        allergens: JSON.stringify(p.allergens || []),
        recipeIngredients: JSON.stringify([]),
      },
    });
  }
  console.log(`✅ ${productsData.length} Menu items successfully seeded!`);

  // 6. Seed Realistic Sample Orders across days of the week for Real-Time Analytics & Charts
  console.log('🌱 Seeding realistic sample orders for weekly analytics & charts...');
  const sampleProducts = await prisma.product.findMany({ take: 5 });

  if (sampleProducts.length >= 2) {
    const now = new Date();
    const currentDay = now.getDay();
    const monday = new Date(now);
    const diffToMon = (currentDay === 0 ? -6 : 1 - currentDay);
    monday.setDate(now.getDate() + diffToMon);
    monday.setHours(12, 0, 0, 0);

    const ordersToCreate = [
      { dayOffset: 0, count: 3, type: 'DELIVERY' as const, status: 'COMPLETED' as const },
      { dayOffset: 1, count: 4, type: 'PICKUP' as const, status: 'COMPLETED' as const },
      { dayOffset: 2, count: 5, type: 'DELIVERY' as const, status: 'COMPLETED' as const },
      { dayOffset: 3, count: 4, type: 'DINE_IN' as const, status: 'COMPLETED' as const },
      { dayOffset: 4, count: 7, type: 'DELIVERY' as const, status: 'COMPLETED' as const },
      { dayOffset: 5, count: 6, type: 'PICKUP' as const, status: 'COMPLETED' as const },
      { dayOffset: 6, count: 2, type: 'DELIVERY' as const, status: 'PREPARING' as const },
    ];

    let orderCounter = 1001;
    for (const item of ordersToCreate) {
      const orderDate = new Date(monday);
      orderDate.setDate(monday.getDate() + item.dayOffset);

      for (let i = 0; i < item.count; i++) {
        const p1 = sampleProducts[i % sampleProducts.length];
        const p2 = sampleProducts[(i + 1) % sampleProducts.length];
        const item1Total = Math.round(p1.price * 2 * 100) / 100;
        const item2Total = Math.round(p2.price * 1 * 100) / 100;
        const subtotal = Math.round((item1Total + item2Total) * 100) / 100;
        const deliveryFee = item.type === 'DELIVERY' ? 3.50 : 0;
        const totalAmount = Math.round((subtotal + deliveryFee) * 100) / 100;

        await prisma.order.create({
          data: {
            orderNumber: `TW-${orderCounter++}`,
            customerName: `Customer ${orderCounter}`,
            customerEmail: `customer${orderCounter}@gmail.com`,
            customerPhone: `+44 7700 900${orderCounter}`,
            deliveryAddress: item.type === 'DELIVERY' ? '123 High Street, London' : null,
            orderType: item.type,
            status: item.status,
            paymentStatus: 'PAID',
            paymentMethod: 'CASH_ON_DELIVERY',
            subtotal,
            deliveryFee,
            discount: 0,
            totalAmount,
            createdAt: orderDate,
            items: {
              create: [
                {
                  productId: p1.id,
                  productName: p1.name,
                  quantity: 2,
                  unitPrice: p1.price,
                  itemTotal: item1Total,
                },
                {
                  productId: p2.id,
                  productName: p2.name,
                  quantity: 1,
                  unitPrice: p2.price,
                  itemTotal: item2Total,
                },
              ],
            },
          },
        });
      }
    }
    console.log(`✅ Sample weekly orders successfully created for real-time graphs!`);
  }
}

main()
  .catch((e) => {
    console.error('❌ Seeding Failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
