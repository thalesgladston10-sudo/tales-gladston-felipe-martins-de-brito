
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Plus, Trash2, ShoppingCart, Search, TrendingDown, Store, AlertCircle,
  Loader2, ExternalLink, ChevronRight, Calculator, ListChecks, PackagePlus,
  DollarSign, Pencil, Check, X, Save, LogIn, LogOut, Users, Send,
  MessageSquare, UserPlus, Mail, Phone, Eye, Palette, User as UserIcon,
  Sun, Moon, Monitor, ArrowUpRight, ArrowDownRight, History, Info, MapPin, 
  ThumbsUp, ThumbsDown, Sparkles, Navigation, Globe, Bot, ScanLine, Camera,
  Download, FileText
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell 
} from 'recharts';
import { Product, ComparisonResponse, User, Contact, Message, ChatRoom, AppTheme } from './types';
import { compareMarketPrices } from './services/geminiService';
import { GoogleGenAI } from "@google/genai";

declare const Html5Qrcode: any;

const App: React.FC = () => {
  // Persistence & State
  const [products, setProducts] = useState<Product[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [theme, setTheme] = useState<AppTheme>('emerald');
  const [wantsToSave, setWantsToSave] = useState<boolean | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat?: number; lng?: number; text?: string } | null>(null);
  const [manualLocationInput, setManualLocationInput] = useState('');
  
  // UI Control
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isFetchingProduct, setIsFetchingProduct] = useState(false);

  // Chat State
  const [messages, setMessages] = useState<Message[]>([
    { id: '1', role: 'model', text: 'Olá! Sou seu assistente de compras. Como posso ajudar com sua lista hoje?', timestamp: new Date() }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const scannerRef = useRef<any>(null);

  // Form State
  const [name, setName] = useState('');
  const [price, setPrice] = useState<string>('');
  const [qty, setQty] = useState<number>(1);
  const [comparison, setComparison] = useState<ComparisonResponse | null>(null);

  // Editing State
  const [editPrice, setEditPrice] = useState<string>('');
  const [editQty, setEditQty] = useState<number>(1);

  const themes: Record<AppTheme, { primary: string, bg: string, text: string, shadow: string, hex: string }> = {
    emerald: { primary: 'bg-emerald-600', bg: 'bg-emerald-50', text: 'text-emerald-600', shadow: 'shadow-emerald-200', hex: '#10b981' },
    indigo: { primary: 'bg-indigo-600', bg: 'bg-indigo-50', text: 'text-indigo-600', shadow: 'shadow-indigo-200', hex: '#4f46e5' },
    rose: { primary: 'bg-rose-600', bg: 'bg-rose-50', text: 'text-rose-600', shadow: 'shadow-rose-200', hex: '#e11d48' },
    slate: { primary: 'bg-slate-700', bg: 'bg-slate-100', text: 'text-slate-700', shadow: 'shadow-slate-200', hex: '#334155' },
    amber: { primary: 'bg-amber-600', bg: 'bg-amber-50', text: 'text-amber-600', shadow: 'shadow-amber-200', hex: '#d97706' },
  };

  useEffect(() => {
    const savedList = localStorage.getItem('market_list');
    const savedTheme = localStorage.getItem('market_theme') as AppTheme;
    if (savedList) setProducts(JSON.parse(savedList));
    if (savedTheme && themes[savedTheme]) setTheme(savedTheme);
  }, []);

  useEffect(() => {
    localStorage.setItem('market_list', JSON.stringify(products));
    localStorage.setItem('market_theme', theme);
  }, [products, theme]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isChatOpen]);

  // Pesquisa Automática Regionalizada
  useEffect(() => {
    if (wantsToSave === true && products.length > 0) {
      const timeoutId = setTimeout(() => {
        handleCompare(products);
      }, 2500);
      return () => clearTimeout(timeoutId);
    }
  }, [products, wantsToSave, userLocation]);

  const handleCompare = async (productsToCompare: Product[]) => {
    setIsLoading(true);
    try {
      const result = await compareMarketPrices(productsToCompare, userLocation || undefined);
      setComparison(result);
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const startScanner = async () => {
    setIsScanning(true);
    setTimeout(async () => {
      try {
        const html5QrCode = new Html5Qrcode("reader");
        scannerRef.current = html5QrCode;
        const config = { fps: 10, qrbox: { width: 250, height: 250 } };
        
        await html5QrCode.start(
          { facingMode: "environment" },
          config,
          async (decodedText: string) => {
            stopScanner();
            fetchProductByBarcode(decodedText);
          },
          () => {}
        );
      } catch (err) {
        setIsScanning(false);
      }
    }, 100);
  };

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current = null;
      } catch (err) {}
    }
    setIsScanning(false);
  };

  const fetchProductByBarcode = async (barcode: string) => {
    setIsFetchingProduct(true);
    try {
      const response = await fetch(`https://world.openfoodfacts.org/api/v0/product/${barcode}.json`);
      const data = await response.json();
      
      if (data.status === 1) {
        const productName = data.product.product_name || "Produto Desconhecido";
        const brand = data.product.brands ? ` (${data.product.brands})` : "";
        const finalName = `${productName}${brand}`;
        
        const newProduct: Product = { 
          id: crypto.randomUUID(), 
          name: finalName, 
          quantity: 1, 
          price: 0 
        };
        setProducts(prev => [...prev, newProduct]);
        
        setMessages(prev => [...prev, {
          id: crypto.randomUUID(),
          role: 'model',
          text: `✅ Encontrei o produto: *${finalName}*. Adicionado à sua lista!`,
          timestamp: new Date()
        }]);
      } else {
        alert("Produto não encontrado na base de dados internacional.");
      }
    } catch (err) {
      alert("Erro ao buscar detalhes do produto.");
    } finally {
      setIsFetchingProduct(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isChatLoading) return;

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      text: chatInput,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setChatInput('');
    setIsChatLoading(true);

    try {
      // Re-initialize GoogleGenAI to ensure the most up-to-date API key is used
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const productContext = products.length > 0 
        ? `A lista atual do usuário é: ${products.map(p => `${p.quantity}x ${p.name}`).join(', ')}.`
        : "A lista do usuário está vazia no momento.";
      
      const locationContext = userLocation ? `O usuário está em: ${userLocation.text || 'localização GPS'}.` : "Localização não definida.";

      const chat = ai.chats.create({
        model: 'gemini-3-flash-preview',
        config: {
          systemInstruction: `Você é o assistente inteligente do MarketCompare AI. Seu objetivo é ajudar o usuário com economia doméstica e receitas. Contexto: ${productContext} ${locationContext}`,
        }
      });

      const response = await chat.sendMessage({ message: chatInput });
      const aiMessage: Message = {
        id: crypto.randomUUID(),
        role: 'model',
        text: response.text || "Desculpe, tive um problema.",
        timestamp: new Date()
      };
      setMessages(prev => [...prev, aiMessage]);
    } catch (error) {
      setMessages(prev => [...prev, { id: 'error', role: 'model', text: 'Erro de conexão.', timestamp: new Date() }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const exportToHTML = () => {
    const date = new Date().toLocaleDateString('pt-BR');
    const total = formatCurrency(totalSum);
    const themeHex = themes[theme].hex;
    
    let itemsHTML = products.map(p => `
      <div class="item">
        <div class="item-info">
          <div class="item-name">${p.name}</div>
          <div class="item-details">${p.quantity}x ${p.price > 0 ? formatCurrency(p.price) : 'Sem preço'}</div>
        </div>
        <div class="item-total">${p.price > 0 ? formatCurrency(p.price * p.quantity) : '--'}</div>
      </div>
    `).join('');

    const htmlContent = `
<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><title>Lista de Compras</title><style>body{font-family:sans-serif;background:#f8fafc;padding:40px}.container{max-width:600px;margin:0 auto;background:white;padding:40px;border-radius:24px;box-shadow:0 10px 25px rgba(0,0,0,0.1)}h1{color:${themeHex};font-weight:900}.item{display:flex;justify-content:space-between;padding:15px 0;border-bottom:1px solid #eee}.item-name{font-weight:bold}.total-box{margin-top:30px;padding:20px;background:#f8fafc;border-radius:16px;display:flex;justify-content:space-between;font-size:24px;font-weight:900;color:${themeHex}}</style></head>
<body><div class="container"><h1>MarketCompare AI - ${date}</h1>${itemsHTML}<div class="total-box"><span>TOTAL</span><span>${total}</span></div></div></body></html>`;

    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Lista-${date}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const detectGPS = () => {
    setIsDetectingLocation(true);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          setWantsToSave(true);
          setIsDetectingLocation(false);
        },
        () => {
          alert("GPS inacessível.");
          setIsDetectingLocation(false);
        }
      );
    }
  };

  // Fix: Added missing handleManualLocation function to handle manual location entry
  const handleManualLocation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualLocationInput.trim()) return;
    setUserLocation({ text: manualLocationInput });
    setWantsToSave(true);
  };

  const addProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const newProduct: Product = { 
      id: crypto.randomUUID(), 
      name: name.trim(), 
      quantity: qty, 
      price: parseFloat(price) || 0 
    };
    setProducts([...products, newProduct]);
    setName(''); setPrice(''); setQty(1);
  };

  const startEditing = (p: Product) => {
    setEditingId(p.id);
    setEditPrice(p.price.toString());
    setEditQty(p.quantity);
  };

  const saveEdit = (id: string) => {
    setProducts(prev => prev.map(p => 
      p.id === id ? { ...p, price: parseFloat(editPrice) || 0, quantity: editQty } : p
    ));
    setEditingId(null);
  };

  const removeProduct = (id: string) => {
    setProducts(prev => prev.filter(p => p.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const totalSum = useMemo(() => {
    return products.reduce((sum, p) => sum + (p.price * p.quantity), 0);
  }, [products]);

  const formatCurrency = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  const themeClass = themes[theme];

  return (
    <div className={`min-h-screen bg-slate-50 text-slate-900 pb-24 font-sans selection:${themeClass.bg} selection:${themeClass.text}`}>
      {/* Scanner Overlay */}
      {isScanning && (
        <div className="fixed inset-0 z-[100] bg-black flex flex-col items-center justify-center p-6">
          <div id="reader" className="w-full max-w-md aspect-square bg-slate-900 rounded-[40px] overflow-hidden border-4 border-slate-800"></div>
          <button onClick={stopScanner} className="mt-12 bg-white/10 text-white px-10 py-4 rounded-full font-black uppercase">Cancelar</button>
        </div>
      )}

      {/* Header */}
      <header className={`${themeClass.primary} text-white shadow-lg sticky top-0 z-50`}>
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-7 h-7" />
            <h1 className="text-lg font-bold">MarketCompare AI</h1>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={() => setIsThemeMenuOpen(!isThemeMenuOpen)} className="p-2 hover:bg-black/10 rounded-full"><Palette className="w-5 h-5" /></button>
            <button onClick={() => setUser(user ? null : {id:'1', name:'User', email:'', photoUrl:'https://api.dicebear.com/7.x/avataaars/svg?seed=1'})} className="bg-white/20 p-1.5 rounded-full">
               {user ? <img src={user.photoUrl} className="w-7 h-7 rounded-full" alt="User" /> : <UserIcon className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Coluna Esquerda: Formulário de Adição de Itens */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white rounded-[32px] shadow-sm border border-slate-200 p-7">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
                 <ListChecks className={`w-5 h-5 ${themeClass.text}`} /> Adicionar Item
              </h3>
              <div className="flex gap-2">
                <button onClick={exportToHTML} disabled={products.length === 0} className="p-2.5 rounded-xl bg-slate-50 text-slate-400 hover:text-indigo-500 transition-all"><Download className="w-4 h-4" /></button>
                <button onClick={startScanner} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase border-2 border-slate-100 ${themeClass.text}`}><ScanLine className="w-4 h-4" /> Escanear</button>
              </div>
            </div>
            
            <form onSubmit={addProduct} className="space-y-4 mb-8">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Produto</label>
                <input 
                  type="text" 
                  placeholder="Ex: Leite Integral" 
                  value={name} 
                  onChange={e => setName(e.target.value)} 
                  className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-black" 
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Preço Un. (Opcional)</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-400">R$</span>
                    <input 
                      type="number" 
                      step="0.01"
                      placeholder="0,00" 
                      value={price} 
                      onChange={e => setPrice(e.target.value)} 
                      className="w-full pl-10 pr-5 py-3 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-black" 
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Qtd</label>
                  <input 
                    type="number" 
                    min="1"
                    value={qty} 
                    onChange={e => setQty(Number(e.target.value))} 
                    className="w-full px-5 py-3 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-black" 
                  />
                </div>
              </div>

              <button type="submit" className={`w-full ${themeClass.primary} text-white py-4 rounded-2xl shadow-lg font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-95 transition-all`}>
                <Plus className="w-5 h-5" /> Adicionar à Lista
              </button>
            </form>

            <div className="space-y-4">
              <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Itens na Lista</h3>
              <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1 no-scrollbar">
                {products.map(p => (
                  <div key={p.id} className="relative group">
                    {editingId === p.id ? (
                      <div className="p-4 bg-white rounded-[24px] border-2 border-emerald-100 shadow-xl space-y-3">
                         <div className="flex items-center justify-between">
                            <span className="text-xs font-black truncate">{p.name}</span>
                            <button onClick={() => setEditingId(null)}><X className="w-4 h-4" /></button>
                         </div>
                         <div className="flex gap-2">
                            <div className="flex-1">
                               <label className="text-[8px] font-black text-slate-400 uppercase">Preço</label>
                               <input type="number" step="0.01" value={editPrice} onChange={e => setEditPrice(e.target.value)} className="w-full bg-slate-50 px-3 py-2 rounded-xl text-sm font-black" />
                            </div>
                            <div className="w-20">
                               <label className="text-[8px] font-black text-slate-400 uppercase">Qtd</label>
                               <input type="number" min="1" value={editQty} onChange={e => setEditQty(Number(e.target.value))} className="w-full bg-slate-50 px-3 py-2 rounded-xl text-sm font-black" />
                            </div>
                         </div>
                         <button onClick={() => saveEdit(p.id)} className="w-full bg-emerald-600 text-white py-2 rounded-xl text-xs font-black uppercase flex items-center justify-center gap-2"><Save className="w-4 h-4" /> Atualizar</button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between p-4 bg-slate-50 rounded-[20px] border border-slate-100 hover:bg-white hover:border-slate-200 transition-all cursor-pointer" onClick={() => startEditing(p)}>
                        <div className="flex flex-col">
                          <span className="font-black text-sm text-slate-800">{p.name}</span>
                          <span className="text-[10px] text-slate-400 font-bold uppercase">{p.quantity}x {p.price > 0 ? formatCurrency(p.price) : <span className="text-amber-500 italic">Sem preço</span>}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-black text-sm text-slate-700">{p.price > 0 ? formatCurrency(p.price * p.quantity) : '--'}</span>
                          <div className="flex flex-col gap-1 opacity-0 group-hover:opacity-100">
                             <button onClick={(e) => { e.stopPropagation(); startEditing(p); }} className="text-slate-400 hover:text-emerald-500"><Pencil className="w-3.5 h-3.5" /></button>
                             <button onClick={(e) => { e.stopPropagation(); removeProduct(p.id); }} className="text-slate-400 hover:text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
                {products.length === 0 && <div className="text-center py-10 text-slate-300 font-black uppercase text-[10px]">Lista vazia</div>}
              </div>
              {products.length > 0 && (
                <div className="pt-6 border-t border-slate-100 flex justify-between items-center">
                   <p className="text-[10px] font-black text-slate-400 uppercase">Total Estimado</p>
                   <p className={`text-3xl font-black ${themeClass.text}`}>{formatCurrency(totalSum)}</p>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Coluna Direita: Comparativo IA */}
        <div className="lg:col-span-7 space-y-6">
          {wantsToSave === null && (
            <div className="bg-white rounded-[60px] p-12 shadow-2xl border border-slate-100 flex flex-col items-center text-center">
              <div className={`${themeClass.bg} p-10 rounded-[40px] mb-8 relative`}><Globe className={`w-16 h-16 ${themeClass.text}`} /></div>
              <h2 className="text-4xl font-black text-slate-800 tracking-tight">Comparar Preços?</h2>
              <p className="text-slate-500 mt-4 max-w-sm text-lg">Nossa IA pesquisará os mercados mais baratos da sua região automaticamente.</p>
              <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-lg">
                <button onClick={detectGPS} className={`${themeClass.primary} py-6 rounded-[32px] text-white font-black shadow-2xl flex items-center justify-center gap-3`}>{isDetectingLocation ? <Loader2 className="animate-spin" /> : <MapPin />} GPS</button>
                <form onSubmit={handleManualLocation} className="bg-slate-50 p-4 rounded-[32px] flex flex-col gap-2">
                  <input type="text" placeholder="CEP ou Cidade" value={manualLocationInput} onChange={e => setManualLocationInput(e.target.value)} className="bg-white px-4 py-2 rounded-xl text-xs border border-slate-200" />
                  <button type="submit" className="bg-slate-900 text-white py-2 rounded-xl text-[10px] font-black uppercase">Buscar</button>
                </form>
              </div>
              <button onClick={() => setWantsToSave(false)} className="mt-8 text-xs font-black text-slate-400 uppercase tracking-widest">Não agora</button>
            </div>
          )}

          {wantsToSave === true && comparison && (
            <div className="space-y-6">
              <div className={`${themeClass.primary} text-white rounded-[60px] p-12 shadow-2xl`}>
                <h2 className="text-sm font-black uppercase tracking-[0.4em] mb-4 opacity-80">Recomendação da IA</h2>
                <h3 className="text-6xl font-black mb-6 tracking-tighter">{comparison.cheapestMarket}</h3>
                <p className="text-white/90 text-2xl font-medium tracking-tight">{comparison.summary}</p>
              </div>

              <div className="bg-white rounded-[60px] p-12 border border-slate-200">
                <h3 className="text-2xl font-black mb-12 flex items-center gap-3"><BarChart className="text-indigo-500" /> Preço por Mercado</h3>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={comparison.totals} layout="vertical" margin={{ left: 40, right: 40 }}>
                      <YAxis dataKey="marketName" type="category" axisLine={false} tickLine={false} width={130} tick={{ fontSize: 13, fontWeight: 900, fill: '#475569' }} />
                      <Tooltip cursor={{ fill: '#f8fafc', radius: 15 }} contentStyle={{ borderRadius: '24px' }} formatter={(v: number) => formatCurrency(v)} />
                      <Bar dataKey="total" radius={[0, 25, 25, 0]} barSize={60}>
                        {comparison.totals.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.marketName === comparison.cheapestMarket ? themes[theme].hex : '#f1f5f9'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {wantsToSave === true && !comparison && isLoading && (
            <div className="h-[500px] flex flex-col items-center justify-center p-12 bg-white rounded-[60px]">
              <div className={`w-24 h-24 border-4 ${themeClass.bg} border-t-slate-900 rounded-full animate-spin mb-8`}></div>
              <p className="font-black text-slate-800 text-3xl">Analisando Preços...</p>
            </div>
          )}
        </div>
      </main>

      {/* Chat flutuante */}
      <div className={`fixed right-6 bottom-28 z-50 transition-all transform ${isChatOpen ? 'scale-100 translate-y-0' : 'scale-0 translate-y-10 pointer-events-none'}`}>
        <div className="bg-white w-[350px] h-[500px] rounded-[40px] shadow-2xl border border-slate-100 flex flex-col overflow-hidden">
          <div className={`${themeClass.primary} p-6 text-white flex items-center justify-between`}>
            <div className="flex items-center gap-3"><Bot className="w-5 h-5" /> <h4 className="text-sm font-black">Assistente IA</h4></div>
            <button onClick={() => setIsChatOpen(false)}><X className="w-5 h-5" /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/50">
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] p-4 rounded-[24px] text-sm font-medium shadow-sm ${m.role === 'user' ? `${themeClass.primary} text-white rounded-br-none` : 'bg-white text-slate-700 rounded-bl-none'}`}>
                  {m.text}
                </div>
              </div>
            ))}
            {isChatLoading && <div className="text-slate-300 animate-pulse">Pensando...</div>}
            <div ref={chatEndRef} />
          </div>
          <form onSubmit={handleSendMessage} className="p-4 bg-white border-t border-slate-100 flex gap-2">
            <input type="text" placeholder="Pergunte..." value={chatInput} onChange={e => setChatInput(e.target.value)} className="flex-1 bg-slate-50 px-5 py-3 rounded-2xl text-xs font-black outline-none border border-slate-100" />
            <button type="submit" disabled={isChatLoading} className={`${themeClass.primary} text-white p-3 rounded-2xl active:scale-90`}><Send className="w-4 h-4" /></button>
          </form>
        </div>
      </div>

      <button onClick={() => setIsChatOpen(!isChatOpen)} className={`fixed right-6 bottom-24 z-50 p-5 rounded-full shadow-2xl transition-all ${isChatOpen ? 'bg-slate-900 text-white' : `${themeClass.primary} text-white`}`}>
        {isChatOpen ? <X className="w-6 h-6" /> : <MessageSquare className="w-6 h-6" />}
      </button>

      <footer className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-3xl border-t border-slate-100 py-6 px-10 z-40">
        <div className="max-w-6xl mx-auto flex justify-between items-center text-[11px] font-black text-slate-400">
          <span className="flex items-center gap-2"><div className={`w-2.5 h-2.5 rounded-full ${themeClass.primary} animate-pulse`}></div> {products.length} ITENS</span>
          <span className={`${themeClass.text} bg-slate-50 px-4 py-1.5 rounded-full border border-slate-100`}>SUBTOTAL: {formatCurrency(totalSum)}</span>
        </div>
      </footer>
    </div>
  );
};

export default App;
