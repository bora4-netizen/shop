export type Category = string;

export type DrinkTemp = 'Hot' | 'Iced';
export type Milk = 'Whole' | 'Skim' | 'Oat' | 'Almond' | 'Soy';
export type Sweetness = '0%' | '25%' | '50%' | '75%' | '100%';
export type Size = 'Small' | 'Medium' | 'Large';
export type CaffeineLevel = 'None' | 'Low' | 'Medium' | 'High';

export interface Product {
  id: string;
  name: string;
  nameKm?: string;
  description: string;
  descriptionKm?: string;
  tastingNotes: string;
  tastingNotesKm?: string;
  price: number; // base price (small / default)
  category: string;
  categoryNameKm?: string;
  categoryId?: string;
  image: string; // URL or data URL
  isDrink: boolean;
  customizable: boolean; // allow milk/sweetness/add-ons
  temperatures?: DrinkTemp[]; // available temps
  defaultTemp?: DrinkTemp;
  caffeineLevel: CaffeineLevel;
  caffeineMg?: number; // display
  allergens: string[];
  tags: ('Best Seller' | 'Vegan' | 'Dairy-Free' | 'Gluten-Free' | 'Iced' | 'Hot')[];
  popularity: number; // 1-100
  inStock: boolean;
}

// Back-compat alias
export type MenuItem = Product;

export interface CustomizationOptions {
  size: Size;
  temperature: DrinkTemp;
  milk: Milk;
  sweetness: Sweetness;
  addons: string[];
  specialInstructions: string;
}

export interface CartItem {
  lineId: string; // unique per cart row
  itemId: string;
  name: string;
  price: number; // base
  image: string;
  quantity: number;
  isDrink: boolean;
  customizable: boolean;
  options: CustomizationOptions;
  unitPrice: number; // computed with options
}

export interface PromoCode {
  code: string;
  type: 'percent' | 'flat';
  value: number; // percent value or flat dollar amount
  minSubtotal?: number;
  label: string;
}

export type OrderType = 'Pickup' | 'Dine-In';
export type PaymentMethod = 'QR' | 'Card' | 'Counter';
export type PaymentStatus = 'Paid' | 'Pending' | 'Failed';
export type OrderStatus = 'New Order' | 'Confirmed' | 'Preparing' | 'Ready for Pickup' | 'Completed' | 'Cancelled';

export interface PaymentRecord {
  paymentId: string;
  method: PaymentMethod;
  amount: number;
  currency: 'USD';
  status: PaymentStatus;
  paidAt: string | null;
  createdAt: string;
  label: string; // e.g. "Digital Wallet (QR)" / "Card" / "Pay at Counter"
}

export interface Order {
  id: string;
  code: string;
  createdAt: string; // ISO
  status: OrderStatus;
  orderType: OrderType;
  customerName: string;
  contact: string;
  pickupTime: string;
  tableNumber?: string;
  paymentId: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentLabel?: string;
  paidAt?: string | null;
  items: CartItem[];
  subtotal: number;
  discount: number;
  promoCode?: string;
  tax: number;
  total: number;
}

export interface Toast {
  id: string;
  message: string;
  tone?: 'success' | 'info' | 'error';
}
