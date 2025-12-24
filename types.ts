
export interface Product {
  id: string;
  name: string;
  quantity: number;
  price: number;
}

export interface MarketPrice {
  marketName: string;
  itemPrice: number;
}

export interface ComparisonResult {
  productName: string;
  prices: MarketPrice[];
}

export interface MarketTotal {
  marketName: string;
  total: number;
  historicalTotal: number; // Preço estimado há 30 dias
  priceChangePercentage: number; // Porcentagem de mudança
  highlight: string;
}

export interface ComparisonResponse {
  comparisons: ComparisonResult[];
  totals: MarketTotal[];
  cheapestMarket: string;
  summary: string;
  sources?: Array<{ title: string; uri: string }>;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  photoUrl?: string;
}

export interface Contact {
  id: string;
  identifier: string; // email or phone
  type: 'email' | 'phone';
  status: 'pending' | 'accepted';
  name?: string;
}

export interface Message {
  id: string;
  role: 'user' | 'model' | 'other';
  senderName?: string;
  text: string;
  timestamp: Date;
}

export interface ChatRoom {
  id: string;
  name: string;
  type: 'ai' | 'group' | 'individual';
  lastMessage?: string;
  messages: Message[];
}

export type AppTheme = 'emerald' | 'indigo' | 'rose' | 'slate' | 'amber';
