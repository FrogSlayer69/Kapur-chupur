export type Product = {
  id: string;
  name: string;
  category: "Women" | "Men" | "Objects";
  price: number;
  oldPrice?: number;
  image: string;
  tone: string;
  tag?: string;
  stock: number;
  rating: number;
};

export const products: Product[] = [
  { id: "p1", name: "Mrittika wrap blouse", category: "Women", price: 4850, image: "photo-1566206091558-7f218b696731", tone: "#e8dfd2", tag: "Bestseller", stock: 28, rating: 4.9 },
  { id: "p2", name: "Megh tailored jacket", category: "Men", price: 8900, oldPrice: 10500, image: "photo-1591047139829-d91aecb6caea", tone: "#d7d0c4", tag: "Limited", stock: 12, rating: 4.8 },
  { id: "p3", name: "Noboborsho silk sari", category: "Women", price: 12800, image: "photo-1610030469983-98e550d6193c", tone: "#e9d9c8", tag: "New season", stock: 8, rating: 5.0 },
  { id: "p4", name: "Bhor linen overshirt", category: "Men", price: 6200, image: "photo-1598033129183-c4f50c736f10", tone: "#ddd9cc", stock: 31, rating: 4.7 },
  { id: "p5", name: "Shapla cotton dress", category: "Women", price: 7400, image: "photo-1595777457583-95e059d581b8", tone: "#e4d7cc", tag: "Just in", stock: 17, rating: 4.9 },
  { id: "p6", name: "Rong handloom scarf", category: "Objects", price: 2450, image: "photo-1601924994987-69e26d50dc26", tone: "#e3dbca", stock: 46, rating: 4.8 },
  { id: "p7", name: "Bonolota pleated skirt", category: "Women", price: 5600, image: "photo-1583496661160-fb5886a0aaaa", tone: "#ded6c7", stock: 14, rating: 4.6 },
  { id: "p8", name: "Shonar-gorur knit polo", category: "Men", price: 5200, image: "photo-1627225924765-552d49cf47ad", tone: "#dbd4c8", stock: 22, rating: 4.7 },
];

export const imageUrl = (id: string, width = 900) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;
export const money = (amount: number) => `৳${amount.toLocaleString("en-BD")}`;

